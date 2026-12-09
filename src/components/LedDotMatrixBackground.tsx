import { useEffect, useLayoutEffect, useRef, type FC } from 'react';
import type { ThemeId } from '../context/themeContextDef';
import { useTheme } from '../context/useTheme';

type RgbTuple = readonly [number, number, number];

interface LedThemeSpec {
  led1: RgbTuple;
  led2: RgbTuple;
  led3: RgbTuple;
  led4: RgbTuple;
  ripple: RgbTuple;
  maxAlpha: number;
  haloAlpha: number;
}

interface LedPalette extends LedThemeSpec {
  lut: string[];
}

const ENERGY_STEPS = 32;
const RIPPLE_STEPS = 12;

function lerpChannel(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * t);
}

function sampleLedRgb(spec: LedThemeSpec, energy: number, rippleMix: number): RgbTuple {
  let r: number;
  let g: number;
  let b: number;

  if (energy <= 0.35) {
    const t = energy / 0.35;
    r = lerpChannel(spec.led1[0], spec.led2[0], t);
    g = lerpChannel(spec.led1[1], spec.led2[1], t);
    b = lerpChannel(spec.led1[2], spec.led2[2], t);
  } else if (energy <= 0.7) {
    const t = (energy - 0.35) / 0.35;
    r = lerpChannel(spec.led2[0], spec.led3[0], t);
    g = lerpChannel(spec.led2[1], spec.led3[1], t);
    b = lerpChannel(spec.led2[2], spec.led3[2], t);
  } else {
    const t = Math.min(1, (energy - 0.7) / 0.3);
    r = lerpChannel(spec.led3[0], spec.led4[0], t);
    g = lerpChannel(spec.led3[1], spec.led4[1], t);
    b = lerpChannel(spec.led3[2], spec.led4[2], t);
  }

  if (rippleMix <= 0.02) return [r, g, b];
  const blend = Math.min(0.85, rippleMix * 0.85);
  return [
    lerpChannel(r, spec.ripple[0], blend),
    lerpChannel(g, spec.ripple[1], blend),
    lerpChannel(b, spec.ripple[2], blend),
  ];
}

function buildPalette(spec: LedThemeSpec): LedPalette {
  const lut = new Array<string>(ENERGY_STEPS * RIPPLE_STEPS);
  for (let rIdx = 0; rIdx < RIPPLE_STEPS; rIdx++) {
    const rippleMix = rIdx / (RIPPLE_STEPS - 1);
    for (let eIdx = 0; eIdx < ENERGY_STEPS; eIdx++) {
      const energy = eIdx / (ENERGY_STEPS - 1);
      const [r, g, b] = sampleLedRgb(spec, energy, rippleMix);
      lut[rIdx * ENERGY_STEPS + eIdx] = `rgb(${r},${g},${b})`;
    }
  }
  return { ...spec, lut };
}

const LED_PALETTES: Record<ThemeId, LedPalette> = {
  dark: buildPalette({
    led1: [53, 82, 72],
    led2: [84, 134, 115],
    led3: [131, 186, 163],
    led4: [198, 227, 209],
    ripple: [243, 230, 162],
    maxAlpha: 0.94,
    haloAlpha: 0.2,
  }),
  light: buildPalette({
    led1: [180, 216, 198],
    led2: [118, 182, 152],
    led3: [57, 140, 107],
    led4: [22, 104, 82],
    ripple: [176, 131, 24],
    maxAlpha: 0.86,
    haloAlpha: 0.14,
  }),
};

const GRID_STEP = 20;
const GRID_OFFSET = 10; // radial-gradient(50% 50%) centers each 20x20 dot at (10, 10)
const PROXIMITY_RADIUS = 148;
const PROXIMITY_RADIUS_SQ = PROXIMITY_RADIUS * PROXIMITY_RADIUS;
const RIPPLE_SPEED_PX_PER_MS = 0.45;
const RIPPLE_BAND_PX = 40;
const MAX_RIPPLES = 10;
const AMBIENT_CYCLE_MS = 10500;
const AMBIENT_SWEEP_MS = 4600;
const AMBIENT_TAIL_MS = 850;
const AMBIENT_BAND_PX = 110;
const AMBIENT_DIAG_Y_FACTOR = 0.85;
const AMBIENT_PEAK = 0.34;
const STEADY_SETTLE_MS = 900;
const DOT_POOL_LIMIT = 1024;

interface DotEnergy {
  energy: number;
  ripple: number;
  spark: number;
  frameWave: number;
  waveHits: number;
}

interface RippleWave {
  docX: number;
  docY: number;
  bornAt: number;
}

function packGridKey(col: number, row: number): number {
  return ((col & 0xffff) << 16) | (row & 0xffff);
}

function unpackCol(key: number): number {
  return (key >>> 16) & 0xffff;
}

function unpackRow(key: number): number {
  return key & 0xffff;
}

function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(
    target.closest(
      'a, button, input, textarea, select, [role="button"], [role="dialog"], [role="listbox"], summary',
    ),
  );
}

/**
 * Interactive LED Dot-Matrix background aligned 1:1 with the body's 20px dot grid.
 * Uses precomputed RGB LUTs, pooled dot records, squared-distance / ring pruning,
 * and on-demand rAF scheduling so idle frames burn near-zero CPU.
 */
export const LedDotMatrixBackground: FC = () => {
  const { theme } = useTheme();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const paletteRef = useRef<LedPalette>(LED_PALETTES[theme]);
  const dotsRef = useRef<Map<number, DotEnergy>>(new Map());
  const repaintRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reducedMotion = motionQuery.matches;

    let viewportW = window.innerWidth;
    let viewportH = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const pointer = { x: -9999, y: -9999, active: false };
    const ripples: RippleWave[] = [];
    const dots = dotsRef.current;
    const dotPool: DotEnergy[] = [];

    let rafId: number | null = null;
    let ambientTimerId: number | null = null;
    let lastFrameTime = performance.now();
    let lastMotionAt = lastFrameTime;
    let hadDrawnDots = false;

    const acquireDot = (col: number, row: number): DotEnergy => {
      const key = packGridKey(col, row);
      const existing = dots.get(key);
      if (existing) return existing;

      const recycled = dotPool.pop();
      if (recycled) {
        recycled.energy = 0;
        recycled.ripple = 0;
        recycled.spark = 0;
        recycled.frameWave = 0;
        recycled.waveHits = 0;
        dots.set(key, recycled);
        return recycled;
      }

      const fresh: DotEnergy = {
        energy: 0,
        ripple: 0,
        spark: 0,
        frameWave: 0,
        waveHits: 0,
      };
      dots.set(key, fresh);
      return fresh;
    };

    const upsertProximityDot = (col: number, row: number, energy: number) => {
      const dot = acquireDot(col, row);
      if (energy > dot.energy) dot.energy = energy;
    };

    const upsertWaveDot = (col: number, row: number, energy: number, ripple: number) => {
      const dot = acquireDot(col, row);
      if (energy > dot.energy) dot.energy = energy;
      if (ripple > dot.ripple) dot.ripple = ripple;

      const waveAmp = Math.max(energy, ripple);
      if (waveAmp > 0.08) {
        if (dot.waveHits >= 1 && dot.frameWave > 0.08) {
          const interference = Math.sqrt(dot.frameWave * waveAmp);
          if (interference > 0.14) {
            const sparkBoost = Math.min(1, interference * 1.3);
            dot.energy = Math.min(1, Math.max(dot.energy, waveAmp) + interference * 0.45);
            dot.ripple = Math.min(1, Math.max(dot.ripple, ripple) + interference * 0.65);
            if (sparkBoost > dot.spark) {
              dot.spark = sparkBoost;
            }
          }
        }
        dot.waveHits += 1;
        if (waveAmp > dot.frameWave) {
          dot.frameWave = waveAmp;
        }
      }
    };

    const clearDots = () => {
      dots.forEach((dot) => {
        if (dotPool.length < DOT_POOL_LIMIT) {
          dotPool.push(dot);
        }
      });
      dots.clear();
    };

    const injectProximity = (centerX: number, centerY: number, scrollY: number) => {
      const docCenterY = centerY + scrollY;
      const minCol = Math.max(0, Math.floor((centerX - PROXIMITY_RADIUS - GRID_OFFSET) / GRID_STEP));
      const maxCol = Math.ceil((centerX + PROXIMITY_RADIUS - GRID_OFFSET) / GRID_STEP);
      const minRow = Math.max(0, Math.floor((docCenterY - PROXIMITY_RADIUS - GRID_OFFSET) / GRID_STEP));
      const maxRow = Math.ceil((docCenterY + PROXIMITY_RADIUS - GRID_OFFSET) / GRID_STEP);

      for (let col = minCol; col <= maxCol; col++) {
        const dx = GRID_OFFSET + col * GRID_STEP - centerX;
        const dxSq = dx * dx;
        for (let row = minRow; row <= maxRow; row++) {
          const dy = GRID_OFFSET + row * GRID_STEP - docCenterY;
          const distSq = dxSq + dy * dy;
          if (distSq > PROXIMITY_RADIUS_SQ) continue;

          const falloff = 1 - Math.sqrt(distSq) / PROXIMITY_RADIUS;
          const energy = Math.pow(falloff, 1.65) * 0.96;
          if (energy <= 0.01) continue;

          upsertProximityDot(col, row, energy);
        }
      }
    };

    const injectRippleRing = (
      wave: RippleWave,
      ringRadius: number,
      fade: number,
      scrollY: number,
    ) => {
      const outerR = ringRadius + RIPPLE_BAND_PX;
      const innerR = Math.max(0, ringRadius - RIPPLE_BAND_PX);
      const outerRSq = outerR * outerR;
      const innerRSq = innerR * innerR;

      const minCol = Math.max(0, Math.floor((wave.docX - outerR - GRID_OFFSET) / GRID_STEP));
      const maxCol = Math.ceil((wave.docX + outerR - GRID_OFFSET) / GRID_STEP);
      const minRow = Math.max(0, Math.floor((wave.docY - outerR - GRID_OFFSET) / GRID_STEP));
      const maxRow = Math.ceil((wave.docY + outerR - GRID_OFFSET) / GRID_STEP);

      for (let col = minCol; col <= maxCol; col++) {
        const vx = GRID_OFFSET + col * GRID_STEP;
        if (vx < -16 || vx > viewportW + 16) continue;

        const dx = vx - wave.docX;
        const dxSq = dx * dx;
        for (let row = minRow; row <= maxRow; row++) {
          const docY = GRID_OFFSET + row * GRID_STEP;
          const vy = docY - scrollY;
          if (vy < -16 || vy > viewportH + 16) continue;

          const dy = docY - wave.docY;
          const distSq = dxSq + dy * dy;
          if (distSq < innerRSq || distSq > outerRSq) continue;

          const delta = Math.abs(Math.sqrt(distSq) - ringRadius);
          if (delta > RIPPLE_BAND_PX) continue;

          const strength = (1 - delta / RIPPLE_BAND_PX) * fade * 0.92;
          if (strength <= 0.01) continue;

          upsertWaveDot(col, row, strength * 0.45, strength);
        }
      }
    };

    const injectAmbientSweep = (cyclePos: number, scrollY: number) => {
      const t = cyclePos / AMBIENT_SWEEP_MS;
      const diagonalMax = viewportW + viewportH * AMBIENT_DIAG_Y_FACTOR;
      const waveFront = -AMBIENT_BAND_PX + t * (diagonalMax + AMBIENT_BAND_PX * 2);

      const startCol = 0;
      const endCol = Math.ceil(viewportW / GRID_STEP);
      const startRow = Math.max(0, Math.floor((scrollY - GRID_OFFSET) / GRID_STEP));
      const endRow = Math.ceil((scrollY + viewportH - GRID_OFFSET) / GRID_STEP);

      for (let col = startCol; col <= endCol; col++) {
        const vx = GRID_OFFSET + col * GRID_STEP;
        const minVy = (waveFront - AMBIENT_BAND_PX - vx) / AMBIENT_DIAG_Y_FACTOR;
        const maxVy = (waveFront + AMBIENT_BAND_PX - vx) / AMBIENT_DIAG_Y_FACTOR;
        const colMinRow = Math.max(startRow, Math.ceil((minVy + scrollY - GRID_OFFSET) / GRID_STEP));
        const colMaxRow = Math.min(endRow, Math.floor((maxVy + scrollY - GRID_OFFSET) / GRID_STEP));

        for (let row = colMinRow; row <= colMaxRow; row++) {
          const vy = GRID_OFFSET + row * GRID_STEP - scrollY;
          const delta = Math.abs(vx + vy * AMBIENT_DIAG_Y_FACTOR - waveFront);
          if (delta > AMBIENT_BAND_PX) continue;

          const bell = 1 - delta / AMBIENT_BAND_PX;
          const energy = bell * bell * AMBIENT_PEAK;
          if (energy <= 0.015) continue;

          upsertWaveDot(col, row, energy, 0);
        }
      }
    };

    const renderDots = (scrollY: number) => {
      if (dots.size === 0) {
        if (hadDrawnDots) {
          ctx.clearRect(0, 0, viewportW, viewportH);
          hadDrawnDots = false;
        }
        return;
      }

      const palette = paletteRef.current;
      const { lut, maxAlpha, haloAlpha, ripple: rippleRgb } = palette;
      const sparkColor = `rgb(${rippleRgb[0]},${rippleRgb[1]},${rippleRgb[2]})`;
      ctx.clearRect(0, 0, viewportW, viewportH);
      let drewAny = false;
      let lastFillStyle = '';
      let lastStrokeStyle = '';

      dots.forEach((dot, key) => {
        const col = unpackCol(key);
        const row = unpackRow(key);
        const vx = GRID_OFFSET + col * GRID_STEP;
        const vy = GRID_OFFSET + row * GRID_STEP - scrollY;

        if (vx < -16 || vx > viewportW + 16 || vy < -16 || vy > viewportH + 16) {
          return;
        }

        const total = Math.min(1, Math.max(dot.energy, dot.ripple, dot.spark));
        if (total <= 0.015) return;

        drewAny = true;
        const rippleMix =
          dot.ripple > 0.02 || dot.spark > 0.02
            ? Math.max(dot.ripple, dot.spark) / (total + 0.001)
            : 0;
        const eIdx = Math.min(ENERGY_STEPS - 1, (total * (ENERGY_STEPS - 1) + 0.5) | 0);
        const rIdx =
          rippleMix <= 0.02
            ? 0
            : Math.min(RIPPLE_STEPS - 1, (rippleMix * (RIPPLE_STEPS - 1) + 0.5) | 0);
        const color = lut[rIdx * ENERGY_STEPS + eIdx];

        if (color !== lastFillStyle) {
          ctx.fillStyle = color;
          lastFillStyle = color;
        }

        if (total > 0.34 || dot.spark > 0.06) {
          const baseHalo = Math.max(0, total - 0.34) * haloAlpha * 1.45;
          const sparkHalo = dot.spark * haloAlpha * 1.9;
          ctx.globalAlpha = Math.min(0.65, baseHalo + sparkHalo);
          ctx.beginPath();
          ctx.arc(vx, vy, 3.8 + total * 2.5 + dot.spark * 3.6, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.globalAlpha = Math.min(maxAlpha, 0.24 + total * 0.72 + dot.spark * 0.16);
        ctx.beginPath();
        ctx.arc(vx, vy, 1.05 + total * 1.45 + dot.spark * 0.95, 0, Math.PI * 2);
        ctx.fill();

        // Micro collision ping ring on colliding wave nodes
        if (dot.spark > 0.28) {
          if (lastStrokeStyle !== sparkColor) {
            ctx.strokeStyle = sparkColor;
            ctx.lineWidth = 1;
            lastStrokeStyle = sparkColor;
          }
          ctx.globalAlpha = Math.min(0.68, dot.spark * 0.62);
          ctx.beginPath();
          ctx.arc(vx, vy, 3.6 + (1 - dot.spark) * 4.8, 0, Math.PI * 2);
          ctx.stroke();
        }
      });

      ctx.globalAlpha = 1;
      hadDrawnDots = drewAny;
    };

    const stepSimulation = (now: number): number => {
      const dt = Math.min(48, Math.max(4, now - lastFrameTime));
      lastFrameTime = now;

      // Exponential decay normalized to 60fps so phosphor trails feel identical on 60Hz/120Hz
      const decay = Math.pow(0.91, dt / 16.667);
      const rippleDecay = Math.pow(0.89, dt / 16.667);
      const sparkDecay = Math.pow(0.84, dt / 16.667);

      dots.forEach((dot, key) => {
        dot.energy *= decay;
        dot.ripple *= rippleDecay;
        dot.spark *= sparkDecay;
        dot.frameWave = 0;
        dot.waveHits = 0;
        if (dot.energy < 0.012 && dot.ripple < 0.012 && dot.spark < 0.012) {
          dots.delete(key);
          if (dotPool.length < DOT_POOL_LIMIT) {
            dotPool.push(dot);
          }
        }
      });

      const scrollY = window.scrollY;

      if (pointer.active) {
        injectProximity(pointer.x, pointer.y, scrollY);
      }

      for (let i = ripples.length - 1; i >= 0; i--) {
        const wave = ripples[i];
        const age = now - wave.bornAt;
        const ringRadius = age * RIPPLE_SPEED_PX_PER_MS;
        const viewY = wave.docY - scrollY;
        const maxDx = Math.max(wave.docX, viewportW - wave.docX);
        const maxDy = Math.max(viewY, viewportH - viewY);
        const maxRadius = Math.hypot(maxDx, maxDy) + RIPPLE_BAND_PX;

        if (ringRadius - RIPPLE_BAND_PX > maxRadius) {
          ripples.splice(i, 1);
          continue;
        }

        const travelNorm = Math.min(1, ringRadius / Math.max(1, maxRadius));
        const fade = 1 - travelNorm * 0.36;
        injectRippleRing(wave, ringRadius, fade, scrollY);
      }

      const cyclePos = now % AMBIENT_CYCLE_MS;
      if (cyclePos <= AMBIENT_SWEEP_MS) {
        injectAmbientSweep(cyclePos, scrollY);
      }

      renderDots(scrollY);
      return cyclePos;
    };

    const cancelAmbientTimer = () => {
      if (ambientTimerId !== null) {
        window.clearTimeout(ambientTimerId);
        ambientTimerId = null;
      }
    };

    const stopLoop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      cancelAmbientTimer();
    };

    const scheduleAmbientWake = (cyclePos: number) => {
      cancelAmbientTimer();
      if (reducedMotion || document.hidden) return;
      const delayMs = Math.max(16, Math.ceil(AMBIENT_CYCLE_MS - cyclePos + 4));
      ambientTimerId = window.setTimeout(() => {
        ambientTimerId = null;
        if (!reducedMotion && !document.hidden && rafId === null) {
          lastFrameTime = performance.now();
          rafId = window.requestAnimationFrame(tick);
        }
      }, delayMs);
    };

    function tick(now: number) {
      if (reducedMotion || document.hidden) {
        rafId = null;
        return;
      }

      const cyclePos = stepSimulation(now);

      const sweepOrTailActive = cyclePos <= AMBIENT_SWEEP_MS + AMBIENT_TAIL_MS;
      const pointerSettling = pointer.active && now - lastMotionAt < STEADY_SETTLE_MS;
      const trailSettling = !pointer.active && dots.size > 0;

      if (ripples.length > 0 || sweepOrTailActive || pointerSettling || trailSettling) {
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      rafId = null;
      scheduleAmbientWake(cyclePos);
    }

    const wakeLoop = (markMotion: boolean) => {
      if (reducedMotion || document.hidden) return;
      const now = performance.now();
      if (markMotion) {
        lastMotionAt = now;
      }
      cancelAmbientTimer();
      if (rafId === null) {
        lastFrameTime = now;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const resizeCanvas = () => {
      viewportW = window.innerWidth;
      viewportH = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(viewportW * dpr));
      canvas.height = Math.max(1, Math.floor(viewportH * dpr));
      canvas.style.width = `${viewportW}px`;
      canvas.style.height = `${viewportH}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      hadDrawnDots = dots.size > 0;
      renderDots(window.scrollY);
      if (pointer.active || ripples.length > 0) {
        wakeLoop(true);
      }
    };

    repaintRef.current = () => {
      if (reducedMotion) return;
      renderDots(window.scrollY);
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (reducedMotion || e.pointerType === 'touch') return;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
      wakeLoop(true);
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (reducedMotion || isInteractiveTarget(e.target)) return;
      ripples.push({
        docX: e.clientX,
        docY: e.clientY + window.scrollY,
        bornAt: performance.now(),
      });
      if (ripples.length > MAX_RIPPLES) {
        ripples.shift();
      }
      wakeLoop(true);
    };

    const handleScroll = () => {
      if (reducedMotion) return;
      if (pointer.active || dots.size > 0 || ripples.length > 0) {
        wakeLoop(true);
      }
    };

    const handlePointerLeave = () => {
      if (!pointer.active) return;
      pointer.active = false;
      wakeLoop(false);
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        stopLoop();
      } else {
        wakeLoop(false);
      }
    };

    const handleMotionChange = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches;
      if (reducedMotion) {
        stopLoop();
        clearDots();
        ripples.length = 0;
        hadDrawnDots = false;
        ctx.clearRect(0, 0, viewportW, viewportH);
      } else {
        wakeLoop(false);
      }
    };

    resizeCanvas();
    if (!reducedMotion) {
      wakeLoop(false);
    }

    window.addEventListener('resize', resizeCanvas, { passive: true });
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    window.addEventListener('blur', handlePointerLeave);
    document.addEventListener('mouseleave', handlePointerLeave);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    motionQuery.addEventListener('change', handleMotionChange);

    return () => {
      stopLoop();
      clearDots();
      repaintRef.current = null;
      window.removeEventListener('resize', resizeCanvas);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('blur', handlePointerLeave);
      document.removeEventListener('mouseleave', handlePointerLeave);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      motionQuery.removeEventListener('change', handleMotionChange);
    };
  }, []);

  // Synchronously swap palette LUT and repaint inside flushSync so radial theme wipe captures exact LED colors
  useLayoutEffect(() => {
    paletteRef.current = LED_PALETTES[theme];
    repaintRef.current?.();
  }, [theme]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="led-deskmat-canvas fixed inset-0 z-0 pointer-events-none select-none"
    />
  );
};

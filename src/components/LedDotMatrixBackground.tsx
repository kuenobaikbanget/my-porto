import { useEffect, useLayoutEffect, useRef, type FC } from 'react';
import type { ThemeId } from '../context/themeContextDef';
import { useTheme } from '../context/useTheme';

type RgbTuple = readonly [number, number, number];

interface LedPalette {
  led1: RgbTuple;
  led2: RgbTuple;
  led3: RgbTuple;
  led4: RgbTuple;
  ripple: RgbTuple;
  maxAlpha: number;
  haloAlpha: number;
}

const LED_PALETTES: Record<ThemeId, LedPalette> = {
  dark: {
    led1: [53, 82, 72],
    led2: [84, 134, 115],
    led3: [131, 186, 163],
    led4: [198, 227, 209],
    ripple: [243, 230, 162],
    maxAlpha: 0.94,
    haloAlpha: 0.2,
  },
  light: {
    led1: [180, 216, 198],
    led2: [118, 182, 152],
    led3: [57, 140, 107],
    led4: [22, 104, 82],
    ripple: [176, 131, 24],
    maxAlpha: 0.86,
    haloAlpha: 0.14,
  },
};

const GRID_STEP = 20;
const GRID_OFFSET = 10; // radial-gradient(50% 50%) centers each 20x20 dot at (10, 10)
const PROXIMITY_RADIUS = 148;
const RIPPLE_SPEED_PX_PER_MS = 0.36;
const RIPPLE_DURATION_MS = 1050;
const RIPPLE_BAND_PX = 38;
const AMBIENT_CYCLE_MS = 10500;
const AMBIENT_SWEEP_MS = 4600;
const AMBIENT_BAND_PX = 110;
const AMBIENT_PEAK = 0.34;

interface DotEnergy {
  energy: number;
  ripple: number;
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

function lerpChannel(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * t);
}

function sampleLedRgb(palette: LedPalette, energy: number, rippleMix: number): RgbTuple {
  let base: RgbTuple;
  if (energy <= 0.35) {
    const t = energy / 0.35;
    base = [
      lerpChannel(palette.led1[0], palette.led2[0], t),
      lerpChannel(palette.led1[1], palette.led2[1], t),
      lerpChannel(palette.led1[2], palette.led2[2], t),
    ];
  } else if (energy <= 0.7) {
    const t = (energy - 0.35) / 0.35;
    base = [
      lerpChannel(palette.led2[0], palette.led3[0], t),
      lerpChannel(palette.led2[1], palette.led3[1], t),
      lerpChannel(palette.led2[2], palette.led3[2], t),
    ];
  } else {
    const t = Math.min(1, (energy - 0.7) / 0.3);
    base = [
      lerpChannel(palette.led3[0], palette.led4[0], t),
      lerpChannel(palette.led3[1], palette.led4[1], t),
      lerpChannel(palette.led3[2], palette.led4[2], t),
    ];
  }

  if (rippleMix <= 0.02) return base;
  const blend = Math.min(0.85, rippleMix * 0.85);
  return [
    lerpChannel(base[0], palette.ripple[0], blend),
    lerpChannel(base[1], palette.ripple[1], blend),
    lerpChannel(base[2], palette.ripple[2], blend),
  ];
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
 * Lights up grid dots near the pointer with phosphor decay, emits butter/mint ripples
 * on empty-canvas clicks, and pulses a gentle ambient telemetry scan wave when idle.
 */
export const LedDotMatrixBackground: FC = () => {
  const { theme } = useTheme();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const paletteRef = useRef<LedPalette>(LED_PALETTES[theme]);
  const dotsRef = useRef<Map<number, DotEnergy>>(new Map());
  const drawSnapshotRef = useRef<((now: number) => void) | null>(null);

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
    let rafId: number | null = null;
    let lastFrameTime = performance.now();
    let hadDrawnDots = false;

    const resizeCanvas = () => {
      viewportW = window.innerWidth;
      viewportH = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(viewportW * dpr));
      canvas.height = Math.max(1, Math.floor(viewportH * dpr));
      canvas.style.width = `${viewportW}px`;
      canvas.style.height = `${viewportH}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const injectArea = (
      centerX: number,
      centerY: number,
      radius: number,
      scrollY: number,
      intensityFn: (dist: number) => { energy: number; ripple: number },
    ) => {
      const docCenterY = centerY + scrollY;
      const minCol = Math.max(0, Math.floor((centerX - radius - GRID_OFFSET) / GRID_STEP));
      const maxCol = Math.ceil((centerX + radius - GRID_OFFSET) / GRID_STEP);
      const minRow = Math.max(0, Math.floor((docCenterY - radius - GRID_OFFSET) / GRID_STEP));
      const maxRow = Math.ceil((docCenterY + radius - GRID_OFFSET) / GRID_STEP);

      for (let col = minCol; col <= maxCol; col++) {
        const vx = GRID_OFFSET + col * GRID_STEP;
        const dx = vx - centerX;
        for (let row = minRow; row <= maxRow; row++) {
          const docY = GRID_OFFSET + row * GRID_STEP;
          const dy = docY - docCenterY;
          const dist = Math.hypot(dx, dy);
          if (dist > radius) continue;

          const { energy, ripple } = intensityFn(dist);
          if (energy <= 0.01 && ripple <= 0.01) continue;

          const key = packGridKey(col, row);
          const existing = dots.get(key);
          if (existing) {
            if (energy > existing.energy) existing.energy = energy;
            if (ripple > existing.ripple) existing.ripple = ripple;
          } else {
            dots.set(key, { energy, ripple });
          }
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
      ctx.clearRect(0, 0, viewportW, viewportH);
      let drewAny = false;

      dots.forEach((dot, key) => {
        const col = unpackCol(key);
        const row = unpackRow(key);
        const vx = GRID_OFFSET + col * GRID_STEP;
        const vy = GRID_OFFSET + row * GRID_STEP - scrollY;

        if (vx < -16 || vx > viewportW + 16 || vy < -16 || vy > viewportH + 16) {
          return;
        }

        const total = Math.min(1, Math.max(dot.energy, dot.ripple));
        if (total <= 0.015) return;

        drewAny = true;
        const rippleMix = dot.ripple > 0.02 ? dot.ripple / (total + 0.001) : 0;
        const [r, g, b] = sampleLedRgb(palette, total, rippleMix);

        if (total > 0.34) {
          const haloRadius = 3.8 + total * 2.5;
          const haloAlpha = (total - 0.34) * palette.haloAlpha * 1.45;
          ctx.beginPath();
          ctx.arc(vx, vy, haloRadius, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${haloAlpha.toFixed(3)})`;
          ctx.fill();
        }

        const dotRadius = 1.05 + total * 1.45;
        const alpha = Math.min(palette.maxAlpha, 0.24 + total * 0.72);
        ctx.beginPath();
        ctx.arc(vx, vy, dotRadius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
        ctx.fill();
      });

      hadDrawnDots = drewAny;
    };

    const stepSimulation = (now: number) => {
      const dt = Math.min(48, Math.max(4, now - lastFrameTime));
      lastFrameTime = now;

      // Exponential decay normalized to 60fps so phosphor trails feel identical on 60Hz/120Hz
      const decay = Math.pow(0.91, dt / 16.667);
      const rippleDecay = Math.pow(0.89, dt / 16.667);

      dots.forEach((dot, key) => {
        dot.energy *= decay;
        dot.ripple *= rippleDecay;
        if (dot.energy < 0.012 && dot.ripple < 0.012) {
          dots.delete(key);
        }
      });

      const scrollY = window.scrollY;

      // 1. Pointer proximity LED underglow
      if (pointer.active) {
        injectArea(pointer.x, pointer.y, PROXIMITY_RADIUS, scrollY, (dist) => {
          const falloff = 1 - dist / PROXIMITY_RADIUS;
          return { energy: Math.pow(falloff, 1.65) * 0.96, ripple: 0 };
        });
      }

      // 2. Empty-canvas click ripples
      for (let i = ripples.length - 1; i >= 0; i--) {
        const wave = ripples[i];
        const age = now - wave.bornAt;
        if (age >= RIPPLE_DURATION_MS) {
          ripples.splice(i, 1);
          continue;
        }
        const progress = age / RIPPLE_DURATION_MS;
        const ringRadius = age * RIPPLE_SPEED_PX_PER_MS;
        const fade = Math.pow(1 - progress, 1.3);
        const vy = wave.docY - scrollY;
        const outerBound = ringRadius + RIPPLE_BAND_PX;

        injectArea(wave.docX, vy, outerBound, scrollY, (dist) => {
          const delta = Math.abs(dist - ringRadius);
          if (delta > RIPPLE_BAND_PX) return { energy: 0, ripple: 0 };
          const strength = (1 - delta / RIPPLE_BAND_PX) * fade * 0.92;
          return { energy: strength * 0.45, ripple: strength };
        });
      }

      // 3. Calm ambient diagonal telemetry sweep across the viewport
      const cyclePos = now % AMBIENT_CYCLE_MS;
      if (cyclePos <= AMBIENT_SWEEP_MS) {
        const t = cyclePos / AMBIENT_SWEEP_MS;
        const diagonalMax = viewportW + viewportH;
        const waveFront = -AMBIENT_BAND_PX + t * (diagonalMax + AMBIENT_BAND_PX * 2);

        const startCol = 0;
        const endCol = Math.ceil(viewportW / GRID_STEP);
        const startRow = Math.max(0, Math.floor((scrollY - GRID_OFFSET) / GRID_STEP));
        const endRow = Math.ceil((scrollY + viewportH - GRID_OFFSET) / GRID_STEP);

        for (let col = startCol; col <= endCol; col++) {
          const vx = GRID_OFFSET + col * GRID_STEP;
          for (let row = startRow; row <= endRow; row++) {
            const vy = GRID_OFFSET + row * GRID_STEP - scrollY;
            const diagPos = vx + vy * 0.85;
            const delta = Math.abs(diagPos - waveFront);
            if (delta > AMBIENT_BAND_PX) continue;

            const bell = 1 - delta / AMBIENT_BAND_PX;
            const energy = bell * bell * AMBIENT_PEAK;
            if (energy <= 0.015) continue;

            const key = packGridKey(col, row);
            const existing = dots.get(key);
            if (existing) {
              if (energy > existing.energy) existing.energy = energy;
            } else {
              dots.set(key, { energy, ripple: 0 });
            }
          }
        }
      }

      renderDots(scrollY);
    };

    drawSnapshotRef.current = (now: number) => {
      if (reducedMotion) return;
      stepSimulation(now);
    };

    const tick = (now: number) => {
      if (reducedMotion || document.hidden) {
        rafId = null;
        return;
      }
      stepSimulation(now);
      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (reducedMotion || document.hidden || rafId !== null) return;
      lastFrameTime = performance.now();
      rafId = window.requestAnimationFrame(tick);
    };

    const stopLoop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (reducedMotion || e.pointerType === 'touch') return;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (reducedMotion || isInteractiveTarget(e.target)) return;
      ripples.push({
        docX: e.clientX,
        docY: e.clientY + window.scrollY,
        bornAt: performance.now(),
      });
      if (ripples.length > 5) {
        ripples.shift();
      }
    };

    const handlePointerLeave = () => {
      pointer.active = false;
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        stopLoop();
      } else {
        startLoop();
      }
    };

    const handleMotionChange = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches;
      if (reducedMotion) {
        stopLoop();
        dots.clear();
        ripples.length = 0;
        ctx.clearRect(0, 0, viewportW, viewportH);
      } else {
        startLoop();
      }
    };

    resizeCanvas();
    if (!reducedMotion) {
      startLoop();
    }

    window.addEventListener('resize', resizeCanvas, { passive: true });
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    window.addEventListener('blur', handlePointerLeave);
    document.addEventListener('mouseleave', handlePointerLeave);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    motionQuery.addEventListener('change', handleMotionChange);

    return () => {
      stopLoop();
      drawSnapshotRef.current = null;
      window.removeEventListener('resize', resizeCanvas);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('blur', handlePointerLeave);
      document.removeEventListener('mouseleave', handlePointerLeave);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      motionQuery.removeEventListener('change', handleMotionChange);
    };
  }, []);

  // Synchronously swap palette and repaint inside flushSync so radial theme wipe captures exact LED colors
  useLayoutEffect(() => {
    paletteRef.current = LED_PALETTES[theme];
    drawSnapshotRef.current?.(performance.now());
  }, [theme]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="led-deskmat-canvas fixed inset-0 z-0 pointer-events-none select-none"
    />
  );
};

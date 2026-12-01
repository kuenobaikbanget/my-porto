const DEFAULT_LOW_FREQ = 55;
const DEFAULT_MAX_HIGH_FREQ = 13000;
export const REST_BAR_SCALE = 0.12;
const MIN_BAR_FLOOR = REST_BAR_SCALE;
const MIN_AGC_PEAK = 0.00072;

interface BandMapping {
  binStart: number;
  binEnd: number;
  centerBin: number;
  interpolate: boolean;
  eqWeight: number;
}

/**
 * Real-time CAVA-inspired spectrum engine with logarithmic frequency banding,
 * adaptive per-band noise-floor subtraction, automatic gain scaling, spatial
 * neighbor blending, gravity falloff, and peak-hold caps.
 */
export class CavaSpectrumEngine {
  readonly barCount: number;
  readonly bars: Float32Array;
  readonly peaks: Float32Array;

  private readonly rawBands: Float32Array;
  private readonly smoothedTargets: Float32Array;
  private readonly noiseFloor: Float32Array;
  private readonly fallVelocity: Float32Array;
  private readonly peakHoldTimer: Float32Array;

  private cachedSampleRate = 0;
  private cachedFftSize = 0;
  private bandMap: BandMapping[] = [];
  private noiseInitialized = false;
  private agcPeak = MIN_AGC_PEAK;

  constructor(barCount: number) {
    this.barCount = Math.max(1, barCount);
    this.bars = new Float32Array(this.barCount);
    this.peaks = new Float32Array(this.barCount);
    this.rawBands = new Float32Array(this.barCount);
    this.smoothedTargets = new Float32Array(this.barCount);
    this.noiseFloor = new Float32Array(this.barCount);
    this.fallVelocity = new Float32Array(this.barCount);
    this.peakHoldTimer = new Float32Array(this.barCount);
    this.resetMotion();
  }

  resetMotion(): void {
    this.bars.fill(MIN_BAR_FLOOR);
    this.peaks.fill(MIN_BAR_FLOOR);
    this.smoothedTargets.fill(MIN_BAR_FLOOR);
    this.fallVelocity.fill(0);
    this.peakHoldTimer.fill(0);
  }

  resetAll(): void {
    this.resetMotion();
    this.noiseFloor.fill(0);
    this.noiseInitialized = false;
    this.agcPeak = MIN_AGC_PEAK;
  }

  private ensureBandMap(sampleRate: number, fftSize: number, binCount: number): void {
    if (
      this.cachedSampleRate === sampleRate &&
      this.cachedFftSize === fftSize &&
      this.bandMap.length === this.barCount
    ) {
      return;
    }

    this.cachedSampleRate = sampleRate;
    this.cachedFftSize = fftSize;

    const highFreq = Math.min(DEFAULT_MAX_HIGH_FREQ, sampleRate * 0.45);
    const freqRatio = highFreq / DEFAULT_LOW_FREQ;
    const map: BandMapping[] = new Array(this.barCount);

    for (let i = 0; i < this.barCount; i++) {
      const f0 = DEFAULT_LOW_FREQ * Math.pow(freqRatio, i / this.barCount);
      const f1 = DEFAULT_LOW_FREQ * Math.pow(freqRatio, (i + 1) / this.barCount);
      const fCenter = Math.sqrt(f0 * f1);

      const binLowFloat = (f0 * fftSize) / sampleRate;
      const binHighFloat = (f1 * fftSize) / sampleRate;
      const centerBin = Math.min(
        binCount - 1.001,
        Math.max(1, (fCenter * fftSize) / sampleRate),
      );

      const binStart = Math.max(1, Math.min(binCount - 1, Math.floor(binLowFloat)));
      const binEnd = Math.max(binStart, Math.min(binCount - 1, Math.ceil(binHighFloat)));

      // Gentle treble boost so high-frequency keycap clacks balance low-end thock
      const eqWeight = Math.min(2.6, Math.max(0.7, Math.pow(fCenter / 220, 0.25)));

      map[i] = {
        binStart,
        binEnd,
        centerBin,
        interpolate: binHighFloat - binLowFloat < 1.25,
        eqWeight,
      };
    }

    this.bandMap = map;
  }

  stepFromFrequencyData(
    freqDb: Float32Array,
    sampleRate: number,
    fftSize: number,
    dtSec: number,
  ): number {
    const dt = Math.min(0.05, Math.max(0.001, dtSec));
    const binCount = freqDb.length;
    if (binCount < 4 || sampleRate <= 0 || fftSize <= 0) {
      return this.decayToFloor(dt);
    }

    this.ensureBandMap(sampleRate, fftSize, binCount);

    let frameMaxWeighted = 0;

    for (let i = 0; i < this.barCount; i++) {
      const band = this.bandMap[i];
      let mag = 0;

      if (band.interpolate) {
        const b0 = Math.floor(band.centerBin);
        const b1 = Math.min(binCount - 1, b0 + 1);
        const frac = band.centerBin - b0;
        const m0 = dbToLinear(freqDb[b0]);
        const m1 = dbToLinear(freqDb[b1]);
        mag = m0 + (m1 - m0) * frac;
      } else {
        let sum = 0;
        let peak = 0;
        const span = band.binEnd - band.binStart + 1;
        for (let b = band.binStart; b <= band.binEnd; b++) {
          const m = dbToLinear(freqDb[b]);
          sum += m;
          if (m > peak) peak = m;
        }
        const mean = sum / span;
        // Blend peak + mean so narrow switch transients inside wide high bands stay crisp
        mag = peak * 0.62 + mean * 0.38;
      }

      const weighted = mag * band.eqWeight;
      this.rawBands[i] = weighted;
      if (weighted > frameMaxWeighted) {
        frameMaxWeighted = weighted;
      }
    }

    // If audio buffer has not delivered samples yet, decay gently without corrupting noise floor
    if (frameMaxWeighted < 1e-6) {
      return this.decayToFloor(dt);
    }

    const alphaFloorDown = 1 - Math.exp(-dt / 0.16);
    const alphaFloorUp = 1 - Math.exp(-dt / 3.4);

    if (!this.noiseInitialized) {
      for (let i = 0; i < this.barCount; i++) {
        this.noiseFloor[i] = this.rawBands[i] * 0.85;
      }
      this.noiseInitialized = true;
    }

    let cleanMax = 0;
    for (let i = 0; i < this.barCount; i++) {
      const val = this.rawBands[i];
      const floor = this.noiseFloor[i];

      if (val < floor) {
        this.noiseFloor[i] = floor + (val - floor) * alphaFloorDown;
      } else if (val < floor * 2.1) {
        // Only raise floor on steady ambient hum, never on percussive keystroke hits
        this.noiseFloor[i] = floor + (val - floor) * alphaFloorUp;
      }

      const clean = Math.max(0, val - this.noiseFloor[i] * 1.06);
      this.rawBands[i] = clean;
      if (clean > cleanMax) {
        cleanMax = clean;
      }
    }

    // Smooth global auto-sensitivity (AGC)
    if (cleanMax > this.agcPeak) {
      const attackAgc = 1 - Math.exp(-dt / 0.055);
      this.agcPeak += (cleanMax - this.agcPeak) * attackAgc;
    } else {
      this.agcPeak = Math.max(MIN_AGC_PEAK, this.agcPeak * Math.exp(-dt / 1.3));
    }

    const denom = Math.max(MIN_AGC_PEAK, this.agcPeak * 0.76);
    for (let i = 0; i < this.barCount; i++) {
      const norm = Math.min(1, this.rawBands[i] / denom);
      // Square-root perceptual loudness curve for responsive keystroke dynamics
      const shaped = Math.pow(norm, 0.5);
      this.smoothedTargets[i] = MIN_BAR_FLOOR + shaped * (1 - MIN_BAR_FLOOR);
    }

    // One-pass CAVA-style spatial wave smoothing across adjacent bars
    return this.integrateTargets(dt);
  }

  /**
   * Fallback animation envelope when Web Audio AnalyserNode cannot attach
   * (e.g., restricted audio policies). Uses precomputed clip amplitudes.
   */
  stepFallback(
    waveform: readonly number[],
    progressRatio: number,
    elapsedSec: number,
    dtSec: number,
  ): number {
    const dt = Math.min(0.05, Math.max(0.001, dtSec));
    const len = waveform.length;
    if (len === 0) return this.decayToFloor(dt);

    const head = Math.max(0, Math.min(len - 1, progressRatio * (len - 1)));
    const idx0 = Math.floor(head);
    const idx1 = Math.min(len - 1, idx0 + 1);
    const frac = head - idx0;
    const localEnergy = waveform[idx0] * (1 - frac) + waveform[idx1] * frac;

    for (let i = 0; i < this.barCount; i++) {
      const wave =
        0.5 +
        0.3 * Math.sin(elapsedSec * 14 + i * 0.45) +
        0.2 * Math.cos(elapsedSec * 23 - i * 0.72);
      const shaped = Math.min(1, Math.max(0, localEnergy * wave));
      this.smoothedTargets[i] = MIN_BAR_FLOOR + shaped * (1 - MIN_BAR_FLOOR);
    }

    return this.integrateTargets(dt);
  }

  private decayToFloor(dt: number): number {
    for (let i = 0; i < this.barCount; i++) {
      this.smoothedTargets[i] = MIN_BAR_FLOOR;
    }
    return this.integrateTargets(dt);
  }

  private integrateTargets(dt: number): number {
    const attackAlpha = 1 - Math.exp(-dt / 0.015);
    const decayRate = Math.exp(-dt / 0.21);
    let energySum = 0;

    for (let i = 0; i < this.barCount; i++) {
      const left = this.smoothedTargets[i > 0 ? i - 1 : i];
      const center = this.smoothedTargets[i];
      const right = this.smoothedTargets[i < this.barCount - 1 ? i + 1 : i];
      const target = 0.16 * left + 0.68 * center + 0.16 * right;

      const cur = this.bars[i];
      let next: number;

      if (target >= cur) {
        next = cur + (target - cur) * attackAlpha;
        this.fallVelocity[i] = 0;
      } else {
        this.fallVelocity[i] += 5.8 * dt;
        const dropped = cur * decayRate - this.fallVelocity[i] * dt * 0.42;
        next = Math.max(target, dropped);
      }

      next = Math.min(1, Math.max(MIN_BAR_FLOOR, next));
      this.bars[i] = next;
      energySum += (next - MIN_BAR_FLOOR) / (1 - MIN_BAR_FLOOR);

      // Peak-hold cap physics
      if (next >= this.peaks[i]) {
        this.peaks[i] = next;
        this.peakHoldTimer[i] = 0.09;
      } else if (this.peakHoldTimer[i] > 0) {
        this.peakHoldTimer[i] -= dt;
      } else {
        this.peaks[i] = Math.max(next, this.peaks[i] - 0.85 * dt);
      }
    }

    return energySum / this.barCount;
  }

  /**
   * Smoothly settles all bars and peak caps back to the flat resting floor.
   * Returns true once all elements are within threshold of REST_BAR_SCALE.
   */
  settleStep(dtSec: number): boolean {
    const dt = Math.min(0.05, Math.max(0.001, dtSec));
    const ease = 1 - Math.exp(-dt / 0.065);
    const peakEase = 1 - Math.exp(-dt / 0.08);
    let settled = true;

    for (let i = 0; i < this.barCount; i++) {
      this.fallVelocity[i] = 0;
      this.peakHoldTimer[i] = 0;

      const nextBar = this.bars[i] + (REST_BAR_SCALE - this.bars[i]) * ease;
      const nextPeak = this.peaks[i] + (REST_BAR_SCALE - this.peaks[i]) * peakEase;

      if (Math.abs(nextBar - REST_BAR_SCALE) > 0.004 || Math.abs(nextPeak - REST_BAR_SCALE) > 0.004) {
        settled = false;
        this.bars[i] = nextBar;
        this.peaks[i] = nextPeak;
      } else {
        this.bars[i] = REST_BAR_SCALE;
        this.peaks[i] = REST_BAR_SCALE;
      }
    }

    return settled;
  }
}

function dbToLinear(db: number): number {
  if (!Number.isFinite(db) || db <= -118) return 0;
  return Math.pow(10, Math.min(0, db) / 20);
}

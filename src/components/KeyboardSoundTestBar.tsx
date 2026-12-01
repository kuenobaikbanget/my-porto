import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type FC,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { LuPause, LuPlay } from 'react-icons/lu';
import type { HobbySoundTest } from '../data/hobbies';
import { CavaSpectrumEngine, REST_BAR_SCALE } from '../utils/cavaSpectrum';

const SOUNDTEST_PLAY_EVENT = 'kueno:soundtest-play';
const BAR_STAGE_HEIGHT_PX = 28;
const PEAK_CAP_HEIGHT_PX = 2;

interface KeyboardSoundTestBarProps {
  soundTest: HobbySoundTest;
  isTabActive: boolean;
  variant?: 'card' | 'modal';
}

function formatSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function getPlayedBarColor(index: number, total: number): string {
  const pct = total > 1 ? Math.round((index / (total - 1)) * 100) : 0;
  return `color-mix(in srgb, var(--theme-accent-mint-dot) ${100 - pct}%, var(--theme-accent-butter-dot))`;
}

function getLiveUnplayedBarColor(index: number, total: number): string {
  const pct = total > 1 ? Math.round((index / (total - 1)) * 100) : 0;
  return `color-mix(in srgb, var(--theme-accent-sky-dot) ${100 - pct}%, var(--theme-accent-pink-dot))`;
}

export const KeyboardSoundTestBar: FC<KeyboardSoundTestBarProps> = ({
  soundTest,
  isTabActive,
  variant = 'card',
}) => {
  const instanceId = useId();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const rangeRef = useRef<HTMLInputElement | null>(null);
  const barRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const peakRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const waveformRef = useRef<HTMLDivElement | null>(null);
  const progressFillRef = useRef<HTMLSpanElement | null>(null);
  const scrubCursorRef = useRef<HTMLSpanElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastFrameMsRef = useRef<number | null>(null);
  const activeMixRef = useRef(0);
  const hasPlayedRef = useRef(false);
  const activeBarCountRef = useRef(0);
  const isSeekingRef = useRef(false);
  const bufferingTimerRef = useRef<number | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceAttachedRef = useRef(false);
  const freqDataRef = useRef<Float32Array<ArrayBuffer> | null>(null);
  const cavaRef = useRef<CavaSpectrumEngine>(new CavaSpectrumEngine(soundTest.waveform.length));
  const reducedMotionRef = useRef(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [duration, setDuration] = useState(soundTest.durationSec);
  const [displaySeconds, setDisplaySeconds] = useState(0);
  const [activeBarCount, setActiveBarCount] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (cavaRef.current.barCount !== soundTest.waveform.length) {
      cavaRef.current = new CavaSpectrumEngine(soundTest.waveform.length);
    } else {
      cavaRef.current.resetAll();
    }
    setDuration(soundTest.durationSec);
  }, [soundTest.durationSec, soundTest.waveform.length]);

  const applyRestWaveform = useCallback(() => {
    const count = soundTest.waveform.length;
    cavaRef.current.resetMotion();
    activeMixRef.current = 0;
    if (waveformRef.current) {
      delete waveformRef.current.dataset.settling;
    }
    const restTransform = `scaleY(${REST_BAR_SCALE.toFixed(3)})`;
    for (let i = 0; i < count; i++) {
      const barEl = barRefs.current[i];
      if (barEl) {
        barEl.style.transform = restTransform;
        barEl.style.opacity = '';
      }
      const peakEl = peakRefs.current[i];
      if (peakEl) {
        peakEl.style.opacity = '0';
        peakEl.style.transform = 'translate3d(0, 0, 0)';
      }
    }
  }, [soundTest.waveform.length]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => {
      reducedMotionRef.current = media.matches;
      if (media.matches) {
        applyRestWaveform();
      }
    };
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, [applyRestWaveform]);

  const ensureAnalyser = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio || typeof window === 'undefined') return;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;

      if (!sourceAttachedRef.current) {
        sourceAttachedRef.current = true;
        const source = ctx.createMediaElementSource(audio);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 1024;
        analyser.smoothingTimeConstant = 0.12;
        source.connect(analyser);
        analyser.connect(ctx.destination);
        analyserRef.current = analyser;
        freqDataRef.current = new Float32Array(new ArrayBuffer(analyser.frequencyBinCount * 4));
      }

      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
    } catch {
      // Keep standard HTMLAudioElement playback working if Web Audio setup fails
    }
  }, []);

  const syncTimelineUi = useCallback(
    (time: number, total: number) => {
      const count = soundTest.waveform.length;
      const safeTotal = total > 0 ? total : soundTest.durationSec;
      const clampedTime = Math.min(Math.max(time, 0), safeTotal);
      const ratio = safeTotal > 0 ? clampedTime / safeTotal : 0;

      if (rangeRef.current) {
        rangeRef.current.value = clampedTime.toFixed(2);
      }

      if (progressFillRef.current) {
        progressFillRef.current.style.transform = `scaleX(${ratio.toFixed(4)})`;
      }

      const nextWholeSec = Math.floor(clampedTime);
      setDisplaySeconds((prev) => (prev === nextWholeSec ? prev : nextWholeSec));

      const nextActiveCount = ratio > 0 ? Math.min(count, Math.max(1, Math.ceil(ratio * count))) : 0;
      activeBarCountRef.current = nextActiveCount;
      setActiveBarCount((prev) => (prev === nextActiveCount ? prev : nextActiveCount));

      return { clampedTime, ratio, nextActiveCount };
    },
    [soundTest.durationSec, soundTest.waveform.length],
  );

  const renderCavaFrame = useCallback(
    (mix: number, playedCount: number, directionalWake: boolean) => {
      const count = soundTest.waveform.length;
      const maxTravelPx = BAR_STAGE_HEIGHT_PX - PEAK_CAP_HEIGHT_PX;
      const cavaBars = cavaRef.current.bars;
      const cavaPeaks = cavaRef.current.peaks;
      const denom = Math.max(1, count - 1);

      for (let i = 0; i < count; i++) {
        const wake = directionalWake
          ? Math.min(1, Math.max(0, mix * 1.32 - (i / denom) * 0.32))
          : mix;
        const val = REST_BAR_SCALE + (cavaBars[i] - REST_BAR_SCALE) * wake;
        const barEl = barRefs.current[i];
        if (barEl) {
          barEl.style.transform = `scaleY(${val.toFixed(3)})`;
          const isPlayedBar = i < playedCount;
          if (directionalWake || mix > 0.02) {
            const activeOpacity = isPlayedBar ? 0.85 + 0.15 * val : 0.44 + 0.54 * val;
            const restOpacity = isPlayedBar ? 0.86 : 0.56;
            barEl.style.opacity = (restOpacity + (activeOpacity - restOpacity) * wake).toFixed(2);
          } else {
            barEl.style.opacity = '';
          }
        }

        const peakEl = peakRefs.current[i];
        if (peakEl) {
          const peakVal = REST_BAR_SCALE + (cavaPeaks[i] - REST_BAR_SCALE) * wake;
          const yOffset = -Math.max(0, peakVal * maxTravelPx);
          peakEl.style.transform = `translate3d(0, ${yOffset.toFixed(1)}px, 0)`;
          const basePeakOpacity = peakVal > REST_BAR_SCALE + 0.04 ? 0.45 + 0.55 * peakVal : 0;
          peakEl.style.opacity = (basePeakOpacity * wake).toFixed(2);
        }
      }
    },
    [soundTest.waveform.length],
  );

  const syncVisualProgress = useCallback(
    (time: number, total: number, animateBars = false, frameMs?: number) => {
      const bars = soundTest.waveform;
      const { clampedTime, ratio, nextActiveCount } = syncTimelineUi(time, total);

      if (!animateBars || reducedMotionRef.current) {
        return;
      }

      const nowMs = frameMs ?? performance.now();
      const dtSec =
        lastFrameMsRef.current !== null ? (nowMs - lastFrameMsRef.current) / 1000 : 1 / 60;
      lastFrameMsRef.current = nowMs;

      const safeDt = Math.min(0.05, Math.max(0.001, dtSec));
      activeMixRef.current += (1 - activeMixRef.current) * (1 - Math.exp(-safeDt / 0.068));

      const analyser = analyserRef.current;
      const freqData = freqDataRef.current;
      const ctx = audioCtxRef.current;
      const cava = cavaRef.current;

      if (analyser && freqData && ctx && ctx.state === 'running') {
        analyser.getFloatFrequencyData(freqData);
        cava.stepFromFrequencyData(freqData, ctx.sampleRate, analyser.fftSize, safeDt);
      } else {
        cava.stepFallback(bars, ratio, clampedTime, safeDt);
      }

      renderCavaFrame(activeMixRef.current, nextActiveCount, true);
    },
    [renderCavaFrame, soundTest.waveform, syncTimelineUi],
  );

  // Smooth active spectrum & settle-down transitions
  useEffect(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    if (!isPlaying) {
      if (!hasPlayedRef.current || reducedMotionRef.current) {
        lastFrameMsRef.current = null;
        applyRestWaveform();
        return;
      }

      if (waveformRef.current) {
        waveformRef.current.dataset.settling = 'true';
      }
      lastFrameMsRef.current = performance.now();

      const settleTick = (nowMs: number) => {
        const dtSec =
          lastFrameMsRef.current !== null ? (nowMs - lastFrameMsRef.current) / 1000 : 1 / 60;
        lastFrameMsRef.current = nowMs;
        const safeDt = Math.min(0.05, Math.max(0.001, dtSec));

        activeMixRef.current *= Math.exp(-safeDt / 0.072);
        const settled = cavaRef.current.settleStep(safeDt);
        renderCavaFrame(activeMixRef.current, activeBarCountRef.current, false);

        if (settled && activeMixRef.current < 0.02) {
          rafRef.current = null;
          lastFrameMsRef.current = null;
          applyRestWaveform();
          return;
        }

        rafRef.current = window.requestAnimationFrame(settleTick);
      };

      rafRef.current = window.requestAnimationFrame(settleTick);
      return () => {
        if (rafRef.current !== null) {
          window.cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
        lastFrameMsRef.current = null;
      };
    }

    hasPlayedRef.current = true;
    if (waveformRef.current) {
      delete waveformRef.current.dataset.settling;
    }
    lastFrameMsRef.current = performance.now();

    const tick = (nowMs: number) => {
      const audio = audioRef.current;
      if (audio && !audio.paused) {
        const dur =
          Number.isFinite(audio.duration) && audio.duration > 0
            ? audio.duration
            : soundTest.durationSec;
        if (reducedMotionRef.current) {
          syncTimelineUi(audio.currentTime, dur);
        } else {
          syncVisualProgress(audio.currentTime, dur, true, nowMs);
        }
        rafRef.current = window.requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
      }
    };

    rafRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      lastFrameMsRef.current = null;
    };
  }, [
    applyRestWaveform,
    isPlaying,
    renderCavaFrame,
    soundTest.durationSec,
    syncTimelineUi,
    syncVisualProgress,
  ]);

  // Pause automatically if another SoundTestBar instance starts playing
  useEffect(() => {
    const handleOtherPlay = (event: Event) => {
      const custom = event as CustomEvent<string>;
      if (custom.detail !== instanceId && audioRef.current && !audioRef.current.paused) {
        audioRef.current.pause();
      }
    };
    window.addEventListener(SOUNDTEST_PLAY_EVENT, handleOtherPlay);
    return () => window.removeEventListener(SOUNDTEST_PLAY_EVENT, handleOtherPlay);
  }, [instanceId]);

  // Pause automatically if tab/modal closes
  useEffect(() => {
    if (!isTabActive && audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause();
    }
  }, [isTabActive]);

  useEffect(() => {
    const audio = audioRef.current;
    const ctx = audioCtxRef.current;
    return () => {
      if (audio && !audio.paused) {
        audio.pause();
      }
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
      if (bufferingTimerRef.current !== null) {
        window.clearTimeout(bufferingTimerRef.current);
      }
      if (ctx && ctx.state !== 'closed') {
        void ctx.close().catch(() => undefined);
      }
    };
  }, []);

  const clearBuffering = useCallback(() => {
    if (bufferingTimerRef.current !== null) {
      window.clearTimeout(bufferingTimerRef.current);
      bufferingTimerRef.current = null;
    }
    setIsBuffering(false);
  }, []);

  const scheduleBuffering = useCallback(() => {
    if (isSeekingRef.current) return;
    if (bufferingTimerRef.current !== null) return;
    bufferingTimerRef.current = window.setTimeout(() => {
      bufferingTimerRef.current = null;
      if (!isSeekingRef.current && audioRef.current && !audioRef.current.paused) {
        setIsBuffering(true);
      }
    }, 180);
  }, []);

  const handleTogglePlay = async () => {
    const audio = audioRef.current;
    if (!audio) return;

    setErrorMsg(null);
    if (!audio.paused) {
      audio.pause();
      return;
    }

    window.dispatchEvent(new CustomEvent(SOUNDTEST_PLAY_EVENT, { detail: instanceId }));

    if (audio.ended) {
      audio.currentTime = 0;
      syncTimelineUi(0, duration);
    }

    await ensureAnalyser();

    void audio.play().catch((err: unknown) => {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setIsPlaying(false);
      clearBuffering();
      setErrorMsg('Audio playback unavailable in this browser.');
    });
  };

  const handleSeek = (event: ChangeEvent<HTMLInputElement>) => {
    const audio = audioRef.current;
    const nextTime = Number(event.target.value);
    if (!Number.isFinite(nextTime)) return;

    setErrorMsg(null);
    isSeekingRef.current = true;
    clearBuffering();
    if (audio) {
      audio.currentTime = nextTime;
    }
    if (isPlaying) {
      syncVisualProgress(nextTime, duration, true);
    } else {
      syncTimelineUi(nextTime, duration);
    }
  };

  const handleRangePointerDown = () => {
    isSeekingRef.current = true;
    clearBuffering();
  };

  const handleRangePointerMove = (event: ReactPointerEvent<HTMLInputElement>) => {
    const cursor = scrubCursorRef.current;
    if (!cursor) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    cursor.style.left = `${(pct * 100).toFixed(2)}%`;
    cursor.style.opacity = '1';
  };

  const handleRangePointerEnd = (event: ReactPointerEvent<HTMLInputElement>) => {
    if (event.type === 'pointerup' || event.type === 'pointercancel') {
      isSeekingRef.current = false;
    }
    if (event.type === 'pointerup' && event.pointerType === 'mouse') return;
    if (scrubCursorRef.current) {
      scrubCursorRef.current.style.opacity = '0';
    }
  };

  const formattedCurrent = formatSeconds(displaySeconds);
  const formattedTotal = formatSeconds(duration);
  const headIndex = isPlaying && activeBarCount > 0 ? activeBarCount - 1 : -1;

  return (
    <div
      className={
        variant === 'modal'
          ? 'rounded-xl border border-[var(--theme-border-well)] bg-[var(--theme-well)] px-3 py-2.5 sm:px-3.5'
          : 'recessed-well mt-3 rounded-xl px-3 py-2.5 sm:px-3.5'
      }
    >
      <audio
        ref={audioRef}
        preload="none"
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) {
            setDuration(d);
          }
        }}
        onPlay={() => {
          if (audioCtxRef.current?.state === 'suspended') {
            void audioCtxRef.current.resume().catch(() => undefined);
          }
          setIsPlaying(true);
          clearBuffering();
        }}
        onPlaying={clearBuffering}
        onCanPlay={clearBuffering}
        onSeeked={() => {
          isSeekingRef.current = false;
          clearBuffering();
        }}
        onWaiting={scheduleBuffering}
        onPause={() => {
          isSeekingRef.current = false;
          setIsPlaying(false);
          clearBuffering();
        }}
        onEnded={() => {
          isSeekingRef.current = false;
          setIsPlaying(false);
          clearBuffering();
          syncTimelineUi(0, duration);
        }}
        onTimeUpdate={(e) => {
          if (!isPlaying) {
            syncTimelineUi(e.currentTarget.currentTime, duration);
          }
        }}
        onError={() => {
          isSeekingRef.current = false;
          setIsPlaying(false);
          clearBuffering();
          setErrorMsg('Failed to load typing sound clip.');
        }}
      >
        <source src={soundTest.sources.ogg} type="audio/ogg; codecs=opus" />
        <source src={soundTest.sources.mp3} type="audio/mpeg" />
      </audio>

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => void handleTogglePlay()}
          aria-pressed={isPlaying}
          aria-label={
            isPlaying
              ? `Pause ${soundTest.board} ${soundTest.label}`
              : `Play ${soundTest.board} ${soundTest.label}`
          }
          className={`keycap min-h-[44px] min-w-[84px] shrink-0 justify-center px-3 py-2 text-xs sm:min-h-[38px] sm:py-1.5 ${
            isPlaying ? 'keycap-mint' : 'text-[var(--theme-ink-primary)]'
          }`}
        >
          {isPlaying ? (
            <LuPause className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <LuPlay className="h-3.5 w-3.5 shrink-0 translate-x-[0.5px]" aria-hidden="true" />
          )}
          <span>{isBuffering ? 'Loading' : isPlaying ? 'Pause' : 'Listen'}</span>
        </button>

        <div className="@container min-w-0 flex-1">
          <div className="mb-1 flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 shrink-0 rounded-full transition-colors ${
                  isPlaying
                    ? 'led-sync-dot bg-[var(--theme-accent-mint-dot)]'
                    : 'bg-[var(--theme-accent-butter-dot)]'
                }`}
              />
              <span className="truncate font-mono text-xs text-[var(--theme-ink-primary)]">
                <span className="font-semibold">{soundTest.board}</span>
                <span className="hidden @[275px]:inline">
                  <span className="mx-1.5 text-[var(--theme-ink-legend)]" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-[var(--theme-ink-muted)]">{soundTest.label}</span>
                </span>
              </span>
            </div>

            <span className="shrink-0 font-mono text-[11px] tabular-nums text-[var(--theme-ink-legend)]">
              {formattedCurrent} / {formattedTotal}
            </span>
          </div>

          <div className="relative flex items-center">
            <input
              ref={rangeRef}
              type="range"
              min={0}
              max={duration}
              step={0.05}
              defaultValue={0}
              onChange={handleSeek}
              onPointerDown={handleRangePointerDown}
              onPointerMove={handleRangePointerMove}
              onPointerLeave={handleRangePointerEnd}
              onPointerUp={handleRangePointerEnd}
              onPointerCancel={handleRangePointerEnd}
              onKeyUp={() => {
                isSeekingRef.current = false;
              }}
              aria-label={`Seek ${soundTest.board} ${soundTest.label}`}
              aria-valuetext={`${formattedCurrent} of ${formattedTotal}`}
              className="soundtest-range"
            />
            <div
              ref={waveformRef}
              className="soundtest-waveform"
              data-playing={isPlaying ? 'true' : undefined}
              aria-hidden="true"
            >
              <div className="soundtest-bars">
                {soundTest.waveform.map((_, idx) => {
                  const isPlayed = idx < activeBarCount;
                  const isHead = idx === headIndex;
                  const barColor = isPlayed
                    ? getPlayedBarColor(idx, soundTest.waveform.length)
                    : isPlaying
                      ? getLiveUnplayedBarColor(idx, soundTest.waveform.length)
                      : undefined;
                  return (
                    <span
                      key={idx}
                      className="soundtest-col"
                      style={
                        barColor
                          ? ({ '--soundtest-bar-color': barColor } as CSSProperties)
                          : undefined
                      }
                    >
                      <span
                        ref={(node) => {
                          barRefs.current[idx] = node;
                        }}
                        data-played={isPlayed ? 'true' : undefined}
                        data-head={isHead ? 'true' : undefined}
                        style={{
                          transform: `scaleY(${REST_BAR_SCALE.toFixed(3)})`,
                        }}
                        className="soundtest-bar"
                      />
                      <span
                        ref={(node) => {
                          peakRefs.current[idx] = node;
                        }}
                        data-played={isPlayed ? 'true' : undefined}
                        className="soundtest-peak"
                      />
                    </span>
                  );
                })}
              </div>
              <span ref={scrubCursorRef} className="soundtest-scrub-cursor" />
              <div className="soundtest-progress-track">
                <span ref={progressFillRef} className="soundtest-progress-fill" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {errorMsg ? (
        <p role="status" className="mt-2 font-mono text-[11px] text-[var(--theme-accent-pink)]">
          {errorMsg}
        </p>
      ) : null}
    </div>
  );
};

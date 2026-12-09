import { useEffect, useState, type FC } from 'react';
import { useIntro } from '../context/useIntro';
import { LogoMark } from './LogoMark';

type BootKind = 'banner' | 'kmsg' | 'ok';

interface BootLine {
  atMs: number;
  kind: BootKind;
  stamp?: string;
  text: string;
}

const BOOT_COMPLETE_MS = 3100;
const BOOT_FADE_OUT_MS = 520;
const LOG_WINDOW = 7;

const BOOT_LINES: readonly BootLine[] = [
  { atMs: 140, kind: 'banner', text: 'CachyOS Linux  ·  early boot' },
  { atMs: 320, kind: 'kmsg', stamp: '0.000000', text: 'Linux version linux-cachyos (kueno@cachyos)' },
  { atMs: 520, kind: 'kmsg', stamp: '0.000041', text: 'Command line: quiet' },
  { atMs: 740, kind: 'kmsg', stamp: '0.173882', text: 'Kernel command line parsed' },
  { atMs: 980, kind: 'kmsg', stamp: '0.441290', text: 'sched: PREEMPT_DYNAMIC enabled' },
  { atMs: 1220, kind: 'kmsg', stamp: '0.802441', text: 'Freeing unused kernel memory' },
  { atMs: 1460, kind: 'kmsg', stamp: '0.991002', text: 'Run /sbin/init as init process' },
  { atMs: 1700, kind: 'ok', text: 'Mounted /boot.' },
  { atMs: 1920, kind: 'ok', text: 'Started Load Kernel Modules.' },
  { atMs: 2140, kind: 'ok', text: 'Started KWin (Wayland).' },
  { atMs: 2360, kind: 'ok', text: 'Started Plasma Desktop.' },
  { atMs: 2580, kind: 'ok', text: 'Started Krohnkite tiling.' },
  { atMs: 2800, kind: 'ok', text: 'Reached target Graphical Interface.' },
];

const BOOT_MARKS = [0, ...BOOT_LINES.map((line) => line.atMs), BOOT_COMPLETE_MS];

function kmsgStamp(stamp: string): string {
  return `[${stamp.padStart(12, ' ')}]`;
}

function bootFraction(elapsedMs: number): number {
  const spanCount = BOOT_MARKS.length - 1;
  for (let index = 0; index < spanCount; index += 1) {
    const start = BOOT_MARKS[index];
    const end = BOOT_MARKS[index + 1];
    if (elapsedMs <= end) {
      const span = end - start;
      const local = span === 0 ? 1 : (elapsedMs - start) / span;
      return Math.min(1, Math.max(0, (index + local) / spanCount));
    }
  }
  return 1;
}

export const BootSplash: FC = () => {
  const { isBooting, finishBoot } = useIntro();
  const [isMounted, setIsMounted] = useState(isBooting);
  const [isExiting, setIsExiting] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    if (!isMounted) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      finishBoot();
      setIsMounted(false);
      return;
    }

    const startTime = performance.now();
    let rafId: number | null = null;
    let unmountTimer: number | undefined;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      setElapsedMs(elapsed);
      if (elapsed < BOOT_COMPLETE_MS) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);

    const exitTimer = window.setTimeout(() => {
      finishBoot();
      setIsExiting(true);

      unmountTimer = window.setTimeout(() => {
        setIsMounted(false);
      }, BOOT_FADE_OUT_MS);
    }, BOOT_COMPLETE_MS);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.clearTimeout(exitTimer);
      if (unmountTimer !== undefined) {
        window.clearTimeout(unmountTimer);
      }
    };
  }, [isMounted, finishBoot]);

  if (!isMounted) return null;

  const visibleLines = BOOT_LINES.filter((line) => elapsedMs >= line.atMs);
  const windowedLines = visibleLines.slice(-LOG_WINDOW);
  const completedCount = visibleLines.length;
  const progressFraction = bootFraction(elapsedMs);
  const totalPercent = Math.round(progressFraction * 100);
  const isUserspace = elapsedMs >= 1460;
  const isGraphical = elapsedMs >= 2140;
  const isReady = elapsedMs >= 2800;

  let statusPrefix = 'KERNEL';
  let statusTag = 'POST';
  let statusMessage = 'Early platform init...';

  if (isReady) {
    statusPrefix = 'SESSION';
    statusTag = 'READY';
    statusMessage = 'Handing off to Plasma...';
  } else if (isGraphical) {
    statusPrefix = 'INIT';
    statusTag = 'START';
    statusMessage = 'Starting Plasma on Wayland...';
  } else if (isUserspace) {
    statusPrefix = 'INIT';
    statusTag = 'START';
    statusMessage = 'Starting /sbin/init...';
  } else if (elapsedMs >= 740) {
    statusTag = 'BOOT';
    statusMessage = 'Bringing up the kernel...';
  }

  const consoleTitle = isUserspace ? 'tty1 · systemd · graphical.target' : 'tty1 · linux · /dev/console';
  const footerTag = isGraphical ? 'plasma · wayland' : 'linux-cachyos · tty1';

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading portfolio"
      className={`boot-splash fixed inset-0 z-[100] flex items-center justify-center p-3 select-none sm:p-6 ${
        isExiting ? 'boot-splash-exit pointer-events-none' : ''
      }`}
    >
      <span className="sr-only">Loading portfolio...</span>

      <div
        aria-hidden="true"
        className={`bento-card boot-console relative z-10 flex w-full max-w-[610px] flex-col gap-3 p-3.5 sm:p-4 ${
          isExiting ? 'boot-console-exit' : ''
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-mono text-[11px] font-semibold text-[var(--theme-ink-legend)]">
            <LogoMark
              title=""
              className="h-5 w-5 shrink-0 text-[var(--theme-ink-primary)]"
            />
            <span className="font-display text-[15px] font-bold tracking-tight text-[var(--theme-ink-primary)]">
              kueno
            </span>
            <span>// tty1</span>
          </div>

          <div className="recessed-well inline-flex items-center gap-2 rounded-lg px-2.5 py-1 font-mono text-[11px] font-medium text-[var(--theme-accent-mint)]">
            <span
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                isReady
                  ? 'bg-[var(--theme-accent-mint-dot)]'
                  : 'led-sync-dot bg-[var(--theme-accent-butter-dot)]'
              }`}
            />
            <span className="text-[var(--theme-ink-legend)]">{statusPrefix} //</span>
            <span
              className={
                isReady
                  ? 'text-[var(--theme-accent-mint)]'
                  : 'text-[var(--theme-accent-butter)]'
              }
            >
              {statusTag}
            </span>
          </div>
        </div>

        <div className="overflow-hidden rounded-[14px] border border-[var(--theme-terminal-border)] bg-[var(--theme-terminal-bg)] font-mono shadow-[inset_0_2px_6px_var(--theme-terminal-shadow)]">
          <div className="flex items-center justify-between gap-3 border-b border-[var(--theme-border-well)] bg-[var(--theme-terminal-bar)] px-3 py-2 text-[11px] text-[var(--theme-ink-legend)]">
            <div className="flex shrink-0 items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[var(--theme-accent-pink-dot)] opacity-85" />
              <span className="h-2 w-2 rounded-full bg-[var(--theme-accent-butter-dot)] opacity-85" />
              <span className="h-2 w-2 rounded-full bg-[var(--theme-accent-mint-dot)] opacity-85" />
            </div>
            <span className="truncate">{consoleTitle}</span>
          </div>

          <div className="flex h-[158px] flex-col justify-end gap-1 overflow-hidden px-2.5 py-3 text-[10px] leading-snug sm:h-[176px] sm:px-3.5 sm:py-3.5 sm:text-[11px]">
            {windowedLines.length === 0 ? (
              <div className="flex h-3.5 items-center">
                <span className="boot-cursor inline-block h-3 w-1.5 bg-[var(--theme-accent-mint)]" />
              </div>
            ) : null}
            {windowedLines.map((line, index) => {
              const isLatest = index === windowedLines.length - 1;
              const isLive = isLatest && !isReady;

              return (
                <div key={`${line.atMs}-${line.text}`} className="boot-line flex min-w-0 items-baseline gap-2">
                  {line.kind === 'banner' ? (
                    <span className="min-w-0 truncate font-semibold text-[var(--theme-accent-sky)]">
                      {line.text}
                    </span>
                  ) : null}

                  {line.kind === 'kmsg' && line.stamp ? (
                    <span
                      className={`shrink-0 whitespace-pre ${
                        isLive
                          ? 'text-[var(--theme-accent-butter)]'
                          : 'text-[var(--theme-ink-legend)]'
                      }`}
                    >
                      {kmsgStamp(line.stamp)}
                    </span>
                  ) : null}

                  {line.kind === 'ok' ? (
                    <span className="shrink-0 font-semibold whitespace-pre text-[var(--theme-accent-mint)]">
                      [  OK  ]
                    </span>
                  ) : null}

                  {line.kind !== 'banner' ? (
                    <span
                      className={`min-w-0 truncate ${
                        isLive
                          ? 'text-[var(--theme-accent-butter)]'
                          : 'text-[var(--theme-ink-primary)]'
                      }`}
                    >
                      {line.text}
                    </span>
                  ) : null}

                  {isLatest ? (
                    <span className="boot-cursor inline-block h-3 w-1.5 shrink-0 translate-y-px bg-[var(--theme-accent-mint)]" />
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2.5 font-mono text-[11px] text-[var(--theme-ink-legend)]">
            <span className="font-semibold text-[var(--theme-ink-primary)] tabular-nums">
              boot ({completedCount}/{BOOT_LINES.length})
            </span>

            <div className="recessed-well h-[5px] flex-1 overflow-hidden rounded-full">
              <div
                className="boot-filament-fill h-full w-full rounded-full"
                style={{ transform: `scaleX(${progressFraction})` }}
              />
            </div>

            <span className="min-w-[36px] text-right font-semibold tabular-nums text-[var(--theme-accent-mint)]">
              {totalPercent}%
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 font-mono text-[10.5px] text-[var(--theme-ink-legend)]">
            <span className="truncate">{statusMessage}</span>
            <span className="shrink-0">{footerTag}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

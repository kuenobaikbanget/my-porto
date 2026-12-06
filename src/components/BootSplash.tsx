import { useEffect, useState, type FC } from 'react';
import { useIntro } from '../context/useIntro';
import { LogoMark } from './LogoMark';

interface PacmanPackage {
  name: string;
  version: string;
  startMs: number;
  durationMs: number;
}

const PACMAN_COMMAND = 'sudo pacman -Syu';
const TYPE_INTERVAL_MS = 26;
const SYNC_REVEAL_MS = 520;
const UPGRADE_REVEAL_MS = 820;
const HOOK_REVEAL_MS = 2420;
const BOOT_COMPLETE_MS = 3100;
const BOOT_FADE_OUT_MS = 520;
const BAR_SLOTS = 12;

const PACMAN_PACKAGES: readonly PacmanPackage[] = [
  { name: 'libbraincell', version: '2.0-1', startMs: 950, durationMs: 400 },
  { name: 'tuxedo-cat-kmod', version: '1.4-2', startMs: 1300, durationMs: 400 },
  { name: 'sleep-debt-scheduler', version: '0.9-rc1', startMs: 1650, durationMs: 400 },
  { name: 'kueno-session', version: '2026-1', startMs: 2000, durationMs: 400 },
];

function formatCandyBar(percent: number): string {
  if (percent <= 0) {
    let idle = '';
    for (let i = 0; i < BAR_SLOTS; i++) {
      idle += i % 2 === 0 ? 'o' : ' ';
    }
    return `[${idle}]`;
  }
  const filled = Math.round((percent / 100) * BAR_SLOTS);
  if (filled >= BAR_SLOTS) {
    return `[${'-'.repeat(BAR_SLOTS)}]`;
  }
  const chomper = Math.floor(percent / 8) % 2 === 0 ? 'C' : 'c';
  let remaining = '';
  for (let i = filled + 1; i < BAR_SLOTS; i++) {
    remaining += i % 2 === 0 ? 'o' : ' ';
  }
  return `[${'-'.repeat(filled)}${chomper}${remaining}]`;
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

  const typedChars = Math.min(PACMAN_COMMAND.length, Math.floor(elapsedMs / TYPE_INTERVAL_MS));
  const typedText = PACMAN_COMMAND.slice(0, typedChars);
  const isTyping = typedChars < PACMAN_COMMAND.length;
  const showSync = elapsedMs >= SYNC_REVEAL_MS;
  const showUpgrade = elapsedMs >= UPGRADE_REVEAL_MS;
  const showHook = elapsedMs >= HOOK_REVEAL_MS;

  let exactProgressSum = 0;
  let completedCount = 0;
  const pkgProgress = PACMAN_PACKAGES.map((pkg) => {
    const local = elapsedMs - pkg.startMs;
    const exactPct = local <= 0 ? 0 : Math.min(100, (local / pkg.durationMs) * 100);
    const pct = Math.round(exactPct);
    exactProgressSum += exactPct;
    if (pct >= 100) completedCount++;
    return pct;
  });

  const progressFraction = exactProgressSum / (PACMAN_PACKAGES.length * 100);
  const totalPercent = Math.round(progressFraction * 100);

  let statusTag = 'BOOT';
  let statusMessage = 'Executing sudo pacman -Syu...';
  if (showHook) {
    statusTag = 'READY';
    statusMessage = 'Starting desktop session...';
  } else if (showUpgrade) {
    statusTag = '-SYU';
    statusMessage = `Upgrading packages (${PACMAN_PACKAGES.length} targets)...`;
  } else if (showSync) {
    statusTag = 'SYNC';
    statusMessage = 'Synchronizing cachyos-v3, extra...';
  }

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
        {/* Top Bezel */}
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
                showHook
                  ? 'bg-[var(--theme-accent-mint-dot)]'
                  : 'led-sync-dot bg-[var(--theme-accent-butter-dot)]'
              }`}
            />
            <span className="text-[var(--theme-ink-legend)]">PACMAN //</span>
            <span
              className={
                showHook
                  ? 'text-[var(--theme-accent-mint)]'
                  : 'text-[var(--theme-accent-butter)]'
              }
            >
              {statusTag}
            </span>
          </div>
        </div>

        {/* Konsole Terminal Window */}
        <div className="overflow-hidden rounded-[14px] border border-[var(--theme-terminal-border)] bg-[var(--theme-terminal-bg)] font-mono shadow-[inset_0_2px_6px_var(--theme-terminal-shadow)]">
          <div className="flex items-center justify-between border-b border-[var(--theme-border-well)] bg-[var(--theme-terminal-bar)] px-3 py-2 text-[11px] text-[var(--theme-ink-legend)]">
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[var(--theme-accent-pink-dot)] opacity-85" />
              <span className="h-2 w-2 rounded-full bg-[var(--theme-accent-butter-dot)] opacity-85" />
              <span className="h-2 w-2 rounded-full bg-[var(--theme-accent-mint-dot)] opacity-85" />
            </div>
            <span>konsole · fish · ~/kueno</span>
          </div>

          <div className="flex flex-col gap-2 px-2.5 py-3 text-[10px] leading-snug sm:px-3.5 sm:py-3.5 sm:text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-[var(--theme-ink-primary)]">
              <span className="text-[var(--theme-accent-sky)]">kueno@cachyos</span>
              <span className="text-[var(--theme-accent-mint)]">❯</span>
              <span>{typedText}</span>
              {isTyping ? (
                <span className="inline-block h-3.5 w-1.5 bg-[var(--theme-accent-mint)]" />
              ) : null}
            </div>

            <div
              className={`font-semibold text-[var(--theme-accent-sky)] transition-opacity duration-150 ${
                showSync ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <span className="text-[var(--theme-accent-mint)]">::</span> Syncing databases...{' '}
              <span className="font-medium text-[var(--theme-accent-mint)]">
                cachyos-v3, extra
              </span>
            </div>

            <div
              className={`font-semibold text-[var(--theme-accent-sky)] transition-opacity duration-150 ${
                showUpgrade ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <span className="text-[var(--theme-accent-mint)]">::</span> Starting full system upgrade...
            </div>

            <div
              className={`flex flex-col gap-1.5 pl-0.5 transition-opacity duration-150 ${
                showUpgrade ? 'opacity-100' : 'opacity-0'
              }`}
            >
              {PACMAN_PACKAGES.map((pkg, idx) => {
                const pct = pkgProgress[idx];
                const isDone = pct >= 100;
                const isActive = pct > 0 && pct < 100;

                return (
                  <div
                    key={pkg.name}
                    className="grid grid-cols-[minmax(0,1fr)_auto_36px] items-center gap-1.5 sm:grid-cols-[minmax(0,1fr)_64px_auto_40px] sm:gap-2.5"
                  >
                    <span
                      className={`truncate ${
                        isActive || isDone
                          ? 'text-[var(--theme-ink-primary)]'
                          : 'text-[var(--theme-ink-legend)]'
                      }`}
                    >
                      <span className="mr-1.5 text-[var(--theme-ink-legend)]">
                        ({idx + 1}/{PACMAN_PACKAGES.length})
                      </span>
                      {pkg.name}
                    </span>

                    <span
                      className={`hidden text-right text-[11px] tabular-nums sm:block ${
                        isActive || isDone
                          ? 'text-[var(--theme-ink-muted)]'
                          : 'text-[var(--theme-ink-legend)]'
                      }`}
                    >
                      {pkg.version}
                    </span>

                    <span
                      className={`whitespace-pre text-[10.5px] tracking-tight sm:text-[11px] ${
                        isActive
                          ? 'text-[var(--theme-accent-butter)]'
                          : isDone
                            ? 'text-[var(--theme-accent-mint)]'
                            : 'text-[var(--theme-ink-legend)]'
                      }`}
                    >
                      {formatCandyBar(pct)}
                    </span>

                    <span
                      className={`text-right text-[10.5px] tabular-nums sm:text-[11px] ${
                        isDone
                          ? 'font-semibold text-[var(--theme-accent-mint)]'
                          : isActive
                            ? 'text-[var(--theme-accent-butter)]'
                            : 'text-[var(--theme-ink-legend)]'
                      }`}
                    >
                      {pct}%
                    </span>
                  </div>
                );
              })}
            </div>

            <div
              className={`mt-0.5 flex items-center justify-between gap-2 border-t border-dashed border-[var(--theme-border)] pt-2 font-semibold text-[var(--theme-accent-sky)] transition-opacity duration-200 ${
                showHook ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <span>
                <span className="text-[var(--theme-accent-mint)]">::</span> Running post-transaction hooks...
              </span>
              <span className="text-[var(--theme-accent-mint)]">done</span>
            </div>
          </div>
        </div>

        {/* Bottom Progress Bezel */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2.5 font-mono text-[11px] text-[var(--theme-ink-legend)]">
            <span className="font-semibold text-[var(--theme-ink-primary)] tabular-nums">
              Total ({completedCount}/{PACMAN_PACKAGES.length})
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
            <span className="shrink-0">cachyos · wayland</span>
          </div>
        </div>
      </div>
    </div>
  );
};

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FC,
  type MouseEvent,
} from 'react';
import {
  LuActivity,
  LuBriefcase,
  LuCommand,
  LuCpu,
  LuFolderKanban,
  LuHouse,
  LuKeyboard,
  LuMail,
  LuMenu,
  LuMoon,
  LuSun,
  LuX,
} from 'react-icons/lu';
import { useIntro } from '../context/useIntro';
import { useTheme } from '../context/useTheme';
import { profileData } from '../data/profile';
import { useLazyAsciiReveal } from '../utils/lazyAsciiReveal';
import { LogoMark } from './LogoMark';

const navLinks = [
  { id: 'hero', label: 'Overview', Icon: LuHouse },
  { id: 'activity', label: 'Activity', Icon: LuActivity },
  { id: 'projects', label: 'Projects', Icon: LuFolderKanban },
  { id: 'experience', label: 'Experience', Icon: LuBriefcase },
  { id: 'stack', label: 'Toolbox', Icon: LuCpu },
  { id: 'hobbies', label: 'Bench', Icon: LuKeyboard },
  { id: 'contact', label: 'Contact', Icon: LuMail },
] as const;

interface NavbarProps {
  onOpenPalette: () => void;
}

interface PillRect {
  y: number;
  height: number;
}

interface SpringState {
  y: number;
  vy: number;
  height: number;
  vh: number;
  targetY: number;
  targetHeight: number;
  initialized: boolean;
}

interface ScrollLockState {
  id: string;
  animating: boolean;
  targetY: number;
}

const SCROLL_KEYS = new Set([
  'ArrowUp',
  'ArrowDown',
  'PageUp',
  'PageDown',
  'Home',
  'End',
  ' ',
]);

const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max);

/**
 * Computes monotonic scrollY activation thresholds and anchor click landings
 * so every section receives an accessible scroll slice and never gets skipped
 * on tall viewports.
 */
function computeSectionThresholds(
  sectionTops: number[],
  maxScroll: number,
  headerHeight: number,
  innerHeight: number,
): { thresholds: number[]; clickTargets: number[] } {
  const count = sectionTops.length;
  if (count === 0 || maxScroll <= 0) {
    return {
      thresholds: sectionTops.map(() => 0),
      clickTargets: sectionTops.map(() => 0),
    };
  }

  const anchorOffset = headerHeight + 4;
  const readingOffset = Math.min(Math.max(anchorOffset + 68, innerHeight * 0.27), 260);
  const minSectionSpan = Math.min(135, maxScroll / (count * 1.25));

  const clickTargets = sectionTops.map((top, index) =>
    index === 0 ? 0 : clamp(top - anchorOffset, 0, maxScroll),
  );

  const thresholds = sectionTops.map((top, index) =>
    index === 0 ? 0 : clamp(top - readingOffset, 0, maxScroll),
  );

  let upperBound = maxScroll;
  for (let i = count - 1; i >= 1; i--) {
    const maxAllowed = Math.max(0, upperBound - minSectionSpan);
    thresholds[i] = Math.min(thresholds[i], maxAllowed);
    if (clickTargets[i - 1] < maxAllowed) {
      const safeAfterClick =
        clickTargets[i - 1] + Math.min(48, (maxAllowed - clickTargets[i - 1]) * 0.5);
      thresholds[i] = Math.max(thresholds[i], Math.min(maxAllowed, safeAfterClick));
    }
    upperBound = thresholds[i];
  }

  for (let i = 1; i < count; i++) {
    thresholds[i] = clamp(Math.max(thresholds[i], thresholds[i - 1] + 1), 0, maxScroll);
  }

  return { thresholds, clickTargets };
}

/**
 * Maps each section boundary onto normalized [0, 1] offsets along the vertical
 * LED track based on the rendered positions of the switch keys.
 */
function computeRailBoundaries(
  trackEl: HTMLElement | null,
  linkEls: Array<HTMLAnchorElement | null>,
  count: number,
): number[] {
  const fallback = Array.from({ length: count + 1 }, (_, idx) => idx / count);
  if (!trackEl || count === 0) return fallback;

  const trackRect = trackEl.getBoundingClientRect();
  if (trackRect.height <= 0) return fallback;

  const keyRects = linkEls.map((el) => el?.getBoundingClientRect() ?? null);
  if (keyRects.some((rect) => !rect || rect.height <= 0)) return fallback;

  const boundaries = [0];
  for (let i = 1; i < count; i++) {
    const prev = keyRects[i - 1]!;
    const curr = keyRects[i]!;
    const midpointY = (prev.bottom + curr.top) / 2;
    boundaries.push(clamp((midpointY - trackRect.top) / trackRect.height, 0, 1));
  }
  boundaries.push(1);
  return boundaries;
}

/**
 * Resolves the active section index and continuous piecewise LED progress
 * synchronized to the current scroll offset.
 */
function computeScrollSync(
  scrollY: number,
  maxScroll: number,
  thresholds: number[],
  boundaries: number[],
): { activeIndex: number; ledProgress: number } {
  const count = thresholds.length;
  if (count === 0 || maxScroll <= 0) {
    return { activeIndex: 0, ledProgress: 0 };
  }

  if (scrollY <= 2) {
    return { activeIndex: 0, ledProgress: 0 };
  }

  if (scrollY >= maxScroll - 2) {
    return { activeIndex: count - 1, ledProgress: 1 };
  }

  let activeIndex = 0;
  for (let i = 1; i < count; i++) {
    if (scrollY >= thresholds[i]) {
      activeIndex = i;
    } else {
      break;
    }
  }

  const startY = thresholds[activeIndex];
  const endY = activeIndex + 1 < count ? thresholds[activeIndex + 1] : maxScroll;
  const localT = endY > startY ? clamp((scrollY - startY) / (endY - startY), 0, 1) : 1;
  const slotStart = boundaries[activeIndex] ?? activeIndex / count;
  const slotEnd = boundaries[activeIndex + 1] ?? (activeIndex + 1) / count;

  return {
    activeIndex,
    ledProgress: clamp(slotStart + localT * (slotEnd - slotStart), 0, 1),
  };
}

const LOGO_BOOT_GLYPHS = ['░', '▒', '▓', '╬'] as const;

export const Navbar: FC<NavbarProps> = ({ onOpenPalette }) => {
  const [activeId, setActiveId] = useState<string>('hero');
  const [menuOpen, setMenuOpen] = useState(false);
  const [hoverRect, setHoverRect] = useState<PillRect | null>(null);
  const { isIntroActive } = useIntro();
  const [logoGlyphIndex, setLogoGlyphIndex] = useState<number | null>(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    return isIntroActive && !prefersReduced ? 0 : null;
  });
  const [logoSnapped, setLogoSnapped] = useState(false);
  const [isThemeActuating, setIsThemeActuating] = useState(false);
  const themeActuateTimerRef = useRef<number | null>(null);
  const { theme, toggleTheme } = useTheme();

  const { ref: brandHandleRef, reveal: revealHandle } = useLazyAsciiReveal<HTMLSpanElement>({
    preset: 'terminal',
    duration: 'fast',
    speed: 1.15,
    origin: 'top-left',
    lazy: false,
  });

  const headerRef = useRef<HTMLElement | null>(null);
  const railRef = useRef<HTMLElement | null>(null);
  const stabilizerRef = useRef<HTMLDivElement | null>(null);
  const ledTrackRef = useRef<HTMLDivElement | null>(null);
  const ledFillRef = useRef<HTMLDivElement | null>(null);
  const linkRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const activeIdRef = useRef<string>(activeId);
  activeIdRef.current = activeId;
  const reducedMotionRef = useRef(false);
  const hoveredLinkRectRef = useRef<DOMRect | null>(null);
  const rafRef = useRef<number | null>(null);
  const scrollLockRef = useRef<ScrollLockState | null>(null);
  const scrollLockTimerRef = useRef<number | null>(null);
  const scrollEndCleanupRef = useRef<(() => void) | null>(null);
  const syncTriggerRef = useRef<(() => void) | null>(null);
  const springRef = useRef<SpringState>({
    y: 0,
    vy: 0,
    height: 0,
    vh: 0,
    targetY: 0,
    targetHeight: 0,
    initialized: false,
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => {
      reducedMotionRef.current = media.matches;
    };
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);

  const isLight = theme === 'light';
  const hasActiveNav = navLinks.some((link) => link.id === activeId);

  const measureLink = useCallback((id: string): PillRect | null => {
    const rail = railRef.current;
    const el = linkRefs.current[id];
    if (!rail || !el) return null;
    const height = el.offsetHeight || el.getBoundingClientRect().height;
    if (height === 0) return null;
    const y =
      el.offsetParent === rail
        ? el.offsetTop - rail.clientTop
        : el.getBoundingClientRect().top - rail.getBoundingClientRect().top - rail.clientTop;
    return { y, height };
  }, []);

  const applyStabilizerTransform = useCallback(
    (y: number, height: number, velocityY: number) => {
      const node = stabilizerRef.current;
      if (!node) return;
      const stretch = Math.min(Math.abs(velocityY) * 0.00014, 0.06);
      node.style.height = `${height}px`;
      node.style.transform = `translate3d(0, ${y}px, 0) scaleY(${1 + stretch})`;
    },
    [],
  );

  const animateStabilizerTo = useCallback(
    (target: PillRect, immediate = false) => {
      const state = springRef.current;
      const reduceMotion = reducedMotionRef.current;

      state.targetY = target.y;
      state.targetHeight = target.height;

      if (!state.initialized || immediate || reduceMotion) {
        if (rafRef.current !== null) {
          window.cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
        state.y = target.y;
        state.height = target.height;
        state.vy = 0;
        state.vh = 0;
        state.initialized = true;
        applyStabilizerTransform(state.y, state.height, 0);
        return;
      }

      if (rafRef.current !== null) return;

      let lastTime = performance.now();
      const stiffness = 480;
      const damping = 40;

      const tick = (now: number) => {
        const dt = Math.min((now - lastTime) / 1000, 0.032);
        lastTime = now;

        const dy = state.targetY - state.y;
        const dh = state.targetHeight - state.height;

        const ay = stiffness * dy - damping * state.vy;
        const ah = stiffness * dh - damping * state.vh;

        state.vy += ay * dt;
        state.vh += ah * dt;
        state.y += state.vy * dt;
        state.height += state.vh * dt;

        const settled =
          Math.abs(dy) < 0.2 &&
          Math.abs(dh) < 0.2 &&
          Math.abs(state.vy) < 0.5 &&
          Math.abs(state.vh) < 0.5;

        if (settled) {
          state.y = state.targetY;
          state.height = state.targetHeight;
          state.vy = 0;
          state.vh = 0;
          applyStabilizerTransform(state.y, state.height, 0);
          rafRef.current = null;
          return;
        }

        applyStabilizerTransform(state.y, state.height, state.vy);
        rafRef.current = window.requestAnimationFrame(tick);
      };

      rafRef.current = window.requestAnimationFrame(tick);
    },
    [applyStabilizerTransform],
  );

  const measureLayoutMetrics = useCallback(() => {
    const docEl = document.documentElement;
    const maxScroll = Math.max(docEl.scrollHeight - window.innerHeight, 0);
    const headerHeight = headerRef.current?.getBoundingClientRect().bottom ?? 64;
    const sectionTops: number[] = [];

    for (const { id } of navLinks) {
      const el = document.getElementById(id);
      if (el) {
        sectionTops.push(el.getBoundingClientRect().top + window.scrollY);
      } else {
        const prev = sectionTops[sectionTops.length - 1] ?? 0;
        sectionTops.push(prev);
      }
    }

    const { thresholds, clickTargets } = computeSectionThresholds(
      sectionTops,
      maxScroll,
      headerHeight,
      window.innerHeight,
    );
    const boundaries = computeRailBoundaries(
      ledTrackRef.current,
      navLinks.map(({ id }) => linkRefs.current[id] ?? null),
      navLinks.length,
    );

    return { maxScroll, thresholds, clickTargets, boundaries };
  }, []);

  const clearScrollLockTimers = useCallback(() => {
    if (scrollLockTimerRef.current !== null) {
      window.clearTimeout(scrollLockTimerRef.current);
      scrollLockTimerRef.current = null;
    }
    if (scrollEndCleanupRef.current) {
      scrollEndCleanupRef.current();
      scrollEndCleanupRef.current = null;
    }
  }, []);

  const lockActiveTo = useCallback(
    (id: string) => {
      clearScrollLockTimers();

      const index = navLinks.findIndex((link) => link.id === id);
      const { maxScroll, thresholds, clickTargets, boundaries } = measureLayoutMetrics();
      const targetY = index >= 0 ? (clickTargets[index] ?? 0) : window.scrollY;
      const alreadyAtTarget = Math.abs(targetY - window.scrollY) <= 2;

      setActiveId(id);

      if (alreadyAtTarget) {
        const { activeIndex } = computeScrollSync(
          window.scrollY,
          maxScroll,
          thresholds,
          boundaries,
        );
        scrollLockRef.current =
          navLinks[activeIndex]?.id === id ? null : { id, animating: false, targetY };
        return;
      }

      scrollLockRef.current = { id, animating: true, targetY };

      const finishScrollLock = () => {
        clearScrollLockTimers();
        const lock = scrollLockRef.current;
        if (!lock || lock.id !== id) return;

        const latest = measureLayoutMetrics();
        const { activeIndex } = computeScrollSync(
          window.scrollY,
          latest.maxScroll,
          latest.thresholds,
          latest.boundaries,
        );
        const computedId = navLinks[activeIndex]?.id;
        const wasInterrupted = Math.abs(window.scrollY - lock.targetY) > 40;

        if (wasInterrupted || computedId === id) {
          scrollLockRef.current = null;
          syncTriggerRef.current?.();
        } else {
          // Keep clicked bottom-clamped section (e.g. Bench on tall viewports) until next manual scroll
          scrollLockRef.current = { id, animating: false, targetY: window.scrollY };
        }
      };

      const onScrollEnd = () => finishScrollLock();
      window.addEventListener('scrollend', onScrollEnd, { once: true });
      scrollEndCleanupRef.current = () => {
        window.removeEventListener('scrollend', onScrollEnd);
      };

      const timeoutMs = reducedMotionRef.current ? 80 : 950;
      scrollLockTimerRef.current = window.setTimeout(finishScrollLock, timeoutMs);
    },
    [clearScrollLockTimers, measureLayoutMetrics],
  );

  useEffect(() => {
    if (!hasActiveNav) return;
    const rect = measureLink(activeId);
    if (rect) {
      animateStabilizerTo(rect);
    }
  }, [activeId, hasActiveNav, measureLink, animateStabilizerTo]);

  useEffect(() => {
    const rail = railRef.current;
    if (!rail || typeof ResizeObserver === 'undefined') return;

    const observer = new ResizeObserver(() => {
      const currentActive = activeIdRef.current;
      if (!navLinks.some((link) => link.id === currentActive)) return;
      const rect = measureLink(currentActive);
      if (rect) {
        animateStabilizerTo(rect, true);
      }
      syncTriggerRef.current?.();
    });

    observer.observe(rail);
    return () => observer.disconnect();
  }, [measureLink, animateStabilizerTo]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
      clearScrollLockTimers();
      if (themeActuateTimerRef.current !== null) {
        window.clearTimeout(themeActuateTimerRef.current);
      }
    };
  }, [clearScrollLockTimers]);

  // Synchronized scroll-spy & piecewise LED progress filament
  useEffect(() => {
    let frameId: number | null = null;

    const syncFromScroll = () => {
      frameId = null;

      const { maxScroll, thresholds, boundaries } = measureLayoutMetrics();
      const { activeIndex, ledProgress } = computeScrollSync(
        window.scrollY,
        maxScroll,
        thresholds,
        boundaries,
      );

      if (ledFillRef.current) {
        ledFillRef.current.style.setProperty('--scroll-progress', ledProgress.toFixed(4));
      }

      const lock = scrollLockRef.current;
      if (lock !== null) {
        if (!lock.animating && Math.abs(window.scrollY - lock.targetY) > 2) {
          scrollLockRef.current = null;
        } else {
          return;
        }
      }

      const nextId = navLinks[activeIndex]?.id ?? 'hero';
      setActiveId((prev) => (prev === nextId ? prev : nextId));
    };

    const scheduleSync = () => {
      if (frameId === null) {
        frameId = window.requestAnimationFrame(syncFromScroll);
      }
    };

    syncTriggerRef.current = scheduleSync;

    const releaseLockOnManualInput = () => {
      if (scrollLockRef.current !== null) {
        scrollLockRef.current = null;
        clearScrollLockTimers();
        scheduleSync();
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (!SCROLL_KEYS.has(event.key)) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      releaseLockOnManualInput();
    };

    syncFromScroll();
    window.addEventListener('scroll', scheduleSync, { passive: true });
    window.addEventListener('resize', scheduleSync, { passive: true });
    window.addEventListener('wheel', releaseLockOnManualInput, { passive: true });
    window.addEventListener('touchstart', releaseLockOnManualInput, { passive: true });
    window.addEventListener('keydown', onKeyDown, { passive: true });

    let docObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      docObserver = new ResizeObserver(scheduleSync);
      docObserver.observe(document.documentElement);
      if (document.body) {
        docObserver.observe(document.body);
      }
    }

    return () => {
      syncTriggerRef.current = null;
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      window.removeEventListener('scroll', scheduleSync);
      window.removeEventListener('resize', scheduleSync);
      window.removeEventListener('wheel', releaseLockOnManualInput);
      window.removeEventListener('touchstart', releaseLockOnManualInput);
      window.removeEventListener('keydown', onKeyDown);
      docObserver?.disconnect();
    };
  }, [clearScrollLockTimers, measureLayoutMetrics]);

  useEffect(() => {
    if (!isIntroActive) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setLogoGlyphIndex(null);
      return;
    }

    const timers: number[] = [];
    const stepMs = 65;

    for (let idx = 1; idx < LOGO_BOOT_GLYPHS.length; idx++) {
      timers.push(
        window.setTimeout(() => {
          setLogoGlyphIndex(idx);
        }, idx * stepMs),
      );
    }

    timers.push(
      window.setTimeout(() => {
        setLogoGlyphIndex(null);
        setLogoSnapped(true);
      }, LOGO_BOOT_GLYPHS.length * stepMs),
    );

    timers.push(
      window.setTimeout(() => {
        void revealHandle();
      }, 80),
    );

    return () => {
      for (const id of timers) {
        window.clearTimeout(id);
      }
    };
  }, [isIntroActive, revealHandle]);

  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth >= 768) setMenuOpen(false);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const handleToggleTheme = (event: MouseEvent<HTMLButtonElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const hasPointerCoords = event.clientX !== 0 || event.clientY !== 0;

    if (!reducedMotionRef.current) {
      if (themeActuateTimerRef.current !== null) {
        window.clearTimeout(themeActuateTimerRef.current);
      }
      setIsThemeActuating(true);
      themeActuateTimerRef.current = window.setTimeout(() => {
        setIsThemeActuating(false);
        themeActuateTimerRef.current = null;
      }, 105);
    }

    toggleTheme({
      x: hasPointerCoords ? event.clientX : rect.left + rect.width / 2,
      y: hasPointerCoords ? event.clientY : rect.top + rect.height / 2,
    });
  };

  const handleLinkMouseMove = (event: MouseEvent<HTMLAnchorElement>) => {
    if (reducedMotionRef.current) return;
    const el = event.currentTarget;
    const rect = hoveredLinkRectRef.current ?? el.getBoundingClientRect();
    const relX = (event.clientX - rect.left) / rect.width - 0.5;
    const relY = (event.clientY - rect.top) / rect.height - 0.5;
    el.style.setProperty('--mag-x', `${(relX * 2.5).toFixed(2)}px`);
    el.style.setProperty('--mag-y', `${(relY * 2.5).toFixed(2)}px`);
  };

  const handleLinkMouseLeave = (event: MouseEvent<HTMLAnchorElement>) => {
    hoveredLinkRectRef.current = null;
    event.currentTarget.style.setProperty('--mag-x', '0px');
    event.currentTarget.style.setProperty('--mag-y', '0px');
  };

  return (
    <>
      <header ref={headerRef} data-topbar className="init-header sticky top-0 z-40 border-b border-[var(--theme-border)] bg-[var(--theme-header-bg)] backdrop-blur-md">
        <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-2 px-4 py-2 sm:gap-3 sm:px-6">
          <a
            href="#hero"
            onClick={() => lockActiveTo('hero')}
            className="keycap flex min-h-[44px] min-w-[44px] shrink-0 items-center gap-2 px-3 py-2 text-xs tracking-wide text-[var(--theme-ink-primary)] no-underline sm:min-h-[38px] sm:py-1.5"
          >
            {logoGlyphIndex !== null ? (
              <span
                aria-hidden="true"
                className="inline-flex h-4 w-4 shrink-0 items-center justify-center font-mono text-[13px] leading-none text-[var(--theme-accent-mint)]"
              >
                {LOGO_BOOT_GLYPHS[logoGlyphIndex]}
              </span>
            ) : (
              <LogoMark
                title=""
                className={`h-4 w-4 shrink-0 text-[var(--theme-ink-primary)]${
                  logoSnapped ? ' init-logo-snap' : ''
                }`}
              />
            )}
            <span
              ref={brandHandleRef}
              className="inline-block font-semibold text-[var(--theme-accent-pink)]"
            >
              {profileData.handle}
            </span>
          </a>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={handleToggleTheme}
              data-pressed={isThemeActuating ? 'true' : undefined}
              data-actuating={isThemeActuating ? 'true' : undefined}
              aria-label={isLight ? 'Switch theme to Dark' : 'Switch theme to Light'}
              title={
                isLight
                  ? 'Theme: Light — Click for Dark'
                  : 'Theme: Dark — Click for Light'
              }
              className="keycap min-h-[44px] min-w-[44px] px-3 py-2 text-xs text-[var(--theme-ink-primary)] sm:min-h-[38px] sm:px-2.5 sm:py-1.5"
            >
              {isLight ? (
                <LuSun
                  className="theme-switch-icon h-3.5 w-3.5 text-[var(--theme-accent-butter)]"
                  aria-hidden="true"
                />
              ) : (
                <LuMoon
                  className="theme-switch-icon h-3.5 w-3.5 text-[var(--theme-accent-pink)]"
                  aria-hidden="true"
                />
              )}
              <span>{isLight ? 'Light' : 'Dark'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenPalette}
              aria-label="Open terminal command palette (Ctrl+K or Cmd+K)"
              title="Command Palette (⌘K / Ctrl+K)"
              className="keycap min-h-[44px] min-w-[44px] px-3 py-2 text-xs text-[var(--theme-accent-mint)] sm:min-h-[38px] sm:px-2.5 sm:py-1.5"
            >
              <LuCommand className="h-3.5 w-3.5" aria-hidden="true" />
              <span>K</span>
            </button>

            <button
              type="button"
              className="keycap min-h-[44px] min-w-[44px] p-2.5 text-[var(--theme-ink-primary)] md:hidden"
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((prev) => !prev)}
            >
              {menuOpen ? (
                <LuX className="h-4 w-4" aria-hidden="true" />
              ) : (
                <LuMenu className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {menuOpen ? (
          <nav
            className="border-t border-[var(--theme-border)] bg-[var(--theme-housing)] px-4 py-3 md:hidden"
            aria-label="Mobile navigation"
          >
            <div className="grid grid-cols-2 gap-2">
              {navLinks.map(({ id, label, Icon }) => {
                const isActive = activeId === id;
                return (
                  <a
                    key={id}
                    href={`#${id}`}
                    aria-current={isActive ? 'location' : undefined}
                    onClick={() => {
                      lockActiveTo(id);
                      setMenuOpen(false);
                    }}
                    className={`keycap min-h-[44px] px-3 py-2.5 text-xs no-underline ${
                      isActive
                        ? 'border-[var(--theme-ink-legend)] bg-[var(--theme-keycap-active)] text-[var(--theme-accent-butter)]'
                        : 'text-[var(--theme-ink-primary)]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{label}</span>
                  </a>
                );
              })}
            </div>
          </nav>
        ) : null}
      </header>

      {/* Fixed Right-Edge Vertical Icon Switch Rail */}
      <nav
        ref={railRef}
        className="switch-rail init-rail fixed right-3 top-1/2 z-40 hidden -translate-y-1/2 md:inline-flex xl:right-5"
        aria-label="Primary navigation"
        onMouseLeave={() => setHoverRect(null)}
      >
        {/* Hover preview plate */}
        <div
          aria-hidden="true"
          className="switch-hover-pill"
          style={{
            opacity: hoverRect ? 1 : 0,
            height: hoverRect ? `${hoverRect.height}px` : '0px',
            transform: hoverRect
              ? `translate3d(0, ${hoverRect.y}px, 0)`
              : 'translate3d(0, 0, 0)',
          }}
        />

        {/* Spring-physics active stabilizer */}
        <div
          ref={stabilizerRef}
          aria-hidden="true"
          className="switch-stabilizer"
          style={{
            opacity: hasActiveNav ? 1 : 0,
          }}
        />

        {navLinks.map(({ id, label, Icon }) => {
          const isActive = activeId === id;
          return (
            <a
              key={id}
              ref={(node) => {
                linkRefs.current[id] = node;
              }}
              href={`#${id}`}
              aria-label={label}
              aria-current={isActive ? 'location' : undefined}
              onClick={() => lockActiveTo(id)}
              onMouseEnter={(e) => {
                hoveredLinkRectRef.current = e.currentTarget.getBoundingClientRect();
                const rect = measureLink(id);
                if (rect) setHoverRect(rect);
              }}
              onMouseMove={handleLinkMouseMove}
              onMouseLeave={handleLinkMouseLeave}
              className={`switch-key ${
                isActive
                  ? 'text-[var(--theme-accent-butter)]'
                  : 'text-[var(--theme-ink-muted)] hover:text-[var(--theme-ink-primary)]'
              }`}
            >
              <Icon className="h-[17px] w-[17px] shrink-0" aria-hidden="true" />
              <span className="switch-tooltip" aria-hidden="true">
                {label}
              </span>
            </a>
          );
        })}

        {/* Vertical scroll-driven LED progress filament */}
        <div ref={ledTrackRef} className="switch-rail-led-track" aria-hidden="true">
          <div ref={ledFillRef} className="switch-rail-led-fill" />
        </div>
      </nav>
    </>
  );
};

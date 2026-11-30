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

  const railRef = useRef<HTMLElement | null>(null);
  const stabilizerRef = useRef<HTMLDivElement | null>(null);
  const ledFillRef = useRef<HTMLDivElement | null>(null);
  const linkRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const activeIdRef = useRef<string>(activeId);
  activeIdRef.current = activeId;
  const reducedMotionRef = useRef(false);
  const hoveredLinkRectRef = useRef<DOMRect | null>(null);
  const rafRef = useRef<number | null>(null);
  const scrollLockRef = useRef<string | null>(null);
  const scrollLockTimerRef = useRef<number | null>(null);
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
    const railRect = rail.getBoundingClientRect();
    const elRect = el.getBoundingClientRect();
    if (elRect.height === 0) return null;
    return {
      y: elRect.top - railRect.top - rail.clientTop,
      height: elRect.height,
    };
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
      const stiffness = 380;
      const damping = 36;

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

  const lockActiveTo = useCallback((id: string) => {
    scrollLockRef.current = id;
    setActiveId(id);

    if (scrollLockTimerRef.current !== null) {
      window.clearTimeout(scrollLockTimerRef.current);
    }

    const releaseLock = () => {
      scrollLockRef.current = null;
      if (scrollLockTimerRef.current !== null) {
        window.clearTimeout(scrollLockTimerRef.current);
        scrollLockTimerRef.current = null;
      }
      window.removeEventListener('scrollend', releaseLock);
    };

    window.addEventListener('scrollend', releaseLock, { once: true });
    scrollLockTimerRef.current = window.setTimeout(releaseLock, 850);
  }, []);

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
    });

    observer.observe(rail);
    return () => observer.disconnect();
  }, [measureLink, animateStabilizerTo]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
      if (scrollLockTimerRef.current !== null) {
        window.clearTimeout(scrollLockTimerRef.current);
      }
      if (themeActuateTimerRef.current !== null) {
        window.clearTimeout(themeActuateTimerRef.current);
      }
    };
  }, []);

  // Deterministic scroll-spy that respects click-lock and reliably reaches Contact at page bottom
  useEffect(() => {
    const sectionIds = navLinks.map((l) => l.id);
    const sectionEls = new Map<string, HTMLElement>();
    const getSectionEl = (id: string): HTMLElement | null => {
      let el = sectionEls.get(id) ?? null;
      if (!el || !el.isConnected) {
        el = document.getElementById(id);
        if (el) sectionEls.set(id, el);
      }
      return el;
    };

    const supportsScrollTimeline =
      typeof CSS !== 'undefined' &&
      typeof CSS.supports === 'function' &&
      CSS.supports('animation-timeline: scroll()');

    let frameId: number | null = null;

    const syncFromScroll = () => {
      frameId = null;

      const docEl = document.documentElement;
      const maxScroll = Math.max(docEl.scrollHeight - window.innerHeight, 0);

      if (!supportsScrollTimeline && ledFillRef.current) {
        const progress =
          maxScroll > 0 ? Math.min(Math.max(window.scrollY / maxScroll, 0), 1) : 0;
        ledFillRef.current.style.setProperty('--scroll-progress', progress.toFixed(4));
      }

      if (scrollLockRef.current !== null) {
        return;
      }

      if (window.scrollY <= 40) {
        setActiveId('hero');
        return;
      }

      if (maxScroll > 0 && window.scrollY >= maxScroll - 24) {
        setActiveId(navLinks[navLinks.length - 1].id);
        return;
      }

      const activationLine = Math.max(120, window.innerHeight * 0.32);
      let current = 'hero';

      for (const id of sectionIds) {
        const el = getSectionEl(id);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= activationLine) {
          current = id;
        }
      }

      setActiveId(current);
    };

    const onScroll = () => {
      if (frameId === null) {
        frameId = window.requestAnimationFrame(syncFromScroll);
      }
    };

    // Release click-lock early if user manually interrupts scroll with wheel/touch
    const releaseLockOnManualInput = () => {
      if (scrollLockRef.current !== null) {
        scrollLockRef.current = null;
        if (scrollLockTimerRef.current !== null) {
          window.clearTimeout(scrollLockTimerRef.current);
          scrollLockTimerRef.current = null;
        }
      }
    };

    syncFromScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    window.addEventListener('wheel', releaseLockOnManualInput, { passive: true });
    window.addEventListener('touchstart', releaseLockOnManualInput, { passive: true });

    return () => {
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      window.removeEventListener('wheel', releaseLockOnManualInput);
      window.removeEventListener('touchstart', releaseLockOnManualInput);
    };
  }, []);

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
      <header data-topbar className="init-header sticky top-0 z-40 border-b border-[var(--theme-border)] bg-[var(--theme-header-bg)] backdrop-blur-md">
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
        <div className="switch-rail-led-track" aria-hidden="true">
          <div ref={ledFillRef} className="switch-rail-led-fill" />
        </div>
      </nav>
    </>
  );
};

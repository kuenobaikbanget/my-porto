import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FC,
  type ReactNode,
} from 'react';
import { flushSync } from 'react-dom';
import {
  THEME_STORAGE_KEY,
  ThemeContext,
  type ThemeId,
  type WipeOrigin,
} from './themeContextDef';

const ACTUATION_DELAY_MS = 110;
const WIPE_DURATION_TO_LIGHT_MS = 620;
const WIPE_DURATION_TO_DARK_MS = 600;
const WIPE_EASING_TO_LIGHT = 'cubic-bezier(0.4, 0, 0.2, 1)';
const WIPE_EASING_TO_DARK = 'cubic-bezier(0.22, 1, 0.36, 1)';

interface ViewTransitionLike {
  ready: Promise<void>;
  finished: Promise<void>;
  skipTransition?: () => void;
}

function normalizeStoredTheme(value: unknown): ThemeId | null {
  if (value === 'dark' || value === 'light') return value;
  if (typeof value === 'string' && value.startsWith('analog')) return 'light';
  if (typeof value === 'string' && value.startsWith('digital')) return 'dark';
  return null;
}

function getInitialTheme(): ThemeId {
  if (typeof document !== 'undefined') {
    const fromAttr = normalizeStoredTheme(document.documentElement.dataset.theme);
    if (fromAttr) return fromAttr;
  }
  if (typeof window !== 'undefined') {
    try {
      const stored = normalizeStoredTheme(window.localStorage.getItem(THEME_STORAGE_KEY));
      if (stored) return stored;
    } catch {
      // Ignore storage access errors
    }
  }
  return 'dark';
}

function applyThemeToDocument(theme: ThemeId): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (root.dataset.theme !== theme) {
    root.dataset.theme = theme;
  }
  if (root.style.colorScheme !== theme) {
    root.style.colorScheme = theme;
  }

  const nextMetaColor = theme === 'light' ? '#f3efe7' : '#170e1f';
  const metaThemeColor = document.querySelector('meta[name="theme-color"]');
  if (metaThemeColor && metaThemeColor.getAttribute('content') !== nextMetaColor) {
    metaThemeColor.setAttribute('content', nextMetaColor);
  }
}

export const ThemeProvider: FC<{ children: ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<ThemeId>(getInitialTheme);
  const pendingTimerRef = useRef<number | null>(null);
  const activeTransitionRef = useRef<ViewTransitionLike | null>(null);
  const activeAnimationRef = useRef<Animation | null>(null);

  useEffect(() => {
    applyThemeToDocument(theme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage write errors
    }
  }, [theme]);

  useEffect(() => {
    return () => {
      if (pendingTimerRef.current !== null) {
        window.clearTimeout(pendingTimerRef.current);
      }
      activeAnimationRef.current?.cancel();
      activeAnimationRef.current = null;
      activeTransitionRef.current?.skipTransition?.();
      if (typeof document !== 'undefined') {
        delete document.documentElement.dataset.themeTransition;
        document.documentElement.style.removeProperty('--theme-wipe-x');
        document.documentElement.style.removeProperty('--theme-wipe-y');
      }
    };
  }, []);

  const setTheme = useCallback(
    (nextTheme: ThemeId, origin?: WipeOrigin) => {
      if (nextTheme === theme) return;

      if (pendingTimerRef.current !== null) {
        window.clearTimeout(pendingTimerRef.current);
        pendingTimerRef.current = null;
      }

      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      const supportsViewTransition =
        typeof document !== 'undefined' &&
        typeof (document as Document & { startViewTransition?: unknown }).startViewTransition ===
          'function';

      if (!supportsViewTransition || prefersReducedMotion) {
        activeTransitionRef.current?.skipTransition?.();
        activeTransitionRef.current = null;
        delete document.documentElement.dataset.themeTransition;
        applyThemeToDocument(nextTheme);
        setThemeState(nextTheme);
        return;
      }

      const x = origin?.x ?? window.innerWidth / 2;
      const y = origin?.y ?? window.innerHeight / 2;

      const runViewTransition = () => {
        pendingTimerRef.current = null;

        // Cleanly skip any overlapping transition & cancel residual WAAPI animations
        activeAnimationRef.current?.cancel();
        activeAnimationRef.current = null;
        if (activeTransitionRef.current) {
          activeTransitionRef.current.skipTransition?.();
          activeTransitionRef.current = null;
        }

        const maxRadius = Math.hypot(
          Math.max(x, window.innerWidth - x),
          Math.max(y, window.innerHeight - y),
        );

        const isToLight = nextTheme === 'light';
        const root = document.documentElement;
        root.style.setProperty('--theme-wipe-x', `${x}px`);
        root.style.setProperty('--theme-wipe-y', `${y}px`);
        root.dataset.themeTransition = isToLight ? 'to-light' : 'to-dark';

        const docWithTransition = document as Document & {
          startViewTransition: (update: () => void) => ViewTransitionLike;
        };

        const transition = docWithTransition.startViewTransition(() => {
          flushSync(() => {
            setThemeState(nextTheme);
          });
          applyThemeToDocument(nextTheme);
        });

        activeTransitionRef.current = transition;

        transition.ready
          .then(() => {
            const clipPath = isToLight
              ? [`circle(0px at ${x}px ${y}px)`, `circle(${maxRadius}px at ${x}px ${y}px)`]
              : [`circle(${maxRadius}px at ${x}px ${y}px)`, `circle(0px at ${x}px ${y}px)`];

            const anim = document.documentElement.animate(
              { clipPath },
              {
                duration: isToLight ? WIPE_DURATION_TO_LIGHT_MS : WIPE_DURATION_TO_DARK_MS,
                easing: isToLight ? WIPE_EASING_TO_LIGHT : WIPE_EASING_TO_DARK,
                fill: 'both',
                pseudoElement: isToLight
                  ? '::view-transition-new(root)'
                  : '::view-transition-old(root)',
              },
            );
            activeAnimationRef.current = anim;
          })
          .catch(() => {
            // Graceful no-op if transition is aborted
          });

        transition.finished
          .catch(() => {
            // Ignore aborted transition rejections
          })
          .finally(() => {
            if (activeTransitionRef.current === transition) {
              activeAnimationRef.current?.cancel();
              activeAnimationRef.current = null;
              activeTransitionRef.current = null;
              delete root.dataset.themeTransition;
              root.style.removeProperty('--theme-wipe-x');
              root.style.removeProperty('--theme-wipe-y');
            }
          });
      };

      pendingTimerRef.current = window.setTimeout(runViewTransition, ACTUATION_DELAY_MS);
    },
    [theme],
  );

  const toggleTheme = useCallback(
    (origin?: WipeOrigin) => {
      setTheme(theme === 'dark' ? 'light' : 'dark', origin);
    },
    [setTheme, theme],
  );

  const contextValue = useMemo(
    () => ({ theme, setTheme, toggleTheme }),
    [theme, setTheme, toggleTheme],
  );

  return (
    <ThemeContext.Provider value={contextValue}>
      {children}
    </ThemeContext.Provider>
  );
};

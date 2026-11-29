import { useCallback, useEffect, useMemo, useState, type FC, type ReactNode } from 'react';
import { prefetchAsciiReveal } from '../utils/lazyAsciiReveal';
import { IntroContext, type IntroPhase } from './introContextDef';

const REVEAL_DURATION_MS = 1350;

function getInitialIntroPhase(): IntroPhase {
  if (typeof document === 'undefined') return 'done';
  const state = document.documentElement.dataset.intro;
  if (state === 'boot') return 'boot';
  return 'done';
}

export const IntroProvider: FC<{ children: ReactNode }> = ({ children }) => {
  const [introPhase, setIntroPhase] = useState<IntroPhase>(getInitialIntroPhase);

  const finishBoot = useCallback(() => {
    if (typeof document !== 'undefined') {
      delete document.documentElement.dataset.boot;
      document.documentElement.dataset.intro = 'reveal';
    }
    setIntroPhase((prev) => (prev === 'boot' ? 'reveal' : prev));
  }, []);

  useEffect(() => {
    if (introPhase === 'boot') {
      prefetchAsciiReveal();
      return;
    }

    if (introPhase !== 'reveal') return;

    const timer = window.setTimeout(() => {
      document.documentElement.dataset.intro = 'done';
      setIntroPhase('done');
    }, REVEAL_DURATION_MS);

    return () => {
      window.clearTimeout(timer);
    };
  }, [introPhase]);

  const contextValue = useMemo(
    () => ({
      introPhase,
      isBooting: introPhase === 'boot',
      isIntroActive: false,
      finishBoot,
    }),
    [introPhase, finishBoot],
  );

  return <IntroContext.Provider value={contextValue}>{children}</IntroContext.Provider>;
};

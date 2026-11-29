import { createContext } from 'react';

export type IntroPhase = 'boot' | 'reveal' | 'done';

export interface IntroContextValue {
  introPhase: IntroPhase;
  isBooting: boolean;
  isIntroActive: boolean;
  finishBoot: () => void;
}

export const IntroContext = createContext<IntroContextValue | null>(null);

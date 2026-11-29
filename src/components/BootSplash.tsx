import { useEffect, useState, type FC } from 'react';
import { useIntro } from '../context/useIntro';
import { LogoMark } from './LogoMark';

const BOOT_COMPLETE_MS = 2050;
const BOOT_FADE_OUT_MS = 520;

export const BootSplash: FC = () => {
  const { isBooting, finishBoot } = useIntro();
  const [isMounted, setIsMounted] = useState(isBooting);
  const [isExiting, setIsExiting] = useState(false);

  useEffect(() => {
    if (!isMounted) return;

    let unmountTimer: number | undefined;

    const exitTimer = window.setTimeout(() => {
      finishBoot();
      setIsExiting(true);

      unmountTimer = window.setTimeout(() => {
        setIsMounted(false);
      }, BOOT_FADE_OUT_MS);
    }, BOOT_COMPLETE_MS);

    return () => {
      window.clearTimeout(exitTimer);
      if (unmountTimer !== undefined) {
        window.clearTimeout(unmountTimer);
      }
    };
  }, [isMounted, finishBoot]);

  if (!isMounted) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading"
      className={`boot-splash fixed inset-0 z-[100] flex flex-col items-center justify-center select-none ${
        isExiting ? 'boot-splash-exit pointer-events-none' : ''
      }`}
    >
      <span className="sr-only">Loading...</span>

      <div className="boot-logo relative z-10 flex items-center justify-center text-[#f5f5f7]">
        <LogoMark className="h-16 w-16 sm:h-20 sm:w-20" title="" />
      </div>

      <div
        aria-hidden="true"
        className="boot-track relative z-10 mt-10 h-[5px] w-44 overflow-hidden rounded-full bg-white/20 sm:mt-11 sm:w-52"
      >
        <div className="boot-fill h-full w-full rounded-full bg-[#f5f5f7]" />
      </div>
    </div>
  );
};

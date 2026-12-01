import {
  useCallback,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type FC,
  type KeyboardEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { LuExpand, LuLayers, LuX } from 'react-icons/lu';
import { hobbiesData, type HobbyCategory, type HobbyImage } from '../data/hobbies';
import { useDialogA11y } from '../hooks/useDialogA11y';
import { useHyprPresence } from '../hooks/useHyprPresence';
import { useRevealOnScroll } from '../hooks/useRevealOnScroll';
import { KeyboardSoundTestBar } from './KeyboardSoundTestBar';
import { SectionHeader } from './SectionHeader';

const GALLERY_RESIZE_DURATION_MS = 300;
const GALLERY_RESIZE_EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';

const HobbyNoveltyIcon: Record<HobbyCategory['key'], FC<{ className?: string }>> = {
  keyboards: ({ className }) => (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      {/* 65% mechanical keyboard housing */}
      <rect x="1.5" y="5.5" width="21" height="13" rx="2" stroke="currentColor" strokeWidth="1.6" />
      {/* Row 1: Esc, alphas, Backspace, nav col */}
      <rect x="3.5" y="7.4" width="1.8" height="1.6" rx="0.4" fill="currentColor" />
      <rect x="6" y="7.4" width="1.8" height="1.6" rx="0.4" fill="currentColor" />
      <rect x="8.5" y="7.4" width="1.8" height="1.6" rx="0.4" fill="currentColor" />
      <rect x="11" y="7.4" width="1.8" height="1.6" rx="0.4" fill="currentColor" />
      <rect x="13.5" y="7.4" width="4.3" height="1.6" rx="0.4" fill="currentColor" />
      <rect x="18.9" y="7.4" width="1.6" height="1.6" rx="0.4" fill="currentColor" opacity="0.7" />
      {/* Row 2: Tab, alphas, Enter, nav col */}
      <rect x="3.5" y="10" width="2.6" height="1.6" rx="0.4" fill="currentColor" />
      <rect x="6.8" y="10" width="1.8" height="1.6" rx="0.4" fill="currentColor" />
      <rect x="9.3" y="10" width="1.8" height="1.6" rx="0.4" fill="currentColor" />
      <rect x="11.8" y="10" width="1.8" height="1.6" rx="0.4" fill="currentColor" />
      <rect x="14.3" y="10" width="3.5" height="1.6" rx="0.4" fill="currentColor" />
      <rect x="18.9" y="10" width="1.6" height="1.6" rx="0.4" fill="currentColor" opacity="0.7" />
      {/* Row 3: LShift, alphas, RShift, Up arrow, nav col */}
      <rect x="3.5" y="12.6" width="3.4" height="1.6" rx="0.4" fill="currentColor" />
      <rect x="7.6" y="12.6" width="1.8" height="1.6" rx="0.4" fill="currentColor" />
      <rect x="10.1" y="12.6" width="1.8" height="1.6" rx="0.4" fill="currentColor" />
      <rect x="12.6" y="12.6" width="3.4" height="1.6" rx="0.4" fill="currentColor" />
      <rect x="16.9" y="12.6" width="1.6" height="1.6" rx="0.4" fill="currentColor" />
      <rect x="18.9" y="12.6" width="1.6" height="1.6" rx="0.4" fill="currentColor" opacity="0.7" />
      {/* Row 4: Ctrl, Spacebar, Left/Down/Right inverted-T arrows */}
      <rect x="3.5" y="15.2" width="2.2" height="1.6" rx="0.4" fill="currentColor" />
      <rect x="6.4" y="15.2" width="7.5" height="1.6" rx="0.4" fill="currentColor" />
      <rect x="14.9" y="15.2" width="1.6" height="1.6" rx="0.4" fill="currentColor" />
      <rect x="16.9" y="15.2" width="1.6" height="1.6" rx="0.4" fill="currentColor" />
      <rect x="18.9" y="15.2" width="1.6" height="1.6" rx="0.4" fill="currentColor" />
    </svg>
  ),
  mice: ({ className }) => (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <rect x="6" y="2.5" width="12" height="19" rx="6" stroke="currentColor" strokeWidth="1.6" />
      <path d="M12 2.5V9.5M6.3 9.5H17.7" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
      <rect x="11" y="5.2" width="2" height="3.2" rx="1" fill="currentColor" />
      <circle cx="10.2" cy="14.5" r="0.85" fill="currentColor" opacity="0.6" />
      <circle cx="13.8" cy="14.5" r="0.85" fill="currentColor" opacity="0.6" />
      <circle cx="12" cy="16.7" r="0.85" fill="currentColor" opacity="0.6" />
    </svg>
  ),
  coffee: ({ className }) => (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M9.5 6.8C9.5 5.4 10.6 4.8 10.6 3.5"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        opacity="0.72"
      />
      <path
        d="M14.2 6.8C14.2 5.4 15.3 4.8 15.3 3.5"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        opacity="0.72"
      />
      <path d="M5.5 9.5H18.5L14.5 16.5H9.5Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path
        d="M17.3 11.4H19.1C20.1 11.4 20.6 12.1 20.6 13C20.6 14 19.9 14.7 18.8 14.7H15.6"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path d="M7.8 18.8H16.2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M16.2 18.8L18.6 17.7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="12" cy="21" r="0.9" fill="currentColor" opacity="0.75" />
    </svg>
  ),
  cassettes: ({ className }) => (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <rect x="2.2" y="5.5" width="19.6" height="13" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <rect x="5.2" y="8.3" width="13.6" height="5.2" rx="1.4" stroke="currentColor" strokeWidth="1.2" />
      <circle cx="8.5" cy="10.9" r="1.4" fill="currentColor" />
      <circle cx="15.5" cy="10.9" r="1.4" fill="currentColor" />
      <path d="M9.9 10.9H14.1" stroke="currentColor" strokeWidth="1.1" opacity="0.65" />
      <path d="M7 18.5L8.3 15.8H15.7L17 18.5" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
    </svg>
  ),
};

export const HobbiesBento: FC = () => {
  const [activeTab, setActiveTab] = useState<HobbyCategory['key']>('keyboards');
  const [visitedTabs, setVisitedTabs] = useState<Set<HobbyCategory['key']>>(
    () => new Set(['keyboards']),
  );
  const [switchEpoch, setSwitchEpoch] = useState(0);
  const [lightboxImage, setLightboxImage] = useState<HobbyImage | null>(null);
  const { isMounted, isClosing, displayValue: activeImage } = useHyprPresence(lightboxImage);
  const { ref, isVisible } = useRevealOnScroll<HTMLElement>();

  const tabsIdPrefix = useId();
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const galleryViewportRef = useRef<HTMLDivElement | null>(null);
  const panelRefs = useRef<Partial<Record<HobbyCategory['key'], HTMLDivElement | null>>>({});
  const prevHeightRef = useRef<number | null>(null);
  const lightboxRef = useRef<HTMLDivElement | null>(null);
  const lightboxCloseRef = useRef<HTMLButtonElement | null>(null);

  const selectTab = useCallback(
    (key: HobbyCategory['key']) => {
      if (key === activeTab) return;
      if (galleryViewportRef.current) {
        prevHeightRef.current = galleryViewportRef.current.getBoundingClientRect().height;
      }
      setActiveTab(key);
      setVisitedTabs((prev) => {
        if (prev.has(key)) return prev;
        const next = new Set(prev);
        next.add(key);
        return next;
      });
      setSwitchEpoch((prev) => prev + 1);
    },
    [activeTab],
  );

  useLayoutEffect(() => {
    const viewport = galleryViewportRef.current;
    const prevHeight = prevHeightRef.current;
    prevHeightRef.current = null;

    if (!viewport || prevHeight === null) return;

    const resetStyles = () => {
      viewport.style.height = '';
      viewport.style.overflow = '';
      viewport.style.transition = '';
      viewport.style.willChange = '';
    };

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const activePanel = panelRefs.current[activeTab];
    if (prefersReducedMotion || !activePanel) {
      resetStyles();
      return;
    }

    const nextHeight = activePanel.getBoundingClientRect().height;
    if (Math.abs(nextHeight - prevHeight) < 1) {
      resetStyles();
      return;
    }

    viewport.style.transition = 'none';
    viewport.style.overflow = 'hidden';
    viewport.style.willChange = 'height';
    viewport.style.height = `${prevHeight}px`;

    // Commit starting height before transitioning to the new height.
    void viewport.offsetHeight;

    viewport.style.transition = `height ${GALLERY_RESIZE_DURATION_MS}ms ${GALLERY_RESIZE_EASING}`;
    viewport.style.height = `${nextHeight}px`;

    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      viewport.removeEventListener('transitionend', handleTransitionEnd);
      window.clearTimeout(fallbackTimer);
      resetStyles();
    };

    const handleTransitionEnd = (event: TransitionEvent) => {
      if (event.target === viewport && event.propertyName === 'height') {
        finish();
      }
    };

    viewport.addEventListener('transitionend', handleTransitionEnd);
    const fallbackTimer = window.setTimeout(finish, GALLERY_RESIZE_DURATION_MS + 80);

    return () => {
      viewport.removeEventListener('transitionend', handleTransitionEnd);
      window.clearTimeout(fallbackTimer);
    };
  }, [activeTab]);

  const closeLightbox = useCallback(() => {
    setLightboxImage(null);
  }, []);

  useDialogA11y({
    isOpen: Boolean(lightboxImage),
    isPresent: isMounted,
    onClose: closeLightbox,
    dialogRef: lightboxRef,
    initialFocusRef: lightboxCloseRef,
  });

  const currentCategory =
    hobbiesData.find((cat) => cat.key === activeTab) ?? hobbiesData[0];

  const getTabId = (key: HobbyCategory['key']) => `${tabsIdPrefix}-tab-${key}`;
  const getPanelId = (key: HobbyCategory['key']) => `${tabsIdPrefix}-panel-${key}`;

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') {
      nextIndex = (index + 1) % hobbiesData.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + hobbiesData.length) % hobbiesData.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = hobbiesData.length - 1;
    }

    if (nextIndex === null) return;
    event.preventDefault();
    const nextCategory = hobbiesData[nextIndex];
    selectTab(nextCategory.key);
    tabRefs.current[nextIndex]?.focus();
  };

  return (
    <section
      id="hobbies"
      aria-labelledby="hobbies-heading"
      ref={ref}
      className={`reveal-block py-8 sm:py-10 ${isVisible ? 'is-visible' : ''}`}
    >
      <SectionHeader
        id="hobbies-heading"
        eyebrow="OFF-DUTY BENCH"
        title="Off-Duty Craft"
        subtitle="Mechanical keyboards, lightweight mice, coffee, and cassettes."
        accentColor="pink"
      />

      <div className="bento-card p-5 sm:p-6">
        <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div
            className="recessed-well inline-flex flex-wrap gap-2 rounded-2xl p-2"
            role="tablist"
            aria-label="Off-duty craft categories"
          >
            {hobbiesData.map((cat, idx) => {
              const isActive = cat.key === activeTab;
              const Icon = HobbyNoveltyIcon[cat.key];
              return (
                <button
                  key={cat.key}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  id={getTabId(cat.key)}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-controls={getPanelId(cat.key)}
                  aria-label={`${cat.label} (${cat.images.length} ${cat.images.length === 1 ? 'photo' : 'photos'})`}
                  tabIndex={isActive ? 0 : -1}
                  onClick={() => selectTab(cat.key)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  className={`keycap novelty-keycap h-12 w-12 ${
                    isActive
                      ? 'keycap-mint'
                      : 'text-[var(--theme-ink-muted)] hover:text-[var(--theme-ink-primary)]'
                  }`}
                >
                  <Icon className="h-[22px] w-[22px] shrink-0" />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute right-1.5 bottom-1 font-mono text-[9px] leading-none font-semibold opacity-75"
                  >
                    {cat.images.length}
                  </span>
                  <span aria-hidden="true" className="novelty-tooltip">
                    {cat.label}
                  </span>
                </button>
              );
            })}
          </div>

          <p
            key={switchEpoch > 0 ? `${currentCategory.key}-${switchEpoch}` : 'initial-note'}
            className={`font-mono text-xs text-[var(--theme-ink-muted)] sm:text-right ${
              switchEpoch > 0 ? 'hobby-note-swap' : ''
            }`}
          >
            <span className="font-semibold uppercase tracking-wider text-[var(--theme-ink-primary)]">
              {currentCategory.label}
            </span>
            <span className="mx-2 opacity-45" aria-hidden="true">
              /
            </span>
            {currentCategory.note}
          </p>
        </div>

        <div ref={galleryViewportRef}>
          {hobbiesData.map((cat) => {
            const isPanelActive = cat.key === activeTab;
            const shouldRenderImages = visitedTabs.has(cat.key);
            const shouldAnimatePop = isPanelActive && switchEpoch > 0;
            return (
              <div
                key={cat.key}
                ref={(el) => {
                  panelRefs.current[cat.key] = el;
                }}
                id={getPanelId(cat.key)}
                role="tabpanel"
                aria-labelledby={getTabId(cat.key)}
                hidden={!isPanelActive}
                className="pb-1"
              >
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {shouldRenderImages
                    ? cat.images.map((img, idx) => {
                        const slideCount = img.slides?.length ?? 1;
                        return (
                          <button
                            key={img.src}
                            type="button"
                            onClick={() => setLightboxImage(img)}
                            style={
                              shouldAnimatePop
                                ? ({ '--hobby-stagger': `${idx * 45}ms` } as CSSProperties)
                                : undefined
                            }
                            className={`group relative aspect-[4/3] min-h-[44px] cursor-pointer overflow-hidden rounded-xl border border-[var(--theme-border)] bg-[var(--theme-well)] text-left shadow-[0_3px_0_var(--theme-bevel)] transition-colors hover:border-[var(--theme-accent-pink-border)] focus-visible:outline-2 focus-visible:outline-[var(--theme-accent-mint)] motion-reduce:transition-none ${
                              shouldAnimatePop ? 'hobby-card-pop' : ''
                            }`}
                            aria-label={
                              slideCount > 1
                                ? `Open gallery post: ${img.title ?? img.alt} (${slideCount} photos${img.soundTest ? ' & sound test' : ''})`
                                : `View larger photo: ${img.alt}`
                            }
                          >
                            <img
                              src={img.src}
                              alt={img.alt}
                              loading="lazy"
                              decoding="async"
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                            />
                            {slideCount > 1 ? (
                              <span
                                className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-md border border-[var(--theme-border-strong)] bg-[var(--theme-housing)]/90 px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--theme-ink-primary)]"
                                aria-hidden="true"
                              >
                                <LuLayers className="h-3 w-3" />
                                <span>{slideCount}</span>
                              </span>
                            ) : null}
                            <span
                              className="absolute right-2 bottom-2 inline-flex items-center justify-center rounded-lg border border-[var(--theme-border-strong)] bg-[var(--theme-housing)]/90 p-1.5 text-[var(--theme-ink-primary)] opacity-0 transition-opacity group-hover:opacity-100 motion-reduce:transition-none"
                              aria-hidden="true"
                            >
                              <LuExpand className="h-3.5 w-3.5" />
                            </span>
                          </button>
                        );
                      })
                    : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Lightbox Modal (portaled to body so section reveal transform never traps it under Navbar) */}
      {isMounted && activeImage && typeof document !== 'undefined'
        ? createPortal(
            (() => {
              const modalSlides =
                activeImage.slides && activeImage.slides.length > 0
                  ? activeImage.slides
                  : [{ src: activeImage.src, alt: activeImage.alt }];
              const isMultiSlide = modalSlides.length > 1;
              const modalHeading = activeImage.title ?? activeImage.alt;

              return (
                <div
                  className={`fixed inset-0 z-[100] flex items-center justify-center bg-[var(--theme-backdrop)] p-3 backdrop-blur-[3px] sm:p-4 ${
                    isClosing ? 'hypr-backdrop-out' : 'hypr-backdrop-in'
                  }`}
                  aria-hidden={isClosing || undefined}
                  onClick={closeLightbox}
                >
                  <div
                    ref={lightboxRef}
                    role="dialog"
                    aria-modal="true"
                    aria-label={modalHeading}
                    className={`bento-card modal-surface relative flex max-h-[90dvh] w-full flex-col overflow-hidden ${
                      isMultiSlide ? 'max-w-xl' : 'max-w-3xl'
                    } ${isClosing ? 'hypr-modal-out' : 'hypr-modal-in'}`}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex shrink-0 items-center justify-between gap-4 border-b border-[var(--theme-border)]/80 px-4 py-2.5">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="truncate font-mono text-xs font-medium text-[var(--theme-ink-primary)]">
                          {modalHeading}
                        </span>
                        {isMultiSlide ? (
                          <span className="shrink-0 rounded-md border border-[var(--theme-border)] bg-[var(--theme-well)] px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-[var(--theme-ink-legend)]">
                            {modalSlides.length} photos
                          </span>
                        ) : null}
                      </div>
                      <button
                        ref={lightboxCloseRef}
                        type="button"
                        onClick={closeLightbox}
                        className="keycap min-h-[44px] min-w-[44px] shrink-0 p-2 text-xs text-[var(--theme-ink-primary)] sm:min-h-[36px] sm:min-w-[36px] sm:p-1.5"
                        aria-label="Close photo preview"
                      >
                        <LuX className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>

                    {isMultiSlide ? (
                      <div
                        className="modal-feed-scroll flex-1 space-y-3 overflow-y-auto p-3 sm:p-4"
                        tabIndex={0}
                        aria-label={`${modalHeading} vertical gallery`}
                      >
                        {modalSlides.map((slide, idx) => (
                          <figure
                            key={slide.src}
                            className="relative overflow-hidden rounded-xl border border-[var(--theme-border)] bg-[var(--theme-well)]"
                          >
                            <img
                              src={slide.src}
                              alt={slide.alt}
                              decoding="async"
                              className="block w-full object-cover"
                            />
                            <span
                              aria-hidden="true"
                              className="absolute top-2.5 right-2.5 rounded-md border border-[var(--theme-border-strong)] bg-[var(--theme-housing)]/90 px-2 py-0.5 font-mono text-[10px] tabular-nums text-[var(--theme-ink-primary)]"
                            >
                              {String(idx + 1).padStart(2, '0')} /{' '}
                              {String(modalSlides.length).padStart(2, '0')}
                            </span>
                          </figure>
                        ))}
                      </div>
                    ) : (
                      <div className="p-3">
                        <img
                          src={modalSlides[0].src}
                          alt={modalSlides[0].alt}
                          decoding="async"
                          className="max-h-[76vh] w-full rounded-xl object-contain"
                        />
                      </div>
                    )}

                    {activeImage.soundTest ? (
                      <div className="shrink-0 border-t border-[var(--theme-border)]/80 bg-[var(--theme-housing)] px-3 py-2.5 sm:px-4">
                        <KeyboardSoundTestBar
                          soundTest={activeImage.soundTest}
                          isTabActive={Boolean(lightboxImage) && !isClosing}
                          variant="modal"
                        />
                      </div>
                    ) : null}
                  </div>
                </div>
              );
            })(),
            document.body,
          )
        : null}
    </section>
  );
};

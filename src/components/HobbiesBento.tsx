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
import {
  LuArrowUpRight,
  LuChevronLeft,
  LuChevronRight,
  LuExpand,
  LuGithub,
  LuLayers,
  LuX,
} from 'react-icons/lu';
import {
  hobbiesData,
  type HobbyCategory,
  type HobbyImage,
  type HobbySpecItem,
} from '../data/hobbies';
import { useDialogA11y } from '../hooks/useDialogA11y';
import { useHyprPresence } from '../hooks/useHyprPresence';
import { useRevealOnScroll } from '../hooks/useRevealOnScroll';
import { KeyboardSoundTestBar } from './KeyboardSoundTestBar';
import { SectionHeader } from './SectionHeader';

const GALLERY_RESIZE_DURATION_MS = 300;
const GALLERY_RESIZE_EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';

const SPEC_ACCENT_DOT_CLASS: Record<NonNullable<HobbySpecItem['accent']>, string> = {
  mint: 'bg-[var(--theme-accent-mint-dot)]',
  butter: 'bg-[var(--theme-accent-butter-dot)]',
  pink: 'bg-[var(--theme-accent-pink-dot)]',
  sky: 'bg-[var(--theme-accent-sky-dot)]',
};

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
  desktop: ({ className }) => (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      {/* Monitor housing */}
      <rect x="2.2" y="3.5" width="19.6" height="13.2" rx="2" stroke="currentColor" strokeWidth="1.6" />
      {/* Master-stack tiling: 1 left, 2 stacked right (uniform style) */}
      <rect x="4.3" y="5.6" width="7.2" height="9" rx="0.8" stroke="currentColor" strokeWidth="1.2" />
      <rect x="12.9" y="5.6" width="6.8" height="3.9" rx="0.8" stroke="currentColor" strokeWidth="1.2" />
      <rect x="12.9" y="10.7" width="6.8" height="3.9" rx="0.8" stroke="currentColor" strokeWidth="1.2" />
      {/* Stand */}
      <path d="M12 16.7V20M8.2 20H15.8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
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
  const [slideIndex, setSlideIndex] = useState(0);
  const { isMounted, isClosing, displayValue: activeImage } = useHyprPresence(lightboxImage);
  const { ref, isVisible } = useRevealOnScroll<HTMLElement>();

  const tabsIdPrefix = useId();
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const galleryViewportRef = useRef<HTMLDivElement | null>(null);
  const panelRefs = useRef<Partial<Record<HobbyCategory['key'], HTMLDivElement | null>>>({});
  const prevHeightRef = useRef<number | null>(null);
  const lightboxRef = useRef<HTMLDivElement | null>(null);
  const lightboxCloseRef = useRef<HTMLButtonElement | null>(null);
  const touchStartXRef = useRef<number | null>(null);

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

  const openLightbox = useCallback((img: HobbyImage) => {
    setSlideIndex(0);
    setLightboxImage(img);
  }, []);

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
        subtitle="Mechanical keyboards, lightweight mice, CachyOS desktop rice, coffee, and cassettes."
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
                            onClick={() => openLightbox(img)}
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
                                : img.specs?.length
                                  ? `Open build post: ${img.title ?? img.alt}`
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
              const safeSlideIndex = Math.min(slideIndex, modalSlides.length - 1);
              const activeSlide = modalSlides[safeSlideIndex];
              const specsList = activeImage.specs ?? [];
              const linksList = activeImage.links ?? [];
              const hasBuildSidebar =
                specsList.length > 0 ||
                linksList.length > 0 ||
                Boolean(activeImage.caption) ||
                Boolean(activeImage.soundTest);
              const isSplitPost = hasBuildSidebar;
              const modalHeading = activeImage.title ?? activeImage.alt;

              const goPrevSlide = () => {
                setSlideIndex((prev) => (prev - 1 + modalSlides.length) % modalSlides.length);
              };

              const goNextSlide = () => {
                setSlideIndex((prev) => (prev + 1) % modalSlides.length);
              };

              const handleMediaKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
                if (!isMultiSlide) return;
                if (event.key === 'ArrowLeft') {
                  event.preventDefault();
                  goPrevSlide();
                } else if (event.key === 'ArrowRight') {
                  event.preventDefault();
                  goNextSlide();
                }
              };

              if (!isSplitPost && !isMultiSlide) {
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
                      className={`bento-card modal-surface relative flex max-h-[92dvh] w-full max-w-5xl flex-col overflow-hidden ${
                        isClosing ? 'hypr-modal-out' : 'hypr-modal-in'
                      }`}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex shrink-0 items-center justify-between gap-4 border-b border-[var(--theme-border)]/80 px-4 py-2.5">
                        <span className="truncate font-mono text-xs font-medium text-[var(--theme-ink-primary)]">
                          {modalHeading}
                        </span>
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
                      <div className="p-3">
                        <img
                          src={activeSlide.src}
                          alt={activeSlide.alt}
                          decoding="async"
                          className="max-h-[82vh] w-full rounded-xl object-contain"
                        />
                      </div>
                    </div>
                  </div>
                );
              }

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
                    className={`bento-card modal-surface relative grid max-h-[92dvh] w-full max-w-xl grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden ${
                      isSplitPost
                        ? `${isMultiSlide ? 'md:h-[min(86dvh,780px)]' : 'md:max-h-[88dvh]'} md:max-w-6xl xl:max-w-[min(92vw,1240px)] md:grid-cols-[minmax(0,1.5fr)_minmax(340px,380px)]`
                        : 'md:max-w-4xl'
                    } ${isClosing ? 'hypr-modal-out' : 'hypr-modal-in'}`}
                    onClick={(e) => e.stopPropagation()}
                  >
                    {/* Header: top bar on mobile, top of right column on desktop */}
                    <div
                      className={`flex shrink-0 items-center justify-between gap-3 border-b border-[var(--theme-border)]/80 px-4 py-2.5 ${
                        isSplitPost ? 'md:col-start-2 md:row-start-1' : ''
                      }`}
                    >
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

                    {/* Mobile scroll wrapper (dissolved via md:contents on desktop) */}
                    <div className="modal-feed-scroll min-h-0 overflow-y-auto md:contents">
                      {/* Media Carousel Stage */}
                      <div
                        className={`flex flex-col bg-[var(--theme-well)] ${
                          isSplitPost
                            ? 'md:col-start-1 md:row-span-3 md:row-start-1 md:min-h-0 md:border-r md:border-[var(--theme-border)]/80'
                            : 'min-h-0'
                        }`}
                        onKeyDown={handleMediaKeyDown}
                      >
                        <div
                          className={`relative flex items-center justify-center overflow-hidden p-3 sm:p-4 md:min-h-0 md:flex-1 ${
                            isMultiSlide
                              ? 'h-[260px] sm:h-[320px] md:h-auto'
                              : 'h-[260px] sm:h-[320px] md:h-auto md:max-h-[84dvh]'
                          }`}
                          onTouchStart={(e) => {
                            touchStartXRef.current = e.changedTouches[0]?.clientX ?? null;
                          }}
                          onTouchEnd={(e) => {
                            if (!isMultiSlide || touchStartXRef.current === null) return;
                            const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
                            const deltaX = endX - touchStartXRef.current;
                            touchStartXRef.current = null;
                            if (Math.abs(deltaX) > 40) {
                              if (deltaX < 0) goNextSlide();
                              else goPrevSlide();
                            }
                          }}
                        >
                          <img
                            src={activeSlide.src}
                            alt={activeSlide.alt}
                            decoding="async"
                            className="max-h-full max-w-full rounded-xl object-contain"
                          />

                          {isMultiSlide ? (
                            <>
                              <span
                                aria-hidden="true"
                                className="absolute top-3 right-3 rounded-md border border-[var(--theme-border-strong)] bg-[var(--theme-housing)]/90 px-2 py-0.5 font-mono text-[10px] tabular-nums text-[var(--theme-ink-primary)]"
                              >
                                {String(safeSlideIndex + 1).padStart(2, '0')} /{' '}
                                {String(modalSlides.length).padStart(2, '0')}
                              </span>

                              <button
                                type="button"
                                onClick={goPrevSlide}
                                aria-label="Previous photo"
                                className="keycap absolute top-1/2 left-3 min-h-[38px] min-w-[38px] -translate-y-1/2 bg-[var(--theme-housing)]/90 p-1.5 text-[var(--theme-ink-primary)]"
                              >
                                <LuChevronLeft className="h-4 w-4" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={goNextSlide}
                                aria-label="Next photo"
                                className="keycap absolute top-1/2 right-3 min-h-[38px] min-w-[38px] -translate-y-1/2 bg-[var(--theme-housing)]/90 p-1.5 text-[var(--theme-ink-primary)]"
                              >
                                <LuChevronRight className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </>
                          ) : null}
                        </div>

                        {isMultiSlide ? (
                          <div
                            className="flex shrink-0 items-center justify-center gap-2 border-t border-[var(--theme-border)]/70 bg-[var(--theme-housing)]/65 px-3 py-2"
                            role="group"
                            aria-label="Photo thumbnails"
                          >
                            {modalSlides.map((slide, idx) => {
                              const isActiveSlide = idx === safeSlideIndex;
                              return (
                                <button
                                  key={slide.src}
                                  type="button"
                                  onClick={() => setSlideIndex(idx)}
                                  aria-label={`View photo ${idx + 1} of ${modalSlides.length}`}
                                  aria-current={isActiveSlide ? 'true' : undefined}
                                  className={`relative h-9 w-12 overflow-hidden rounded-lg border transition-opacity focus-visible:outline-2 focus-visible:outline-[var(--theme-accent-mint)] ${
                                    isActiveSlide
                                      ? 'border-[var(--theme-accent-mint)] opacity-100 ring-1 ring-[var(--theme-accent-mint)]'
                                      : 'border-[var(--theme-border-strong)] opacity-55 hover:opacity-90'
                                  }`}
                                >
                                  <img
                                    src={slide.src}
                                    alt=""
                                    aria-hidden="true"
                                    className="h-full w-full object-cover"
                                  />
                                </button>
                              );
                            })}
                          </div>
                        ) : null}
                      </div>

                      {/* Build Specs / Caption Panel */}
                      {specsList.length > 0 || activeImage.caption || linksList.length > 0 ? (
                        <div className="border-t border-[var(--theme-border)]/80 px-4 py-3.5 md:col-start-2 md:row-start-2 md:min-h-0 md:overflow-y-auto md:border-t-0 md:modal-feed-scroll">
                          {specsList.length > 0 ? (
                            <div className="recessed-well rounded-xl px-3.5 py-2">
                              <dl className="divide-y divide-[var(--theme-border)]/45">
                                {specsList.map((spec) => {
                                  const isPlaceholder = spec.value === 'TBD';
                                  return (
                                    <div
                                      key={spec.label}
                                      className="flex items-baseline justify-between gap-4 py-2 first:pt-1 last:pb-1"
                                    >
                                      <dt className="flex shrink-0 items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[var(--theme-ink-legend)]">
                                        {spec.accent ? (
                                          <span
                                            aria-hidden="true"
                                            className={`h-1.5 w-1.5 shrink-0 rounded-full ${SPEC_ACCENT_DOT_CLASS[spec.accent]}`}
                                          />
                                        ) : null}
                                        <span>{spec.label}</span>
                                      </dt>
                                      <dd
                                        className={`text-right font-mono text-xs font-medium ${
                                          isPlaceholder
                                            ? 'italic text-[var(--theme-ink-legend)]'
                                            : 'text-[var(--theme-ink-primary)]'
                                        }`}
                                      >
                                        {spec.value}
                                      </dd>
                                    </div>
                                  );
                                })}
                              </dl>
                            </div>
                          ) : null}

                          {activeImage.caption ? (
                            <p className="mt-3 text-xs leading-relaxed text-[var(--theme-ink-muted)]">
                              {activeImage.caption}
                            </p>
                          ) : null}

                          {linksList.length > 0 ? (
                            <div className="mt-3 flex flex-wrap gap-2">
                              {linksList.map((link) => (
                                <a
                                  key={link.href}
                                  href={link.href}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="keycap keycap-mint inline-flex min-h-[36px] items-center gap-1.5 px-3 py-1.5 font-mono text-xs font-medium no-underline"
                                >
                                  <LuGithub className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                  <span>{link.label}</span>
                                  <LuArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-75" aria-hidden="true" />
                                </a>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      ) : isSplitPost ? (
                        <div className="hidden md:col-start-2 md:row-start-2 md:block" />
                      ) : null}
                    </div>

                    {/* Sticky Sound Test Footer */}
                    {activeImage.soundTest ? (
                      <div
                        className={`shrink-0 border-t border-[var(--theme-border)]/80 bg-[var(--theme-housing)] px-3 py-2.5 sm:px-4 ${
                          isSplitPost ? 'md:col-start-2 md:row-start-3' : ''
                        }`}
                      >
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

import { useCallback, useEffect, useLayoutEffect, useRef, type FC } from 'react';
import { createPortal } from 'react-dom';
import {
  LuArrowUpRight,
  LuExternalLink,
  LuGithub,
  LuLayers,
  LuX,
} from 'react-icons/lu';
import type { ProjectItem } from '../data/projects';
import { useDialogA11y } from '../hooks/useDialogA11y';
import { useHyprPresence } from '../hooks/useHyprPresence';
import {
  accentBadgeStyles,
  accentDotStyles,
  renderProjectIcon,
} from '../utils/projectThemeUtils';

interface ProjectSpecModalProps {
  project: ProjectItem | null;
  onClose: () => void;
}

// Hyprland-inspired window morph: fast launch, crisp settle without overshooting text edges.
const MORPH_EASING = 'cubic-bezier(0.05, 0.9, 0.1, 1)';
const POP_EASING = 'cubic-bezier(0.05, 0.9, 0.1, 1.05)';
const MORPH_OPEN_MS = 380;
const MORPH_CLOSE_MS = 280;
const CLOSE_EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';
const CONTENT_EASING = 'cubic-bezier(0.16, 1, 0.3, 1)';

/** Bottom edge of the sticky top bar: the workspace starts below it, like a layer-shell bar. */
function getTopBarInset(): number {
  const bar = document.querySelector<HTMLElement>('[data-topbar]');
  if (!bar) return 0;
  const { bottom } = bar.getBoundingClientRect();
  return bottom > 0 ? Math.round(bottom) : 0;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function getVisibleCard(projectId: string): HTMLElement | null {
  const escapedId =
    typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
      ? CSS.escape(projectId)
      : projectId;
  const cardEl = document.querySelector<HTMLElement>(
    `[data-project-card-id="${escapedId}"]`,
  );
  if (!cardEl) return null;

  const rect = cardEl.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;

  const intersectsViewport =
    rect.bottom > 0 &&
    rect.top < window.innerHeight &&
    rect.right > 0 &&
    rect.left < window.innerWidth;

  return intersectsViewport ? cardEl : null;
}

/**
 * Clears temporary positioning and locked inner-content dimensions used during
 * a card-to-modal morph so responsive flex layout resumes once settled.
 */
function clearMorphStyles(
  dialogEl: HTMLElement | null,
  contentEl: HTMLElement | null,
) {
  if (dialogEl) {
    dialogEl.style.position = '';
    dialogEl.style.left = '';
    dialogEl.style.top = '';
    dialogEl.style.width = '';
    dialogEl.style.height = '';
    dialogEl.style.maxWidth = '';
    dialogEl.style.maxHeight = '';
    dialogEl.style.margin = '';
    dialogEl.style.transform = '';
    dialogEl.style.willChange = '';
  }
  if (contentEl) {
    contentEl.style.width = '';
    contentEl.style.height = '';
    contentEl.style.flex = '';
    contentEl.style.alignSelf = '';
    contentEl.style.willChange = '';
  }
}

/**
 * Inert 1:1 clone of the source card's interior placed inside the morphing
 * dialog surface. Keeping it unscaled avoids stretching or blurring text
 * while the outer housing expands or contracts around it.
 */
function createCardGhost(
  cardEl: HTMLElement,
  rect: DOMRect,
  host: HTMLElement,
): HTMLElement {
  const ghost = cardEl.cloneNode(true) as HTMLElement;
  ghost.removeAttribute('data-project-card-id');
  ghost.removeAttribute('data-morph-source');
  ghost.setAttribute('aria-hidden', 'true');
  ghost.inert = true;
  ghost.style.cssText = '';
  Object.assign(ghost.style, {
    position: 'absolute',
    top: '-1px',
    left: '50%',
    transform: 'translate3d(-50%, 0, 0)',
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    margin: '0',
    zIndex: '2',
    pointerEvents: 'none',
    transition: 'none',
    backgroundColor: 'transparent',
    borderColor: 'transparent',
    boxShadow: 'none',
    willChange: 'opacity',
    contain: 'layout paint',
  });
  host.appendChild(ghost);
  return ghost;
}

export const ProjectSpecModal: FC<ProjectSpecModalProps> = ({
  project,
  onClose,
}) => {
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const borderRef = useRef<HTMLSpanElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const animsRef = useRef<Animation[]>([]);
  const ghostRef = useRef<HTMLElement | null>(null);
  const sourceCardRef = useRef<HTMLElement | null>(null);
  const { isMounted, isClosing, displayValue: activeProject } = useHyprPresence(
    project,
    MORPH_CLOSE_MS + 20,
  );
  const activeProjectId = activeProject?.id ?? null;

  useDialogA11y({
    isOpen: Boolean(project),
    isPresent: isMounted,
    onClose,
    dialogRef,
    initialFocusRef: closeButtonRef,
  });

  const stopMorph = useCallback(() => {
    for (const anim of animsRef.current) anim.cancel();
    animsRef.current = [];
    ghostRef.current?.remove();
    ghostRef.current = null;
    clearMorphStyles(dialogRef.current, contentRef.current);
  }, []);

  const setTiling = useCallback((active: boolean) => {
    const grid = sourceCardRef.current?.parentElement;
    if (!grid) return;
    if (active) grid.setAttribute('data-tiling', 'active');
    else grid.removeAttribute('data-tiling');
  }, []);

  const releaseSourceCard = useCallback(() => {
    const card = sourceCardRef.current;
    if (!card) return;
    card.parentElement?.removeAttribute('data-tiling');
    card.removeAttribute('data-morph-source');
    sourceCardRef.current = null;
  }, []);

  const holdSourceCard = useCallback(
    (card: HTMLElement | null) => {
      if (sourceCardRef.current && sourceCardRef.current !== card) {
        releaseSourceCard();
      }
      if (!card) return;
      // Hidden via opacity (not visibility) so focus can still return to its trigger.
      card.setAttribute('data-morph-source', '');
      sourceCardRef.current = card;
      setTiling(true);
    },
    [releaseSourceCard, setTiling],
  );

  useEffect(() => {
    return () => {
      stopMorph();
      releaseSourceCard();
    };
  }, [stopMorph, releaseSourceCard]);

  useEffect(() => {
    if (!isMounted) releaseSourceCard();
  }, [isMounted, releaseSourceCard]);

  useLayoutEffect(() => {
    const overlayEl = overlayRef.current;
    const dialogEl = dialogRef.current;
    const contentEl = contentRef.current;
    const borderEl = borderRef.current;
    if (
      !isMounted ||
      !activeProjectId ||
      !overlayEl ||
      !dialogEl ||
      !contentEl ||
      !borderEl
    ) {
      return;
    }

    if (!isClosing) overlayEl.style.top = `${getTopBarInset()}px`;

    // Capture mid-flight state so rapid open/close reverses smoothly.
    const fromBorderOpacity = Number(getComputedStyle(borderEl).opacity) || 0;
    const wasRunning = animsRef.current.some((a) => a.playState === 'running');
    const fromRect = wasRunning ? dialogEl.getBoundingClientRect() : null;
    const fromContentOpacity = wasRunning
      ? Number(getComputedStyle(contentEl).opacity)
      : null;
    const fromTransform = wasRunning ? getComputedStyle(dialogEl).transform : null;
    stopMorph();

    if (prefersReducedMotion() || typeof dialogEl.animate !== 'function') {
      borderEl.style.opacity = isClosing ? '0' : '1';
      if (isClosing) releaseSourceCard();
      return;
    }

    // Active-window border: lights up once the window lands, drops on unfocus.
    const borderAnim = borderEl.animate(
      isClosing
        ? [{ opacity: fromBorderOpacity }, { opacity: 0 }]
        : [{ opacity: fromBorderOpacity }, { opacity: 1 }],
      isClosing
        ? { duration: 80, easing: 'linear', fill: 'forwards' }
        : {
            duration: 180,
            delay: wasRunning ? 0 : MORPH_OPEN_MS * 0.55,
            easing: 'ease-out',
            fill: 'both',
          },
    );

    const modalRect = dialogEl.getBoundingClientRect();
    const contentRect = contentEl.getBoundingClientRect();
    if (modalRect.width <= 0 || modalRect.height <= 0) return;

    const cardEl = getVisibleCard(activeProjectId);
    const cardRect = cardEl ? cardEl.getBoundingClientRect() : null;
    dialogEl.style.transformOrigin = cardEl ? '0 0' : '50% 50%';
    const track = (anim: Animation) => {
      animsRef.current.push(anim);
      return anim;
    };
    track(borderAnim);

    if (cardEl && cardRect) {
      // Pin the modal shell to its resting slot and lock inner content to final
      // dimensions so text never squashes, stretches, or re-wraps mid-morph.
      const overlayRect = overlayEl.getBoundingClientRect();
      Object.assign(dialogEl.style, {
        position: 'absolute',
        left: `${modalRect.left - overlayRect.left}px`,
        top: `${modalRect.top - overlayRect.top}px`,
        maxWidth: 'none',
        maxHeight: 'none',
        margin: '0',
        willChange: 'transform, width, height',
      });
      Object.assign(contentEl.style, {
        width: `${contentRect.width}px`,
        height: `${contentRect.height}px`,
        flex: 'none',
        alignSelf: 'center',
        willChange: 'transform, opacity',
      });

      const rectKeyframe = (r: DOMRect): Keyframe => ({
        transform: `translate3d(${r.left - modalRect.left}px, ${r.top - modalRect.top}px, 0)`,
        width: `${r.width}px`,
        height: `${r.height}px`,
      });

      if (!isClosing) {
        const startRect = fromRect ?? cardRect;
        // Ghost must be cloned before the source card is hidden.
        const ghost = wasRunning ? null : createCardGhost(cardEl, cardRect, dialogEl);
        holdSourceCard(cardEl);

        const openAnim = track(
          dialogEl.animate([rectKeyframe(startRect), rectKeyframe(modalRect)], {
            duration: MORPH_OPEN_MS,
            easing: MORPH_EASING,
          }),
        );
        openAnim.onfinish = () => {
          clearMorphStyles(dialogEl, contentEl);
        };
        track(
          contentEl.animate(
            [
              { opacity: fromContentOpacity ?? 0, transform: 'translate3d(0, 6px, 0)' },
              { opacity: 1, transform: 'none' },
            ],
            {
              duration: 200,
              delay: wasRunning ? 0 : 90,
              easing: CONTENT_EASING,
              fill: 'backwards',
            },
          ),
        );

        if (ghost) {
          ghostRef.current = ghost;
          const fade = track(
            ghost.animate([{ opacity: 1 }, { opacity: 0 }], {
              duration: 100,
              easing: 'ease-out',
              fill: 'forwards',
            }),
          );
          fade.onfinish = () => {
            if (ghostRef.current === ghost) {
              ghost.remove();
              ghostRef.current = null;
            }
          };
        }
        return;
      }

      // Closing: neighbours re-tile immediately while the sheet glides home.
      setTiling(false);
      const startRect = fromRect ?? modalRect;
      const ghost = createCardGhost(cardEl, cardRect, dialogEl);
      ghost.style.opacity = '0';
      ghostRef.current = ghost;

      const shrink = track(
        dialogEl.animate([rectKeyframe(startRect), rectKeyframe(cardRect)], {
          duration: MORPH_CLOSE_MS,
          easing: CLOSE_EASING,
          fill: 'forwards',
        }),
      );
      track(
        contentEl.animate(
          [
            { opacity: fromContentOpacity ?? 1, transform: 'none' },
            { opacity: 0, transform: 'translate3d(0, 4px, 0)' },
          ],
          {
            duration: 95,
            easing: 'ease-out',
            fill: 'forwards',
          },
        ),
      );
      track(
        ghost.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: 140,
          delay: 110,
          easing: 'ease-out',
          fill: 'both',
        }),
      );
      shrink.onfinish = () => {
        // Ghost sits pixel-identical on top, so the swap is invisible.
        if (sourceCardRef.current === cardEl) releaseSourceCard();
      };
      return;
    }

    if (!isClosing) {
      // No visible source card (e.g. opened from the command palette).
      holdSourceCard(null);
      const safeTransform = fromTransform && fromTransform !== 'none' ? fromTransform : null;
      track(
        dialogEl.animate(
          [
            {
              opacity: safeTransform ? 1 : 0,
              transform: safeTransform ?? 'scale(0.92)',
            },
            { opacity: 1, transform: 'none' },
          ],
          { duration: MORPH_OPEN_MS, easing: POP_EASING },
        ),
      );
      return;
    }

    setTiling(false);
    releaseSourceCard();
    const safeTransform = fromTransform && fromTransform !== 'none' ? fromTransform : null;
    track(
      dialogEl.animate(
        [
          { opacity: 1, transform: safeTransform ?? 'none' },
          { opacity: 0, transform: 'scale(0.92)' },
        ],
        { duration: 200, easing: CLOSE_EASING, fill: 'forwards' },
      ),
    );
  }, [
    isMounted,
    isClosing,
    activeProjectId,
    stopMorph,
    holdSourceCard,
    releaseSourceCard,
    setTiling,
  ]);

  // Keep the workspace pinned under the top bar if the viewport changes.
  useEffect(() => {
    if (!isMounted) return;
    const onResize = () => {
      if (overlayRef.current) overlayRef.current.style.top = `${getTopBarInset()}px`;
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [isMounted]);

  if (!isMounted || !activeProject || typeof document === 'undefined') return null;

  return createPortal(
    <div
      ref={overlayRef}
      className="fixed inset-x-0 bottom-0 z-[100] flex items-center justify-center overflow-hidden p-3 sm:p-5"
      style={{ top: 0, contain: 'paint' }}
      aria-hidden={isClosing || undefined}
    >
      <div
        className={`absolute inset-0 bg-[var(--theme-backdrop)] ${
          isClosing ? 'hypr-backdrop-out' : 'hypr-backdrop-in'
        }`}
        style={{ animationDuration: isClosing ? `${MORPH_CLOSE_MS}ms` : '300ms' }}
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="spec-modal-title"
        className={`bento-card modal-surface relative z-[1] flex max-h-full w-full max-w-2xl flex-col overflow-hidden ${
          isClosing ? 'pointer-events-none' : ''
        }`}
      >
        <span ref={borderRef} className="hypr-active-border" aria-hidden="true" />
        <div ref={contentRef} className="flex min-h-0 flex-1 flex-col">
        {/* Hardware Spec-Sheet Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[var(--theme-border)] bg-[var(--theme-terminal-bar)] px-5 py-4 sm:px-6">
          <div className="flex min-w-0 items-start gap-3">
            <div className="recessed-well mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl">
              {renderProjectIcon(activeProject.id, 'h-5 w-5')}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                <span className="font-semibold tracking-wider text-[var(--theme-ink-legend)]">
                  {activeProject.specCode}
                </span>
                <span className="text-[var(--theme-ink-legend)]">·</span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-medium ${accentBadgeStyles[activeProject.accent]}`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${accentDotStyles[activeProject.accent]}`}
                    aria-hidden="true"
                  />
                  {activeProject.status}
                </span>
              </div>

              <h3
                id="spec-modal-title"
                className="mt-1 font-display text-xl font-bold text-[var(--theme-ink-primary)] sm:text-2xl"
              >
                {activeProject.title}
              </h3>
              <p className="mt-0.5 font-mono text-xs text-[var(--theme-ink-muted)]">
                {activeProject.category} · {activeProject.period} · {activeProject.role}
              </p>
            </div>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            className="keycap min-h-[44px] min-w-[44px] shrink-0 px-3 py-2 text-xs text-[var(--theme-ink-primary)] sm:min-h-[36px] sm:min-w-0 sm:px-2.5 sm:py-1.5"
            aria-label="Close project spec sheet"
          >
            <span>ESC</span>
            <LuX className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Spec Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
          {/* Overview / Problem */}
          <div>
            <p className="mb-2 font-mono text-xs font-semibold uppercase tracking-wider text-[var(--theme-ink-legend)]">
              01 // Overview &amp; Problem
            </p>
            <div className="recessed-well rounded-2xl p-4">
              <p className="text-sm font-semibold text-[var(--theme-ink-primary)]">
                {activeProject.tagline}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-[var(--theme-ink-muted)] sm:text-sm">
                {activeProject.overview}
              </p>
            </div>
          </div>

          {/* Architecture & Stack */}
          <div>
            <p className="mb-2 flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-[var(--theme-ink-legend)]">
              <LuLayers className="h-3.5 w-3.5" aria-hidden="true" />
              <span>02 // Architecture &amp; Stack</span>
            </p>
            <ul className="space-y-2 text-xs leading-relaxed text-[var(--theme-ink-muted)] sm:text-sm">
              {activeProject.architecture.map((line) => (
                <li key={line} className="flex items-start gap-2.5">
                  <span
                    className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full ${accentDotStyles[activeProject.accent]}`}
                    aria-hidden="true"
                  />
                  <span>{line}</span>
                </li>
              ))}
            </ul>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {activeProject.stack.map((tech) => (
                <span
                  key={tech}
                  className="keycap cursor-default px-2.5 py-1 text-[11px] text-[var(--theme-accent-sky)]"
                >
                  {tech}
                </span>
              ))}
            </div>
          </div>

          {/* Key Highlights */}
          <div>
            <p className="mb-2 font-mono text-xs font-semibold uppercase tracking-wider text-[var(--theme-ink-legend)]">
              03 // Key Highlights
            </p>
            <ul className="space-y-1.5 rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-well)]/60 p-4 text-xs text-[var(--theme-ink-muted)] sm:text-sm">
              {activeProject.highlights.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span
                    className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[var(--theme-ink-legend)]"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--theme-border)] bg-[var(--theme-terminal-bar)] px-5 py-3.5 sm:px-6">
          <span className="font-mono text-[11px] text-[var(--theme-ink-legend)]">
            {activeProject.orgBadge ? activeProject.orgBadge : 'github.com/kuenobaikbanget'}
          </span>

          <div className="flex flex-wrap items-center gap-2">
            {activeProject.repoUrl ? (
              <a
                href={activeProject.repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="keycap keycap-mint min-h-[44px] px-4 py-2 text-xs no-underline sm:min-h-[36px] sm:px-3.5 sm:py-1.5"
              >
                <LuGithub className="h-3.5 w-3.5" aria-hidden="true" />
                <span>GitHub Repo</span>
                <LuArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            ) : null}

            {activeProject.liveUrl ? (
              <a
                href={activeProject.liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="keycap min-h-[44px] px-4 py-2 text-xs text-[var(--theme-ink-primary)] no-underline sm:min-h-[36px] sm:px-3.5 sm:py-1.5"
              >
                <LuExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Live Demo</span>
              </a>
            ) : null}

            {!activeProject.repoUrl && !activeProject.liveUrl && activeProject.orgBadge ? (
              <span className="recessed-well rounded-lg px-3 py-1.5 font-mono text-xs text-[var(--theme-accent-pink)]">
                {activeProject.orgBadge}
              </span>
            ) : null}
          </div>
        </div>
        </div>
      </div>
    </div>,
    document.body,
  );
};

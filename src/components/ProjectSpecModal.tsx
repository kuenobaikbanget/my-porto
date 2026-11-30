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

// Hyprland's signature window bezier: hard launch, tiny overshoot, firm settle.
const HYPR_BEZIER = 'cubic-bezier(0.05, 0.9, 0.1, 1.05)';
const MORPH_OPEN_MS = 440;
const MORPH_CLOSE_MS = 320;
const CLOSE_EASING = 'cubic-bezier(0.3, 0, 0.1, 1)';
const CONTENT_EASING = 'cubic-bezier(0.2, 0.8, 0.2, 1)';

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
 * Transform that makes an element laid out at `layout` visually occupy
 * `target` (transform-origin: top left). Transform-only = compositor-only.
 */
function rectToRect(target: DOMRect, layout: DOMRect): string {
  const dx = target.left - layout.left;
  const dy = target.top - layout.top;
  const sx = target.width / layout.width;
  const sy = target.height / layout.height;
  return `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`;
}

/**
 * Inert visual clone of the source card, pinned over it. It rides the same
 * morph as the dialog and cross-fades, so the card appears to physically
 * grow into the sheet instead of a second surface popping in on top.
 */
function createCardGhost(
  cardEl: HTMLElement,
  rect: DOMRect,
  host: HTMLElement,
): HTMLElement {
  const ghost = cardEl.cloneNode(true) as HTMLElement;
  const hostRect = host.getBoundingClientRect();
  ghost.removeAttribute('data-project-card-id');
  ghost.removeAttribute('data-morph-source');
  ghost.setAttribute('aria-hidden', 'true');
  ghost.inert = true;
  ghost.style.cssText = '';
  Object.assign(ghost.style, {
    position: 'absolute',
    left: `${rect.left - hostRect.left}px`,
    top: `${rect.top - hostRect.top}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    margin: '0',
    zIndex: '2',
    pointerEvents: 'none',
    transition: 'none',
    transformOrigin: '0 0',
    willChange: 'transform, opacity',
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
    let fromTransform: string | null = null;
    let fromContentOpacity: number | null = null;
    if (wasRunning) {
      const t = getComputedStyle(dialogEl).transform;
      fromTransform = t && t !== 'none' ? t : null;
      fromContentOpacity = Number(getComputedStyle(contentEl).opacity);
    }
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
        ? { duration: 90, easing: 'linear', fill: 'forwards' }
        : {
            duration: 200,
            delay: wasRunning ? 0 : MORPH_OPEN_MS * 0.55,
            easing: 'ease-out',
            fill: 'both',
          },
    );

    const modalRect = dialogEl.getBoundingClientRect();
    if (modalRect.width <= 0 || modalRect.height <= 0) return;

    const cardEl = getVisibleCard(activeProjectId);
    const cardRect = cardEl ? cardEl.getBoundingClientRect() : null;
    // Morphs map rect-to-rect from the top-left corner; pop-ins scale from centre.
    dialogEl.style.transformOrigin = cardEl ? '0 0' : '50% 50%';
    const track = (anim: Animation) => {
      animsRef.current.push(anim);
      return anim;
    };
    track(borderAnim);

    if (!isClosing) {
      if (cardEl && cardRect) {
        // Ghost must be cloned before the source card is hidden.
        const ghost = wasRunning ? null : createCardGhost(cardEl, cardRect, overlayEl);
        holdSourceCard(cardEl);

        track(
          dialogEl.animate(
            [
              { transform: fromTransform ?? rectToRect(cardRect, modalRect) },
              { transform: 'none' },
            ],
            { duration: MORPH_OPEN_MS, easing: HYPR_BEZIER },
          ),
        );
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
          track(
            ghost.animate(
              [{ transform: 'none' }, { transform: rectToRect(modalRect, cardRect) }],
              { duration: MORPH_OPEN_MS, easing: HYPR_BEZIER, fill: 'forwards' },
            ),
          );
          const fade = track(
            ghost.animate([{ opacity: 1 }, { opacity: 0 }], {
              duration: 130,
              delay: 20,
              easing: 'linear',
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

      // No visible source card (e.g. opened from the command palette).
      holdSourceCard(null);
      track(
        dialogEl.animate(
          [
            {
              opacity: fromTransform ? 1 : 0,
              transform: fromTransform ?? 'scale(0.8)',
            },
            { opacity: 1, transform: 'none' },
          ],
          { duration: MORPH_OPEN_MS, easing: HYPR_BEZIER },
        ),
      );
      return;
    }

    // Closing: neighbours re-tile immediately while the sheet shrinks home.
    setTiling(false);
    if (cardEl && cardRect) {
      const ghost = createCardGhost(cardEl, cardRect, overlayEl);
      ghost.style.opacity = '0';
      ghostRef.current = ghost;

      const shrink = track(
        dialogEl.animate(
          [
            { transform: fromTransform ?? 'none' },
            { transform: rectToRect(cardRect, modalRect) },
          ],
          { duration: MORPH_CLOSE_MS, easing: CLOSE_EASING, fill: 'forwards' },
        ),
      );
      track(
        contentEl.animate([{ opacity: fromContentOpacity ?? 1 }, { opacity: 0 }], {
          duration: 110,
          easing: 'ease-out',
          fill: 'forwards',
        }),
      );
      track(
        ghost.animate(
          [{ transform: rectToRect(modalRect, cardRect) }, { transform: 'none' }],
          { duration: MORPH_CLOSE_MS, easing: CLOSE_EASING, fill: 'forwards' },
        ),
      );
      track(
        ghost.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: 170,
          delay: 110,
          easing: 'linear',
          fill: 'both',
        }),
      );
      shrink.onfinish = () => {
        // Ghost sits pixel-identical on top, so the swap is invisible.
        if (sourceCardRef.current === cardEl) releaseSourceCard();
      };
      return;
    }

    releaseSourceCard();
    track(
      dialogEl.animate(
        [
          { opacity: 1, transform: fromTransform ?? 'none' },
          { opacity: 0, transform: 'scale(0.8)' },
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
        className={`bento-card modal-surface relative z-[1] flex max-h-full w-full max-w-2xl flex-col overflow-hidden will-change-transform ${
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

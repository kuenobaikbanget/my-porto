---
version: 1
slug: "src-components-bootsplash-tsx"
primary_target: "src/components/BootSplash.tsx"
related_targets: ["src/index.css","index.html"]
---

# Surface Brief: BootSplash

- **Scope & visitor mode:** Entry boot splash (`src/components/BootSplash.tsx`, `src/index.css`, `index.html`); **Experience** mode — immediately places visitors into Akbar (`kueno`)’s lived-in CachyOS Linux workbench before revealing `HeroBento`.
- **Audience, job & constraints:** Recruiters, engineering leads, and fellow developers arriving at `kueno.web.id`. Auto-advances smoothly on timer (~3.1s + ~520ms exit fade) with zero required key press; skips automatically under `prefers-reduced-motion: reduce`, deep hashes (`#projects`, etc.), or repeat in-tab visits; preserves both `dark` (`#170e1f`) and `light` (`#f3efe7`) themes from pixel zero.
- **Confirmed refinements:** Single-pane `konsole` terminal running `sudo pacman -Syu` (`ILoveCandy` bars, no `CAT.EXE` panel inside boot splash so the cat stays fresh in `HeroBento`), deadpan package names (`libbraincell`, `tuxedo-cat-kmod`, `sleep-debt-scheduler`, `kueno-session`), and automatic timer handoff (no manual `Enter` gate).

## Direction contract

THESIS: Replaces the isolated `#050506` Apple-style logo-plus-bar splash with a grounded CachyOS `sudo pacman -Syu` workbench console sitting directly on the portfolio’s `20px` dot-matrix deskmat, so boot feels like Akbar’s actual desktop waking up.

OWN-WORLD: Established `kueno` tactile hardware system — `.bento-card` housing, `.recessed-well` status badge, `--theme-terminal-*` Konsole window chrome, `--theme-canvas` (`#170e1f` / `#f3efe7`) dot grid, and Mint-to-Butter LED filament progress track.

STORY: Visitors immediately feel hands-on Arch/CachyOS personality and dry wit (`libbraincell`, `tuxedo-cat-kmod`, `sleep-debt-scheduler`, `kueno-session`) during a brisk ~3.1s upgrade stream before the Hyprland tiling reveal opens `HeroBento`.

FIRST VIEWPORT: Centered `bento-card` (`max-w-[610px]`) over the 20px dot-matrix deskmat; header pairs `LogoMark` + `kueno // tty1` with a recessed status pill (`CACHYOS // SYNC` → `READY`); body holds one Konsole window typing `sudo pacman -Syu`, syncing `cachyos-v3, extra`, upgrading 4 packages with `ILoveCandy` bars, and printing `Running post-transaction hooks... done`; footer shows `Total (x/4)` with Mint-to-Butter LED track. Auto-exits on timer into `HeroBento`.

FORM: Single-pane workbench console (`BootSplash` #4 from surface roll, seed key `768d98cf`).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

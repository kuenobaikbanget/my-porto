---
name: kueno — Akbar Dwi Maulana
description: Tactile double-shot mechanical keyboard hardware, CachyOS terminal chrome, and an interactive LED dot-matrix workbench across Plum Dark and Warm Cream Light themes.
colors:
  mint-primary: "#c6e3d1"
  mint-light-ink: "#166852"
  butter-secondary: "#f3e6a2"
  butter-light-ink: "#725209"
  pink-tertiary: "#eed2df"
  pink-light-ink: "#873258"
  sky-accent: "#cfe0f2"
  sky-light-ink: "#2d5582"
  plum-canvas: "#170e1f"
  plum-housing: "#22162e"
  plum-well: "#140c1c"
  plum-keycap: "#2b1d3a"
  plum-keycap-hover: "#342447"
  plum-keycap-active: "#36254a"
  plum-bevel: "#110a18"
  plum-border: "#3d2a54"
  plum-border-strong: "#493364"
  plum-border-hover: "#5b4078"
  plum-terminal-bar: "#1d1228"
  lavender-ink-primary: "#f3edf7"
  lavender-ink-muted: "#b9a7c9"
  lavender-ink-legend: "#ab92c1"
  cream-canvas: "#f3efe7"
  cream-housing: "#fbf8f3"
  cream-well: "#ebe4d9"
  cream-keycap: "#f7f3ec"
  cream-bevel: "#c5b9cf"
  cream-border: "#d5cadc"
  cream-terminal-bg: "#efe9f2"
  plum-ink-light: "#22162e"
  plum-ink-muted-light: "#4b3a5e"
  plum-ink-legend-light: "#66507d"
typography:
  display:
    fontFamily: "Space Grotesk, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(1.5rem, 4vw, 2.25rem)"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Space Grotesk, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(1.5rem, 3vw, 1.875rem)"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Space Grotesk, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Plus Jakarta Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(0.875rem, 1.5vw, 1rem)"
    fontWeight: 400
    lineHeight: 1.625
    letterSpacing: "normal"
  label:
    fontFamily: "JetBrains Mono, ui-monospace, SFMono-Regular, monospace"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.35
    letterSpacing: "0.01em"
rounded:
  led-cell: "4px"
  badge-sm: "6px"
  badge-md: "8px"
  keycap: "10px"
  switch-key: "11px"
  well: "12px"
  terminal: "14px"
  tray: "16px"
  housing: "18px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "20px"
  xl: "24px"
  section-y: "32px"
components:
  bento-card:
    backgroundColor: "{colors.plum-housing}"
    textColor: "{colors.lavender-ink-primary}"
    rounded: "{rounded.housing}"
    padding: "{spacing.xl}"
  boot-console:
    backgroundColor: "{colors.plum-housing}"
    textColor: "{colors.lavender-ink-primary}"
    rounded: "{rounded.housing}"
    padding: "{spacing.md}"
    width: "610px"
  recessed-well:
    backgroundColor: "{colors.plum-well}"
    textColor: "{colors.lavender-ink-legend}"
    typography: "{typography.label}"
    rounded: "{rounded.badge-md}"
    padding: "4px 10px"
  keycap-default:
    backgroundColor: "{colors.plum-keycap}"
    textColor: "{colors.lavender-ink-primary}"
    typography: "{typography.label}"
    rounded: "{rounded.keycap}"
    padding: "8px 14px"
    height: "40px"
  keycap-default-hover:
    backgroundColor: "{colors.plum-keycap-hover}"
  keycap-mint:
    backgroundColor: "{colors.mint-primary}"
    textColor: "{colors.plum-canvas}"
    typography: "{typography.label}"
    rounded: "{rounded.keycap}"
    padding: "8px 16px"
    height: "40px"
  keycap-butter:
    backgroundColor: "{colors.butter-secondary}"
    textColor: "{colors.plum-canvas}"
    typography: "{typography.label}"
    rounded: "{rounded.keycap}"
    padding: "6px 12px"
    height: "36px"
  terminal-window:
    backgroundColor: "{colors.plum-canvas}"
    textColor: "{colors.lavender-ink-primary}"
    typography: "{typography.label}"
    rounded: "{rounded.terminal}"
    padding: "12px 14px"
  input-terminal:
    backgroundColor: "{colors.plum-canvas}"
    textColor: "{colors.lavender-ink-primary}"
    typography: "{typography.label}"
    padding: "12px 16px"
  switch-rail:
    backgroundColor: "{colors.plum-well}"
    textColor: "{colors.lavender-ink-muted}"
    rounded: "{rounded.tray}"
    padding: "5px 7px 5px 5px"
  chip-accent:
    backgroundColor: "{colors.plum-well}"
    textColor: "{colors.sky-accent}"
    typography: "{typography.label}"
    rounded: "{rounded.badge-sm}"
    padding: "2px 8px"
---

# Design System: kueno — Akbar Dwi Maulana

## Overview

**Creative North Star: "The Custom Mechanical Workbench"**

This system translates a lived-in Linux desk setup and custom 65% mechanical keyboard bench directly into web UI. Every card sits like an anodized board housing on a `20px` dot-matrix deskmat (`#170e1f` in Dark mode, `#f3efe7` in Light mode), with interactive actions sculpted as double-shot keycaps that compress downward (`2px` Y-travel) against a solid lower bevel lip, recessed wells that sink status indicators and LED matrices into the chassis, and embedded Konsole and TTY terminal windows for boot diagnostics, command-palette execution, and the interactive `CAT.EXE` companion.

Depth is physical and axial rather than blurry or decorative. Surfaces step strictly along the vertical plane through nested border contrast, top-edge specular highlights, recessed inner shadows, and solid downward Y-axis skirts (`6px` on housings, `3px` on keycaps). The four pastel hardware accents—Mint (`#c6e3d1`), Butter (`#f3e6a2`), Pink (`#eed2df`), and Sky (`#cfe0f2`)—provide semantic keycap legends and LED filament telemetry in Dark mode, and shift to high-contrast ink equivalents in Light mode so legibility holds across both polarities.

Confirmed rejections: generic glossy SaaS cards with soft ambient elevation at rest, ungrounded `#050506` neutral black splash screens disconnected from the deskmat, and stretching or recoloring the geometric Tuxedo Head mark outside its brand palette. Motion mirrors Linux tiling window managers and mechanical switches: crisp spring-damped reveals (`380ms–520ms` cubic-bezier curves), directional radial View Transitions for theme switching, and immediate bypasses when reduced motion is preferred.

**Key Characteristics:**
- Tactile keyboard chassis hierarchy: dot-matrix deskmat canvas, stepped bento housings, sunken recessed wells, and pressable double-shot keycaps.
- Dual-polarity Plum Dark (`#170e1f`) and Warm Cream Light (`#f3efe7`) theme parity established before first paint.
- Three-voice technical typography pairing geometric Space Grotesk display headings, Plus Jakarta Sans prose, and JetBrains Mono hardware and terminal legends.
- Embedded Linux terminal surfaces (`BootSplash` `tty1 · linux · /dev/console`, `~/cmd.tty`, `~/cat.tty`) with consistent traffic-light dots and Mint-to-Butter LED progress filaments.
- Deterministic reduced-motion fallbacks that disable animations and skip timed boot gating while preserving full layout contrast.

## Colors

A deep plum-and-lavender dark chassis paired with an unbleached warm cream light theme, punctuated by four pastel legend accents tuned per theme polarity.

### Primary
- **Mint Primary** (`#c6e3d1`): Primary CTA keycaps, active completion indicators, terminal prompt glyphs (`❯`, `::`), peak LED matrix ignition, and the origin stop of progress filaments. Light theme shifts foreground Mint ink to **Deep Mint Ink** (`#166852`) and Mint keycap surfaces to `#bfe2cf` with `#132922` ink.

### Secondary
- **Butter Secondary** (`#f3e6a2`): Active filter keycaps, active section highlight on the vertical switch rail, in-progress terminal telemetry (`SYNC`, `-SYU`, active candy bar), GPA badge highlights, and pointer-ripple tint on the LED deskmat. Light theme shifts foreground Butter ink to **Ochre Ink** (`#725209`) on `#f3e4a4` keycap surfaces with `#291e06` ink.

### Tertiary
- **Pink Tertiary** (`#eed2df`): Handle accent (`@kueno`) in the top bar, institutional highlights, first traffic-light window dot, and security-category legends; shifts to **Deep Rose Ink** (`#873258`) in Light mode.
- **Sky Accent** (`#cfe0f2`): Terminal user/host prompt (`kueno@cachyos`), command output lines, Linux/networking category legends, and stack tags; shifts to **Slate Blue Ink** (`#2d5582`) in Light mode.

### Neutral
- **Plum Canvas** (`#170e1f`): Root deskmat backdrop, dark embedded terminal background, and inverted dark ink inside Mint/Butter keycaps.
- **Plum Housing** (`#22162e`): Elevated bento board and boot console card chassis.
- **Plum Well** (`#140c1c`): Recessed LED matrix wells, status pill wells, filter trays, and terminal footers.
- **Plum Keycap** (`#2b1d3a`): Default keycap surface, hover tooltips, and `CAT.EXE` speech bubbles, stepping to **Plum Keycap Hover** (`#342447`) and **Plum Keycap Active** (`#36254a`).
- **Plum Bevel & Borders** (`#110a18` bevel, `#3d2a54` border, `#493364` strong border, `#5b4078` hover border, `#1d1228` terminal titlebar): Structural chassis edges, downward Y-axis skirts, and Konsole chrome bars.
- **Lavender Ink Scale** (`#f3edf7` primary, `#b9a7c9` muted, `#ab92c1` legend): Three-tier text contrast hierarchy across headings, prose, and recessed monospace legends.
- **Warm Cream Light Stack** (`#f3efe7` canvas, `#fbf8f3` housing, `#ebe4d9` well, `#f7f3ec` keycap, `#c5b9cf` bevel, `#d5cadc` border, `#efe9f2` terminal background, with `#22162e` primary / `#4b3a5e` muted / `#66507d` legend plum inks): Mirrors every elevation step in Light mode while darkening all four accent inks for accessible contrast on warm cream.

### Named Rules
**The Polarity-Safe Accent Rule.** Pastel hexes (`#c6e3d1`, `#f3e6a2`, `#eed2df`, `#cfe0f2`) serve as foreground accents only on dark plum surfaces; Light mode must swap to the dark ink accent tokens (`#166852`, `#725209`, `#873258`, `#2d5582`) rather than rendering low-contrast pastels on `#fbf8f3` or `#f3efe7`.
**The Theme-Aware Deskmat Rule.** Startup and overlay surfaces (including `BootSplash` and pre-hydration critical styles in `index.html`) must bind directly to the active canvas (`#170e1f` dark / `#f3efe7` light) and `20px` dot-grid tokens, never an isolated neutral black backdrop.
**The Tuxedo Mark Legibility Rule.** The geometric Tuxedo Head mark inherits `currentColor` (light ink `#f3edf7` on dark surfaces, dark ink `#170e1f` or `#22162e` on light surfaces) and must never be placed on busy imagery without a solid tile or recolored outside the five brand tokens.

## Typography

**Display Font:** `Space Grotesk` (with `ui-sans-serif, system-ui, sans-serif`)
**Body Font:** `Plus Jakarta Sans` (with `ui-sans-serif, system-ui, sans-serif`)
**Label/Mono Font:** `JetBrains Mono` (with `ui-monospace, SFMono-Regular, monospace`)

**Character:** Geometric, engineered clarity for headings (`Space Grotesk`) paired with legible humanist prose (`Plus Jakarta Sans`) and crisp tabular monospace (`JetBrains Mono`) for keycap legends, timestamps, and live terminal streams.

### Hierarchy
- **Display** (`700`, `1.5rem` mobile / `2.25rem` desktop (`24px` to `36px`), `line-height: 1.15`, `letter-spacing: -0.02em`): Primary hero identity heading (`h1` in `HeroBento`).
- **Headline** (`700`, `1.5rem` mobile / `1.875rem` desktop (`24px` to `30px`), `line-height: 1.2`, `letter-spacing: -0.02em`): Major portfolio section headings (`h2` in `SectionHeader` and `ContactFooter`).
- **Title** (`700`, `1.125rem` (`18px`), `line-height: 1.4`, `letter-spacing: -0.02em`): Project, experience, education, and activity card titles (`h3`), plus the `15px` `kueno` header lockup label in `BootSplash`.
- **Body** (`400` / `600` emphasis, `0.875rem` mobile / `1rem` desktop (`14px` to `16px`) for hero lead and `0.75rem`–`0.875rem` (`12px`–`14px`) inside cards, `line-height: 1.625`): Summary copy and bulleted engineering notes, constrained to `672px` or `576px` max line width.
- **Label** (`500` default / `600` active CTA and terminal headers, `0.75rem` (`12px`) down to `0.6875rem` (`11px`) on micro-badges, `line-height: 1.35`): Keycaps, recessed status pills, category chips, timestamps, and terminal output rows.

### Named Rules
**The Tabular Telemetry Rule.** Numeric counters, GPAs, percentage progress (`Total (x/4)`, `pct%`), dates, and sound-test durations must apply tabular figures (`tabular-nums`) in `JetBrains Mono` so dynamic updates never jitter horizontal layout.
**The Monospace Boundary Rule.** Reserve `JetBrains Mono` for interactive keycaps, terminal windows, timestamps, status pills, and technical tags; never set multi-sentence narrative descriptions in monospace.

## Layout

Content lives inside a centered `1152px` maximum-width container over an edge-to-edge `20px × 20px` radial dot-matrix deskmat. Horizontal page padding scales from `16px` on mobile to `24px` on `640px+` viewports, with an explicit `80px` right clearance between `768px` and `1279px` so bento cards never collide with the fixed right-edge vertical switch rail before returning to `24px` at `1280px+`.

Major sections stack vertically with `32px` mobile and `40px` desktop vertical padding. Multi-tile sections compose responsive 12-column or 3-column bento grids with a uniform `16px` gutter: the hero section splits `8 / 4` columns at `1024px+` between identity and `CAT.EXE`, the projects section arranges three equal cards across at `1024px+`, and the experience section pairs a two-column experience grid (`8` columns) beside an education card (`4` columns).

Full-viewport overlays (`BootSplash`, `CommandPalette`, `ProjectSpecModal`) lock or mark background content inert during presentation (`overflow: hidden` during active boot, plus `inert` and `aria-hidden` on the main shell in `App.tsx`) and center or top-inset single-column panels (`610px` max width for `BootSplash`, `672px` max width for `CommandPalette`) with `12px` mobile and `24px` desktop outer padding.

### Named Rules
**The Bento Gutter Rhythm Rule.** Adjacent bento cards across every grid share a consistent `16px` gutter and `20px` mobile / `24px` desktop (`28px` in the hero identity card) interior padding.
**The Switch-Rail Clearance Rule.** On viewports between `768px` and `1279px` where the fixed right-edge vertical switch rail is visible, main content containers must reserve `80px` right padding to prevent rail overlap.

## Elevation & Depth

This system uses **axial tactile bevels and recessed wells**, not soft ambient shadows at rest. Surfaces convey three physical depth tiers relative to the deskmat canvas: sunken wells sit below the housing plane via dark top inner shadows, bento housings rise `6px` above the deskmat on a crisp solid lower bevel lip, and mechanical keycaps sit `3px` proud of their socket until pressed down `2px` on actuation.

Soft blurred shadows are strictly withheld from resting grid cards and reserved exclusively for detached floating surfaces: email action popovers, the floating vertical switch rail, hover tooltips, command palette modal surfaces, and the centered `BootSplash` workbench console hovering above the full-screen boot deskmat.

### Shadow Vocabulary
- **Housing Bevel** (`box-shadow: inset 0 1px 0 rgba(243, 237, 247, 0.05), 0 6px 0 #110a18`): Standard resting bento card chassis depth (`#c5b9cf` bevel in Light mode).
- **Keycap Bevel (Rest)** (`box-shadow: inset 0 1px 0 rgba(243, 237, 247, 0.09), 0 3px 0 #110a18`): Default keycap elevation (with `#7fa790` / `#6da085` bevels on Mint keycaps and `#9f925a` / `#a69145` bevels on Butter keycaps).
- **Keycap Bevel (Pressed / Active)** (`box-shadow: inset 0 1px 0 rgba(243, 237, 247, 0.05), 0 1px 0 #110a18; transform: translateY(2px)`): Mechanical switch bottom-out state on active press.
- **Recessed Well** (`box-shadow: inset 0 2px 4px rgba(0, 0, 0, 0.45)`): Sunken cavity for status pills, icon sockets, and LED trays, deepening to `inset 0 2px 6px rgba(0, 0, 0, 0.5)` inside terminal frames.
- **Floating Console / Popover Elevation** (`box-shadow: inset 0 1px 0 rgba(243, 237, 247, 0.05), 0 6px 0 #110a18, 0 22px 48px rgba(9, 5, 14, 0.65)` on the boot console; `0 8px 0 #110a18, 0 14px 28px rgba(9, 5, 14, 0.65)` on popovers): Anchored solid bevel lip paired with deep ambient shadow for detached floating layers.
- **LED Peak Glow** (`box-shadow: 0 0 6px rgba(198, 227, 209, 0.48)` dark / `0 0 6px rgba(22, 104, 82, 0.25)` light): Emissive status bloom restricted to peak-intensity LED cells and active audio playheads.

### Named Rules
**The Bevel-Over-Blur Rule.** Resting cards and keycaps establish depth exclusively with `1px` top specular inset highlights and solid Y-axis bevel shadows (`6px` housing, `3px` keycap); multi-pixel blurred drop shadows appear only on floating modals, popovers, tooltips, the floating switch rail, and the centered boot console.
**The Mechanical Travel Rule.** Actuating any keycap translates downward strictly along the Y axis (`translateY(2px)`) while subtracting `2px` from its bottom bevel shadow (`3px` to `1px`) in `90ms cubic-bezier(0.2, 0.8, 0.2, 1)`, keeping the visual bottom edge planted like a real switch stem.

## Shapes

Form geometry steps concentrically inward from rounded board housings to crisp internal sockets and pill filaments. Outer bento card housings use an `18px` corner radius with `1px` crisp perimeter strokes (`#3d2a54` dark / `#d5cadc` light, brightening on hover). Embedded filter trays, floating switch-rail docks, and the `CAT.EXE` terminal step down to `16px`, while the `BootSplash` Konsole terminal pane uses `14px` inside its compact `14px–16px` bezel padding.

Recessed icon sockets, GPA pills, and audio waveform containers take `12px`; switch-rail keys take `11px`; tactile keycap buttons take `10px`; small tooltips and status badges use `8px`; inline stack chips take `6px`; LED contribution cells use `4px`; and indicator dots, Konsole traffic lights, and filament tracks use full `9999px` pills.

The signature brand mark (`LogoMark`, derived from `public/logo/kueno-symbol.svg`) is a solid geometric tuxedo cat silhouette with a keycap-square jaw, square eyes, and triangular nose (`256 × 256` coordinate grid), always rendered with at least `10%` clear space around all sides.

### Named Rules
**The Concentric Nesting Rule.** Child containers nested inside an `18px` bento housing must step down in corner radius (`16px` or `14px` for terminal panes and trays, `12px` for icon sockets, `10px` for keycaps, `6px`–`8px` for badges) so borders never appear tighter outside than inside.
**The Clean Silhouette Rule.** Never clip, stretch, drop-shadow, rotate, or outline the `kueno` Tuxedo Head SVG mark, and always keep the `kueno` wordmark lowercase without added tracking.

## Components

Every interactive unit reads like physical keyboard or terminal hardware—snappy actuation on keycaps, calm recessed framing for read-only metadata, and authentic window chrome for embedded consoles.

### Buttons
Mechanical double-shot keycap buttons and links with tactile `3px` bottom skirt and `2px` downward press travel.
- **Shape:** Squircle keycap (`10px` radius), `1px` strong perimeter stroke, `1px` inset top highlight, and `3px` solid bottom bevel.
- **Primary:** Mint Keycap with `--theme-keycap-mint-bg` (`#c6e3d1` dark / `#bfe2cf` light), high-contrast dark ink (`#170e1f` / `#132922`), `600` weight `JetBrains Mono`, `40px` desktop / `44px` mobile minimum height, and `8px 16px` padding.
- **Hover / Focus:** Default keycaps brighten background to `#342447` (dark) / `#efe8dc` (light) and border to legend ink; active press compresses downward `2px` with `1px` bottom bevel; keyboard focus draws a `2px` solid Mint outline at `2px` offset (or primary ink at `3px` offset on Mint and Butter variants).
- **Secondary / Active Filter:** Default plum/cream keycaps (`#2b1d3a` dark / `#f7f3ec` light) handle secondary actions and `40px`–`44px` square social keys; Butter Keycaps (`#f3e6a2` dark / `#f3e4a4` light) highlight active category filter tabs.

### Chips
Compact status badges, focus pills, and tech stack tags anchored inside housings or terminals.
- **Style:** Tech stack tags use `6px` radius, recessed well fill, `1px` border, `2px 8px` padding, and `11px` `JetBrains Mono`. Category and period badges use `8px` radius, `4px 10px` padding, and translucent accent fills/borders paired with a `6px` solid status dot.
- **State:** Informational chips remain static; interactive novelty keycap tabs mount `8px`-radius tooltip popovers revealed on focus and pointer hover.

### Cards / Containers
Tactile board housings and sunken instrument bays.
- **Corner Style:** `18px` outer radius on bento cards; `12px` on icon sockets and status wells; `16px` on recessed filter trays and the `CAT.EXE` terminal.
- **Background:** Plum or Warm Cream housing surface (`#22162e` dark / `#fbf8f3` light) on cards; recessed well surface (`#140c1c` dark / `#ebe4d9` light) inside sunken bays.
- **Shadow Strategy:** `1px` top inset highlight plus `6px` downward bevel lip on cards; `inset 0 2px 4px` shadow on wells. Project cards compress `4px` downward on press while sibling cards scale subtly (`0.955`) when a spec modal opens.
- **Border:** `1px` perimeter stroke brightening on card hover; animated Mint-Sky-Pink gradient perimeter mask on active morphing project spec sheets.
- **Internal Padding:** `20px` mobile and `24px` desktop (`28px` on the hero identity card); `14px` mobile and `16px` desktop on the `BootSplash` console.

### Inputs / Fields
Monospace command prompts and keyboard-accessible scrubbers.
- **Style:** Command palette input sits inside a full-width dark/cream terminal bay (`12px 16px` padding) prefixed by a Mint `>` prompt (`14px` `JetBrains Mono`), transparent input field, primary ink text, and legend-ink placeholder. Sound-test scrubbers overlay an invisible native range control atop a `34px`-tall, `8px`-radius CAVA bar spectrum and `2px` Mint-to-Butter progress track.
- **Focus:** Command palette input relies on modal focus trapping without inner border clutter; range scrubbers surface a `2px` Mint focus outline at `2px` offset around the waveform container.

### Navigation
Dual-surface sticky header bar and desktop right-edge vertical switch rail.
- **Style & States:** Sticky `64px`-minimum top bar (`1px` bottom border over a translucent `backdrop-blur` backdrop) carries three keycap controls: brand lockup (`LogoMark` + `@kueno`), radial-wipe theme toggle (`Light` / `Dark` with actuation icon tilt), and `⌘K` Command Palette trigger (plus a mobile grid drawer below `768px`). At `768px+`, the fixed right-edge vertical switch rail (`16px` radius recessed dock, `5px 7px 5px 5px` padding) houses `38px × 38px` magnetic switch keys, a spring-damped active stabilizer pill with Butter LED pip, a `2px` vertical scroll filament (Mint-to-Butter gradient), and left-anchored tooltips.

### BootSplash Workbench Console
Signature full-screen kernel-init console that bridges initial page load directly into the portfolio's deskmat and Hyprland tile reveal.
- **Shell & Placement:** Centered `610px`-max bento console (`14px–16px` padding, `12px` vertical gap) floating over the `20px` dot-matrix deskmat with a subtle radial Mint/Butter spotlight. Enters in `380ms cubic-bezier(0.16, 1, 0.3, 1)`, streams for `3100ms`, and exits via a `420ms` `1 -> 1.03` scale dissolve and `520ms` backdrop fade into the hero reveal. Skips immediately when reduced motion is preferred, on deep links, or on repeat in-tab visits.
- **Header & Status Bezel:** Left side pairs `LogoMark` (`20px`) + lowercase `kueno` (`15px` bold `Space Grotesk`) + `// tty1`; right side renders a recessed status pill (`KERNEL // POST` -> `KERNEL // BOOT` -> `INIT // START` -> `SESSION // READY`) with a pulsing `6px` dot shifting from Butter to steady Mint on completion.
- **TTY Boot Log:** Embedded `14px`-radius terminal pane with a `32px`-tall titlebar (three `8px` Pink/Butter/Mint window dots, title `tty1 · linux · /dev/console` then `tty1 · systemd · graphical.target`). A fixed-height log scrolls kernel `dmesg` stamps into systemd `[  OK  ]` lines for `/sbin/init`, KWin Wayland, Plasma, Krohnkite, and `graphical.target`, with a Mint block cursor on the live line.
- **Footer Filament:** `boot (x/13)` tabular counter flanking a `5px`-tall recessed pill track filled by a Mint-to-Butter gradient bar, paired with a live status line and a tag that shifts from `linux-cachyos · tty1` to `plasma · wayland`.

### Interactive Terminal & LED Matrix
Signature workbench widgets embedded inside the hero and activity sections.
- **CAT.EXE Terminal (`TuxedoCatWidget`):** `16px`-radius clickable terminal (`~/cat.tty`) using the shared terminal chrome tokens, four-line ASCII frames in fixed `18`-column width, state-colored speech bubbles (`sleepy` -> `meow` -> `alert` -> `annoyed` -> `angry`), and CSS hop/shake reactions.
- **GitHub LED Matrix (`ActivityStatusBento`):** 52-week (22-week mobile) `7`-row grid of `4px`-radius LED cells inside a recessed tray cycling across five quantized Mint luminance steps, with a POST diagnostic sweep while loading and staggered ignition waves once resolved.

## Do's and Don'ts

### Do:
- **Do** use bento card housings (`18px` radius, `1px` perimeter stroke, `6px` solid bottom bevel) for primary content modules and recessed wells (`inset 0 2px 4px` inner shadow) for sunken status badges, icon sockets, and LED trays.
- **Do** keep all theme-reactive colors bound to `--theme-*` CSS custom properties so both Dark (`#170e1f`) and Light (`#f3efe7`) polarities render faithfully from first paint.
- **Do** match keycap height to accessible touch targets (`44px` minimum height on mobile, `36px–40px` on desktop) and pair active presses with `2px` downward Y-travel and bevel compression (`3px` to `1px`).
- **Do** drive embedded terminal windows (`BootSplash`, `TuxedoCatWidget`, `CommandPalette`) with the shared terminal background, titlebar, footer, and border tokens plus the three `8px–10px` Pink/Butter/Mint window dots.
- **Do** wrap dynamic progress tracks (boot filament, scroll rail filament, sound-test progress bar) in Mint-to-Butter gradients and disable or bypass animations under `prefers-reduced-motion: reduce`.

### Don't:
- **Don't** introduce blurred ambient drop shadows onto resting grid cards or keycaps; reserve blurred elevation shadows for floating modals, popovers, tooltips, the vertical switch rail, and the centered boot console.
- **Don't** render pastel dark-mode hexes (`#c6e3d1`, `#f3e6a2`, `#eed2df`, `#cfe0f2`) as text or dots on Light surfaces (`#fbf8f3`, `#f3efe7`); always resolve through `--theme-accent-*` semantic tokens so Light mode switches to high-contrast dark inks.
- **Don't** isolate full-screen states (such as startup splash or modal overlays) onto neutral `#050506` or pure `#000000` canvases detached from the `20px` dot-matrix deskmat.
- **Don't** place the full inner-ear-hole master Tuxedo Head SVG inside slots smaller than `32px` on new surfaces—use `kueno-symbol-small.svg` below `32px`, keep the `kueno` wordmark lowercase, and never add gradients, drop shadows, or unapproved colors to the mark.
- **Don't** set multi-sentence narrative copy in `JetBrains Mono` or replace `Space Grotesk` and `Plus Jakarta Sans` with system fallback display faces.

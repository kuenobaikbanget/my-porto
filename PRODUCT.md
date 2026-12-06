# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Recruiters, engineering leads, and fellow builders evaluating Akbar Dwi Maulana (`kueno`) for Linux/networking operations, IT support, IoT/embedded hardware, and practical software engineering roles or collaborations.

## Product Purpose

Personal engineering portfolio (`kueno.web.id`) that introduces Akbar Dwi Maulana's work across IoT/embedded systems, Linux & network administration, and practical software (`opspilot`, `FinNote`, `Aero FIK Project`) while reflecting hands-on hardware and Linux desktop craft.

## Positioning

Combines verifiable student/intern infrastructure and hardware projects with a lived-in Linux desktop and custom mechanical-keyboard workbench identity, rather than a generic resume template.

## Operating Context

- Single-page React + Vite + TypeScript + Tailwind CSS portfolio deployed at `https://kueno.web.id/`.
- Opens with an entry/boot splash screen (`BootSplash`) before revealing the main portfolio (`HeroBento` -> `ActivityStatusBento` -> `ProjectsBento` -> `ExperienceBento` -> `TechStackBento` -> `HobbiesBento` -> `ContactFooter`).
- Existing `index.html` script sets initial theme (`dark` / `light` via `localStorage['kueno-theme']`), skips the boot splash when deep-linked (`#projects`, etc.) or `prefers-reduced-motion: reduce`, and coordinates the reveal transition via `IntroContext` (`boot` -> `reveal` -> `done`).

## Capabilities and Constraints

- Responsive web app supporting dark and light themes, keyboard navigation, and `prefers-reduced-motion: reduce`.
- Any replacement boot/landing screen must respect `prefers-reduced-motion`, support both `dark` and `light` themes, avoid trapping visitors behind unskippable delays, and hand off cleanly into the existing Hyprland-style reveal (`HeroBento` + `Navbar`).
- Entry screen prioritizes craft & personality (Linux desktop, hardware workbench, interactive terminal feel) ahead of the main profile bento sections.

## Brand Commitments

- Identity & handle: Akbar Dwi Maulana (`kueno`, `@kuenobaikbanget`).
- Signature marks & companions: geometric tuxedo cat symbol (`LogoMark`, `public/logo/kueno-symbol*.svg`, `logo/BRAND-GUIDELINES.md`) and interactive `CAT.EXE` terminal companion (`TuxedoCatWidget`).
- Preserve the existing portfolio visual system (tactile double-shot keycap surfaces, plum dark / warm cream light themes, LED dot-matrix canvas, and typography in `src/index.css`) while replacing the composition and structure of `BootSplash`.

## Evidence on Hand

- Profile & credentials: `src/data/profile.ts`, `src/data/experience.ts`, `public/llms.txt` (UPN "Veteran" Jakarta Information Systems, GPA 3.87 / 4.00, IT Support Intern @ PT Kalapa Technology Putera).
- Projects & hardware bench assets: `src/data/projects.ts` (`opspilot`, `FinNote`, `Aero FIK Project`), `src/data/hobbies.ts` (`Portal65`, `FakeKL`, CachyOS Plasma 6 + Krohnkite + `rmpc`/`cava`, sound test audio, photography in `src/assets/images/`).
- Brand marks & typography: `logo/BRAND-GUIDELINES.md`, `public/logo/`, `Space Grotesk`, `Plus Jakarta Sans`, `JetBrains Mono`, `ascii-reveal`.

## Product Principles

- Let lived-in craft lead before formal credentials: the opening experience should feel built by someone who actually lives in Linux terminals, networks, and custom keyboards.
- Never sacrifice usability or accessibility for spectacle: respect reduced-motion preferences, keep entry transitions brisk or immediately actionable/skippable, and preserve keyboard/screen-reader accessibility.
- Stay truthful to real hardware, OS, and project artifacts on hand; never invent metrics, systems, or claims.

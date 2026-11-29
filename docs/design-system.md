# Universal Voice-First Editorial Design System (`design.md`)

*   **Author:** harshadd-ops
*   **Status:** Proposed
*   **Date:** 2026-11-29
*   **Verified Source Codebase:** `D:\Hackathons\wisprflow_hackathon` (`dealdesk-live`)

--------------------------------------------------------------------------------

## 0. Scope, Portability & Brand Safety

This specification captures every visual token, typographic rule, surface treatment, layout grid, scroll physics hook, GSAP choreography timeline, CSS micro-interaction, pointer/keyboard modality rule, voice-burst detector, inline SVG/DOM visual, interactive component blueprint, responsive breakpoint, accessibility contract, reduced-motion fallback, and print/PDF rule verified in the shipped source code of `D:\Hackathons\wisprflow_hackathon`.

Every rule is decoupled from sales-proposal business logic so you can drop this file into any web project and reproduce the exact look, feel, and motion language.

### Three-Layer Architecture

```text
┌─────────────────────────────────────────────────────────────────────────────┐
│  LAYER 1 — UNIVERSAL FOUNDATION (Install in every adopting project)         │
│  • Fonts: EB Garamond (serif) · Figtree (sans) · JetBrains Mono (mono)      │
│  • Surfaces: --lumen (#ffffeb) → --panel (#f2f1dd) → --white (#ffffff)      │
│              --vast (#1a1a1a) · --fathom (#034f46) · --band (#f2f0dc)       │
│  • Accents: --glow (#ffa946) · --dawn (#f0d7ff) · --signal (#ffbcf2)        │
│             --flare (#ff6c4c) · --pulse (#7f1c34) · --focus (#2d62ff)       │
│  • Motion Engine: Lenis (lerp 0.1) ──► gsap.ticker (single RAF clock)       │
│                   GSAP 3.15 (ScrollTrigger, SplitText, DrawSVG, Flip)       │
│  • Modality & Voice: html[data-input="pointer"|"keyboard"] + burstTracker   │
└──────────────────────────────────────┬──────────────────────────────────────┘
                                       │ consumes tokens, hooks & primitives
                                       ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│  LAYER 2 — ADOPTABLE COMPONENT & MOTION BLUEPRINTS (Pick & position freely) │
│  • Chrome: FloatingNav + Wordmark · AppBar (segmented mode toggle) · Footer │
│  • Editorial Motion: HeroStrip (SplitText + DrawSVG strike) · Ribbon        │
│    (dual SVG textPath loop + StatusChip) · HowItWorks (pinned 3-step +      │
│    DrawSVG band) · FooterCTA (useScrollCorners + SplitText)                 │
│  • Voice Interaction: CommandPill (6 states, 3 variants) · Waveform ·       │
│    SampleChips (ghost-clone flight) · DiffChips (6s auto-dismiss) · Guide · │
│    LiveConsole (Document Picture-in-Picture portal)                         │
│  • Workspace & Feedback: Warm-Fill Board & Selectable Cards (FLIP + arc) ·  │
│    Editable · CountUp (--signal flash) · Timeline (.hatch bars) · Sticky    │
│    SummaryPanel & Meter (12-square confetti) · HistoryPanel · ShareDrawer · │
│    Library Grid + Inline Form · Chat-Style Faq                              │
└──────────────────────────────────────┬──────────────────────────────────────┘
                                       │ strictly isolated (opt-in only)
                                       ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│  FENCED ANNEX — UNBUILT / PARTIAL REFERENCE ARTIFACTS (DO NOT AUTO-BUILD)   │
│  • Unused CSS @keyframes marquee · Registered-but-unused MotionPathPlugin   │
│  • Legacy spec 3D cylindrical wave deck & SplitText burst char reveal       │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Verified Reality Check (Cursor Effects & Assets)

1.  **Zero cursor-following or magnetic-pointer physics exist in the shipped codebase.** There is no custom cursor, cursor trail, magnetic button attraction, or mouse-coordinate parallax anywhere in `D:\Hackathons\wisprflow_hackathon`. Pointer events do exactly two things: toggle `html[data-input="pointer"]` so mouse clicks do not trigger keyboard focus rings on the always-focused command pill, and record whether a click occurred inside the interactive workspace (`#desk`, `[data-pill]`, `[data-console]`) within the last `600ms` so blur refocus works for mouse clicks without hijacking keyboard `Tab`.
2.  **Zero static image, video, audio, Lottie, icon-pack, or local font files exist.** `public/` contains only `.gitkeep` (plus `app/favicon.ico`). No icon package (`lucide-react`, Heroicons, etc.) is installed. Every graphic is built from 3 inline SVGs, CSS primitives, DOM bars/squares, or plain Unicode glyphs (`✓`, `↶`, `↷`, `⏎`, `→`, `◷`, `⊞`, `←`, `?`, `−`).
3.  **Brand & license boundary.** Only open-source SIL OFL fonts (`EB Garamond`, `Figtree`, `JetBrains Mono`) and original CSS/GSAP/SVG/DOM implementations belong in downstream projects. Never copy third-party trademarks, logos, wordmarks, copyrighted media, marketing copy, or external Webflow scripts.

--------------------------------------------------------------------------------

## 1. Runtime Stack & Font Loading (Layer 1)

### 1.1 Verified Dependencies

| Layer | Package | Version | Role |
|---|---|---|---|
| Framework | `next` / `react` / `react-dom` | `16.4.2` / `19.3.0` | App Router, `next/font/google`, `createPortal`, `useSyncExternalStore` |
| Styling | `tailwindcss` + `@tailwindcss/turbopack` | `^4` | `@import "tailwindcss"`, `@theme inline` token binding. `next.config.ts` must set `turbopack.rules["*.css"] = { loaders: ["@tailwindcss/turbopack"], as: "*.css" }` |
| Motion | `gsap` + `@gsap/react` | `^3.15.0` / `^2.1.2` | Timelines, `ScrollTrigger`, `SplitText`, `DrawSVGPlugin`, `Flip`, `useGSAP` |
| Smooth Scroll | `lenis` | `^1.3.27` | Inertia scrolling driven by `gsap.ticker` |
| Undo/State (optional) | `zustand` + `zundo` | `^5.0.15` / `^2.3.0` | Optional state & temporal undo/redo (`limit: 50`) driving FLIP beats |
| Icon / Media Packs | None | — | Intentionally omitted |

### 1.2 Google Fonts Configuration (`app/layout.tsx`)

Load all three SIL OFL fonts with `display: "swap"` and attach all three `.variable` classes to `<html>` so both the primary document and cloned Document Picture-in-Picture windows inherit the same font variables:

| Role | Family | Weights / Styles | CSS Variable | Fallback Stack |
|---|---|---|---|---|
| Display / Headings | `EB_Garamond` | `["400", "500"]`, `["normal", "italic"]` | `--font-eb-garamond` → `--font-serif` | `"EB Garamond", Georgia, serif` |
| UI / Body / Numbers | `Figtree` | `["400", "500", "600", "700"]` | `--font-figtree` → `--font-sans` | `Figtree, system-ui, sans-serif` |
| Logs / Keys / Meta | `JetBrains_Mono` | `["500"]` | `--font-jetbrains` → `--font-mono` | `"JetBrains Mono", ui-monospace, monospace` |

```tsx
// app/layout.tsx (Next.js App Router)
import { EB_Garamond, Figtree, JetBrains_Mono } from "next/font/google";

const serif = EB_Garamond({ subsets: ["latin"], weight: ["400", "500"], style: ["normal", "italic"], variable: "--font-eb-garamond", display: "swap" });
const sans  = Figtree({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-figtree", display: "swap" });
const mono  = JetBrains_Mono({ subsets: ["latin"], weight: ["500"], variable: "--font-jetbrains", display: "swap" });

// Apply on <html>: className={`${serif.variable} ${sans.variable} ${mono.variable}`}
```

> **Non-Latin Script Note:** The reference app loads `subsets: ["latin"]` only. Projects rendering non-Latin scripts (for example Devanagari/Indic UI copy) should load a paired serif/sans Google Font with matching weights and append it before the generic fallback in `@theme inline`.

--------------------------------------------------------------------------------

## 2. Design Tokens & Surface Philosophy (Layer 1)

### 2.1 Surface Philosophy

**Paper, ink, warm fills, and one voice accent.** Content regions group with warm surface fills (`--panel` `#f2f1dd`) sitting on cream paper (`--lumen` `#ffffeb`), rather than wrapping every box in dark outlines. Nested sub-cards inside `--panel` step back to `--lumen` (`#ffffeb`). Reserve `2px` borders for interactive affordances, buttons, navigation bars, form fields, and selected states.

### 2.2 Complete Token Reference (`app/globals.css`)

| Token | Value | Tailwind `@theme` Key | Role |
|---|---|---|---|
| `--lumen` | `#ffffeb` | `--color-lumen` | Primary cream paper page background; nested card background inside `--panel`; text on dark surfaces |
| `--lumen-dark` | `#e4e4d0` | `--color-lumen-dark` | Nav border, ghost button border, dividers, track fills, FAQ outer shell, `.kbd` border/shadow, form input border |
| `--panel` | `#f2f1dd` | `--color-panel` | Warm surface fill for workspace boards, sticky summary panels, library cards, sample chips, active guide step |
| `--band` | `#f2f0dc` | `--color-band` | Low-contrast decorative background SVG path (`120px` stroke) |
| `--vast` | `#1a1a1a` | `--color-vast` | Primary ink text, primary buttons, command pill inner body, dark mock stage, right history drawer, committed timeline bars |
| `--white` | `#ffffff` | — | Form inputs, cover-message textarea, FAQ answer bubble, active segmented tab, `.kbd` keycap, link preview card |
| `--dawn` | `#f0d7ff` | `--color-dawn` | Default `.btn` fill, `::selection` highlight, diff chips, read-only banner, confetti square A |
| `--glow` | `#ffa946` | `--color-glow` | Voice accent: command pill halo, active waveform orb, `.btn--glow`, selection dot, milestone dots, warning meter fill, live dot, confetti square B |
| `--flare` | `#ff6c4c` | `--color-flare` | Over-threshold meter fill, error pill halo, live action button dot, active vertical step rail |
| `--signal` | `#ffbcf2` | `--color-signal` | Transient highlight flash on voice burst arrival, changed cards/headers, and changed `CountUp` numbers |
| `--fathom` | `#034f46` | `--color-fathom` | Deep teal: within-threshold states, presentation banners, closing CTA, FAQ question pane, applied pill halo, done guide badge, status chip |
| `--pulse` | `#7f1c34` | `--color-pulse` | Error copy, invalid form helper, over-threshold label, unfocused floating console alert |
| `--success-bg` / `--success-fg` | `#cef5ca` / `#114e0b` | — | Positive floating status badge on timeline |
| `--warning-bg` / `--warning-fg` | `#fcf8d8` / `#5e5515` | — | Clarification pill halo, clarify chip, warning timeline badge |
| `--error-bg` / `--error-fg` | `#f8e4e4` / `#7f1c34` | — | Negative floating status badge on timeline |
| `--focus` | `#2d62ff` | — | `:focus-visible` outline (`2px solid`) and keyboard-mode pill outline |
| `--bg` / `--text` / `--text-muted` / `--border` | `var(--lumen)` / `var(--vast)` / `#444` / `var(--dark-30)` | `--color-muted: #444` | Semantic base aliases (`#444` on `--lumen` achieves ~9.6:1 contrast) |

**Hard-Coded Component Micro-Values (shipped in JSX/CSS):**
*   Command pill inner ring border: `#EEEBE3` (`2.29px`)
*   Idle waveform orb: background `#9D9C98`, foreground `#FCFCFB`
*   Thinking shimmer gradient stops: `var(--vast)` → `#2a2a2a` (40%) → `#3a3a3a` (50%) → `#2a2a2a` (60%) → `var(--vast)`
*   Inactive scroll-step label text (`HowItWorks`): `#AAA`

**Alpha Scales:**
*   Dark ink (`#1a1a1a`): `--dark-2: #1a1a1a05`, `--dark-5: #1a1a1a0d`, `--dark-10: #1a1a1a1a`, `--dark-15: #1a1a1a26`, `--dark-30: #1a1a1a4d`, `--dark-50: #1a1a1a80`, `--dark-70: #1a1a1ab3`.
*   Light cream (`#ffffeb`): `--light-10: #ffffeb1a`, `--light-15: #ffffeb26`, `--light-30: #ffffeb4d`, `--light-50: #ffffeb80`, `--light-70: #ffffebb3`, `--light-90: #ffffebe6`.

**Radii & Shadows:**
*   `--r-btn: 0.5rem` (`.btn--xs` uses `0.375rem`), `--r-nav: 0.6rem`, `--r-card: 1rem` (library/form cards use `1.5rem`; inputs use `0.75rem`), `--r-panel: 2rem`, `--r-pill: 100vw`.
*   `--shadow-hard: 2px 2px 0 0 var(--vast)` — tactile offset shadow for hovered buttons, hovered `.lift` surfaces, and selected cards.
*   `--shadow-soft: 3px 3px 2px #0006` — elevation reserved strictly for floating layers (`mini` command pill, `HistoryPanel`, `ShareDrawer`).

### 2.3 Copy-Pasteable Foundation CSS (`app/globals.css`)

```css
@import "tailwindcss";

:root {
  --lumen: #ffffeb;
  --lumen-dark: #e4e4d0;
  --vast: #1a1a1a;
  --white: #ffffff;
  --dawn: #f0d7ff;
  --glow: #ffa946;
  --flare: #ff6c4c;
  --signal: #ffbcf2;
  --fathom: #034f46;
  --pulse: #7f1c34;
  --success-bg: #cef5ca; --success-fg: #114e0b;
  --warning-bg: #fcf8d8; --warning-fg: #5e5515;
  --error-bg: #f8e4e4;   --error-fg: #7f1c34;
  --focus: #2d62ff;
  --band: #f2f0dc;
  --panel: #f2f1dd;

  --dark-2: #1a1a1a05; --dark-5: #1a1a1a0d; --dark-10: #1a1a1a1a; --dark-15: #1a1a1a26;
  --dark-30: #1a1a1a4d; --dark-50: #1a1a1a80; --dark-70: #1a1a1ab3;
  --light-10: #ffffeb1a; --light-15: #ffffeb26; --light-30: #ffffeb4d; --light-50: #ffffeb80;
  --light-70: #ffffebb3; --light-90: #ffffebe6;

  --bg: var(--lumen); --text: var(--vast); --text-muted: #444; --border: var(--dark-30);

  --r-btn: 0.5rem; --r-nav: 0.6rem; --r-card: 1rem; --r-panel: 2rem; --r-pill: 100vw;
  --shadow-hard: 2px 2px 0 0 var(--vast);
  --shadow-soft: 3px 3px 2px #0006;
}

@theme inline {
  --color-lumen: var(--lumen);
  --color-lumen-dark: var(--lumen-dark);
  --color-vast: var(--vast);
  --color-dawn: var(--dawn);
  --color-glow: var(--glow);
  --color-flare: var(--flare);
  --color-signal: var(--signal);
  --color-fathom: var(--fathom);
  --color-pulse: var(--pulse);
  --color-muted: #444;
  --color-band: var(--band);
  --color-panel: var(--panel);
  --font-serif: var(--font-eb-garamond), "EB Garamond", Georgia, serif;
  --font-sans: var(--font-figtree), Figtree, system-ui, sans-serif;
  --font-mono: var(--font-jetbrains), "JetBrains Mono", ui-monospace, monospace;
}

html { background: var(--lumen); color: var(--vast); }
body {
  background: var(--lumen);
  color: var(--vast);
  font-family: var(--font-sans);
  font-size: 1rem;
  line-height: 1.5;
  overflow-x: clip;
  -webkit-font-smoothing: antialiased;
}
::selection { background: var(--dawn); color: var(--vast); }
:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
html[data-input="keyboard"] [data-pill]:focus-within { outline: 2px solid var(--focus); outline-offset: 3px; }

/* Type utilities live in @layer components so Tailwind utilities (text-[clamp(...)]) can override them. */
@layer components {
  .h1 { font-family: var(--font-serif); font-weight: 400; font-size: 7.5rem; line-height: .85; letter-spacing: -.05em; }
  .h1-sm { font-family: var(--font-serif); font-weight: 400; font-size: min(6rem, 9.2vh); line-height: .85; letter-spacing: -.05em; }
  .h2 { font-family: var(--font-serif); font-weight: 400; font-size: 4rem; line-height: .95; letter-spacing: -.03em; }
  .h3 { font-family: var(--font-serif); font-weight: 400; font-size: 3rem; line-height: 1; letter-spacing: -.03em; }
  .h4 { font-family: var(--font-serif); font-weight: 400; font-size: 2rem; line-height: 1.1; letter-spacing: -.02em; }
  .eyebrow { font: 500 .8125rem/1.2 var(--font-sans); letter-spacing: .08em; text-transform: uppercase; color: #444; }
  .money { font-weight: 600; font-variant-numeric: tabular-nums; }
  .mono { font: 500 .8125rem/1.4 var(--font-mono); }
}
@media (max-width: 767px) {
  .h1 { font-size: 3.5rem; } .h1-sm { font-size: 3rem; } .h2 { font-size: 2.5rem; } .h3 { font-size: 2rem; } .h4 { font-size: 1.5rem; }
}
@media (min-width: 1280px) and (max-width: 1439px) { .h1-sm { font-size: min(5rem, 9.2vh); } }
/* 768px–1279px keeps the desktop sizes above. Only .h1-sm tightens inside 1280–1439. */
```

--------------------------------------------------------------------------------

## 3. Typography Scale & Editorial Rules (Layer 1)

| Utility Class | Font & Weight | Desktop (`>=1440px`) | `1280px–1439px` | Mobile (`<768px`) | Line-Height | Tracking | Usage & Overrides |
|---|---|---|---|---|---|---|---|
| `.h1` | Serif 400 | `7.5rem` | `7.5rem` | `3.5rem` | `0.85` | `-0.05em` | Closing CTA clamps via `text-[clamp(3.5rem,8vw,7.5rem)]` |
| `.h1-sm` | Serif 400 | `min(6rem, 9.2vh)` | `min(5rem, 9.2vh)` | `3rem` | `0.85` | `-0.05em` | Viewport-height capped hero so primary workspace fits above the fold |
| `.h2` | Serif 400 | `4rem` | `4rem` | `2.5rem` | `0.95` | `-0.03em` | Landing section headers clamp via `text-[clamp(2.5rem,6vw,4.6875rem)]` |
| `.h3` | Serif 400 | `3rem` | `3rem` | `2rem` | `1.0` | `-0.03em` | Print heading and large subheaders |
| `.h4` | Serif 400 | `2rem` | `2rem` | `1.5rem` | `1.1` | `-0.02em` | Board titles, drawers, step descriptions (`HowItWorks` desktop uses `2.25rem`) |
| `.eyebrow` | Sans 500 | `0.8125rem` | `0.8125rem` | `0.8125rem` | `1.2` | `0.08em` | Uppercase, `#444` (`!text-[var(--light-70)]` on dark/teal surfaces) |
| Body | Sans 400 | `1rem` | `1rem` | `1rem` | `1.5` | `0` | Default paragraph copy (`1.125rem` / `1.25rem` in hero subline) |
| `.money` | Sans 600 | Context | Context | Context | Context | `0` | `font-variant-numeric: tabular-nums` for any animated or aligned figures |
| `.mono` | Mono 500 | `0.8125rem` | `0.8125rem` | `0.8125rem` | `1.4` | `0` | Timestamps, latency, parser tags, timeline ticks (`0.75rem` / `0.6875rem` compact) |

*   **Editorial Italic Pairing:** Display headlines pair upright Roman `EB Garamond` with a closing italic `<em>` phrase (e.g., `"Three steps. <em>No spreadsheet.</em>"` or `"Good <em>questions.</em>"`). Wordmarks italicize the second word (`font-serif tracking-[-0.03em] leading-none`).
*   **Giant Footer Wordmark:** Full-width decorative serif display at `text-[15vw] xl:text-[14.5rem] leading-[0.8] tracking-[-0.05em] whitespace-nowrap` (`aria-hidden`).

--------------------------------------------------------------------------------

## 4. Tactile CSS Primitives & Micro-Interactions (Layer 1)

All global UI primitives live in `app/globals.css`:

```css
/* Buttons */
.btn {
  display: inline-flex; align-items: center; justify-content: center; gap: .5rem;
  font: 600 1rem/1 var(--font-sans); padding: 1rem 1.5rem; border-radius: var(--r-btn);
  border: 2px solid var(--vast); background: var(--dawn); color: var(--vast); cursor: pointer;
  transition: transform .2s, color .3s, background-color .2s, box-shadow .2s;
}
.btn:hover { transform: translate(-2px, -2px); box-shadow: var(--shadow-hard); }
.btn:active { transform: translate(0, 0) scale(.98); box-shadow: none; }
.btn:disabled { opacity: .5; pointer-events: none; }
.btn--primary { background: var(--vast); color: var(--lumen); }
.btn--glow { background: var(--glow); }
.btn--ghost { background: transparent; border-color: var(--lumen-dark); }
.btn--ghost:hover { border-color: var(--vast); }
.btn--sm { padding: .625rem 1rem; font-size: .875rem; }
.btn--xs { padding: .375rem .625rem; font-size: .8125rem; border-radius: .375rem; }

/* Animated left-to-right link underline */
.ulink { position: relative; }
.ulink::after {
  content: ""; position: absolute; left: 0; right: 0; bottom: -2px; height: 1.5px; background: currentColor;
  transform: scaleX(0); transform-origin: left; transition: transform .3s;
}
.ulink:hover::after { transform: scaleX(1); }

/* Physical keyboard keycap */
.kbd {
  font: 500 .75rem/1 var(--font-mono); padding: .25rem .4rem; border-radius: .375rem;
  background: var(--white); border: 2px solid var(--lumen-dark); box-shadow: 0 2px 0 var(--lumen-dark); color: var(--vast);
}

/* Tactile hover-lift surface (cards, chips) */
.lift { transition: transform .2s, box-shadow .2s, border-color .2s, background-color .3s; }
.lift:hover { transform: translateY(-2px); box-shadow: var(--shadow-hard); }
.lift:active { transform: scale(.98); }

/* Inline plain-text contenteditable dictation surface */
.editable { outline: none; border-bottom: 1px dashed transparent; transition: border-color .2s; cursor: text; }
.editable:hover { border-bottom-color: var(--dark-30); }
.editable:focus { border-bottom-color: var(--glow); }
.editable:empty::before { content: attr(data-placeholder); color: var(--dark-50); }

/* Command-pill thinking shimmer */
@keyframes shimmer { from { background-position: 200% 0; } to { background-position: -200% 0; } }
.shimmer {
  background: linear-gradient(90deg, var(--vast) 0%, #2a2a2a 40%, #3a3a3a 50%, #2a2a2a 60%, var(--vast) 100%);
  background-size: 200% 100%;
  animation: shimmer 1.1s linear infinite;
}

/* Hatched fill for optional timeline bars */
.hatch { background: repeating-linear-gradient(-45deg, var(--dark-15) 0 2px, transparent 2px 7px); }
```

*   **Standard Form Field Styling:** `rounded-[.75rem] border-2 border-lumen-dark bg-white px-3 py-2.5 text-[1rem] text-vast outline-none focus:border-vast` (large textareas such as `ShareDrawer` cover notes use `rounded-[1rem] p-3`).

--------------------------------------------------------------------------------

## 5. Motion Engine, Scroll Physics & Master Choreography (Layer 1)

### 5.1 GSAP Configuration & Tokens (`lib/motion.ts`)

*   Register plugins only on the client (`typeof window !== "undefined"`): `ScrollTrigger`, `SplitText`, `DrawSVGPlugin`, `Flip`, and `useGSAP`. (Omit `MotionPathPlugin` unless opting into the Fenced Annex.)
*   Standard easing tokens:
    *   `EASE.out = "power3.out"` (entrances, count-ups, drawer slides)
    *   `EASE.inOut = "power3.inOut"` (FLIP layout shifts, flying chip ghost, timeline bars)
    *   `EASE.back = "back.out(1.6)"` (pill tilt settle, chip pops, badge pulses)
    *   `EASE.wave = "power1.inOut"` (reserved wave ease)
*   Standard duration tokens: `DUR.micro = 0.15`, `DUR.fast = 0.2`, `DUR.base = 0.35`, `DUR.slow = 0.6`, `DUR.hero = 0.9`.
*   Reduced-motion helper: `reducedMotion = () => typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches`.

### 5.2 Lenis + GSAP Single-Clock Smooth Scroll (`components/SmoothScroll.tsx`)

1.  Skip initialization completely when `reducedMotion()` is true.
2.  Instantiate `new Lenis({ lerp: 0.1, prevent: (node) => !!node.closest("[data-lenis-prevent]") })`.
3.  Subscribe `lenis.on("scroll", ScrollTrigger.update)` and drive `lenis.raf(time * 1000)` via `gsap.ticker.add(tick)` with `gsap.ticker.lagSmoothing(0)` so ScrollTrigger pins, scrubs, and Lenis inertia share a single clock.
4.  Expose instance on `window.__lenis` and tear down both `gsap.ticker.remove(tick)` and `lenis.destroy()` on unmount.
5.  Export `scrollToEl(el: Element | null, offset = -96)`: calls `lenis.scrollTo(el, { offset, duration: 1.2 })` when Lenis is active, or falls back to `window.scrollTo({ top: el.getBoundingClientRect().top + scrollY + offset, behavior: "smooth" })`.
6.  Tag every nested scrollable container (side drawers, horizontal timelines) with `data-lenis-prevent` so wheel/trackpad scrolling stays local.

### 5.3 Scroll-Scrubbed Section Corners (`lib/useScrollCorners.ts`)

*   Signature: `useScrollCorners(ref: RefObject<HTMLElement | null>, max = 80)`.
*   When `reducedMotion()` is true: set `el.style.borderRadius = "2.5rem"` and do not register a ticker callback.
*   Otherwise track smoothed top/bottom radii `t = max`, `b = max` on `gsap.ticker` with `SMOOTH = 0.16`:
    *   Compute frame-rate-independent lerp factor `k = 1 - Math.pow(1 - 0.16, gsap.ticker.deltaRatio())`.
    *   Cull elements further than `200px` outside the viewport (`r.bottom < -200 || r.top > vh + 200`).
    *   Ease `t` toward `clamp(0, max, r.top)` and `b` toward `clamp(0, max, vh - r.bottom)`.
    *   Apply `el.style.borderRadius = "${t}px ${t}px ${b}px ${b}px"`.
    *   Remove the ticker listener on unmount.

### 5.4 Pre-Commit FLIP Bridge (`lib/choreo.ts`) & Beat Triggers

Because React commits DOM mutations before `useLayoutEffect` runs, keep one module-level `Flip.FlipState | null`:

```ts
let saved: Flip.FlipState | null = null;
export const captureLayout = () => { if (typeof document !== "undefined") saved = Flip.getState("[data-flip-id]"); };
export const takeLayout = () => { const s = saved; saved = null; return s; };
```

*   Call `captureLayout()` synchronously in the same function that is about to `set()` state, before React commits.
*   Exactly one owner (`Desk` / the workspace shell) calls `takeLayout()` inside `useLayoutEffect` keyed on `beat` and runs `Flip.from`. Other subscribers (`CountUp`, meter, chips) watch `beat.id` and must not call `takeLayout()`.
*   `beat` shape: `{ id: number; diffs: { icon: string; text: string }[]; changed: string[]; moved: string[]; before: Computed; parser?: "model" | "fallback" }`. `moved` = item ids whose parent group changed. `changed` = ids whose values changed (cards and group headers). `before` is the previous derived totals used by the net-delta chip. `parser === "fallback"` shows the offline-parser tag.
*   `data-flip-id` goes on moving cards and on each milestone row (`ms-${label}`). Group containers use `data-phase-id` only (they are flash targets, not FLIP targets).
*   `autoApply` defaults to `true`. `pill` defaults to `"idle"`.

### 5.5 Master Page-Load Choreography (`0.00s → 1.40s+`)

```text
t (s)  0.00   0.10   0.55   0.70   0.80   1.00   1.05   1.10   1.30   1.40
       │      │      │      │      │      │      │      │      │      │
Nav    ├──────┤ y -20→0, opacity 0→1 (0.5s power3.out)
H1     │      ├──────────────┤ SplitText words yPercent 110→0 (0.8s, stag 0.06)
Strike │             ├──────┤ DrawSVG 0%→100% (0.45s power2.inOut)
Sub    │                    ├────┤ y 12→0, opacity 0→1 (0.4s power3.out)
Pill   │                           ├──────────────┤ rot -9°, x -8, y 16 (0.9s back.out)
Chips  │                                  ├───┤ scale 0.9→1, opacity 0→1 (0.3s, stag 0.05)
Grid   │                                   ├────────┤ y 24→0, opacity 0→1 (0.6s, stag 0.08)
Ribbon │                                    ├──────────┤ opacity 0→1 (0.8s)
Meter  │                                           ├──────────┤ width 0→val (0.8s power3.out)
Pulse  │                                                  ├──────────┤ halo glow 0→14px (0.9s)
```

*   **Font-Metric Guard on Hero `SplitText`:** Call `gsap.set(h1, { autoAlpha: 0 })` synchronously before `document.fonts.ready`. Run `SplitText.create(h1, { type: "words", mask: "words" })` inside `useGSAP`'s `contextSafe` callback, cancel via a `cancelled` flag if unmounted early, restore `autoAlpha: 1`, and call `split?.revert()` in the cleanup function so React Strict Mode double-mounts never leak split wrappers.
*   **Reduced Motion:** Every load animation collapses to a flat `opacity: 0 → 1` fade over `0.2s` (chips, ribbon sweep, meter entrance, and halo pulse skip animation).

### 5.6 Master "Command Lands" Coordinated Beat (`~1.2s`)

```text
t (s)  0.00   0.10   0.15   0.20   0.35   0.70   0.90   1.05   1.20
       │      │      │      │      │      │      │      │      │
FLIP   ├───────────────────────────┤ 0.7s power3.inOut, nested:true, stag 0.03
Arc    ├──────────────┤ moved [data-card-id] [data-arc]: y 0→-36→0 (0.35s yoyo x1)
Bars   │      ├────────────────────┤ CSS left/width 0.6s cubic-bezier(.65,0,.35,1)
Flash  │             ├──────────────────────────┤ --signal → base (0.9s power2.out)
Count  │             ├──────────────────────┤ tabular count 0.8s power3.out
Meter  │                    ├─────────────────────────┤ width+bg 0.8s
Chips  │                           ├──────┤ y 10→0, scale 0.92→1, stag 0.06, 0.35s back.out
Burst  │                                         ├──► if over→ok: 12 DOM confetti @0.9s
```

*   **Transform-Only FLIP:** Run `Flip.from(state, { targets: "[data-flip-id]", duration: 0.7, ease: "power3.inOut", nested: true, stagger: 0.03, onEnter, onLeave })` **without `absolute: true`** so stacked group containers never collapse mid-beat and elements below never jump vertically.
    *   `onEnter`: `gsap.fromTo(els, { scale: 0.8, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.4, delay: 0.2 })`.
    *   `onLeave`: `gsap.to(els, { scale: 0.8, opacity: 0, duration: 0.3 })`.
*   **Curved Card Arc (Without `MotionPathPlugin`):** For each moved card ID, lift the inner `[data-arc]` container (`gsap.fromTo(inner, { y: 0 }, { y: -36, duration: 0.35, ease: "power2.out", yoyo: true, repeat: 1 })`) while FLIP translates the outer `[data-flip-id]` wrapper.
*   **Dual-Target `--signal` Flash:** For each changed ID, target `[data-card-id="${id}"] [data-arc], [data-phase-id="${id}"] > header` and animate `backgroundColor` from `"var(--signal)"` to `rgba(255,188,242,0)` (for group headers) or `#ffffeb` (for cards) over `0.9s` (`delay: 0.15`, `ease: "power2.out"`, `clearProps: "backgroundColor"`).
*   **Reduced Motion:** Replace the entire FLIP + arc + flash beat with `gsap.from("[data-flip-id]", { opacity: 0.4, duration: 0.2 })`.

--------------------------------------------------------------------------------

## 6. Pointer/Cursor Behavior, Input Modality, Voice Burst & Shortcuts (Layer 1)

### 6.1 Modality-Aware Focus Ring

*   Put `id="desk"` on the workspace root that wraps the pill, chips, board, and summary (see §8.8). Pointer checks use `target.closest("#desk, [data-pill], [data-console]")`.
*   On mount, focus `#command` with `{ preventScroll: true }`. Leave `data-input` unset until the first pointer or Tab event so the pill does not show a ring before the user acts. Do not focus on viewports under `768px` if that would open the mobile keyboard before the user taps the pill.
*   Bind a capture-phase `pointerdown` listener on the pill's `ownerDocument.defaultView` (handles both the main window and a PiP window): sets `document.documentElement.dataset.input = "pointer"` and records `{ at: performance.now(), inDesk: !!(target).closest("#desk, [data-pill], [data-console]") }`.
*   Bind a `keydown` listener for `Tab`: sets `document.documentElement.dataset.input = "keyboard"`.
*   CSS shows `:focus-visible` (`2px solid var(--focus); outline-offset: 2px`) globally, while `[data-pill]:focus-within` shows its `2px solid var(--focus); outline-offset: 3px` ring **only** when `html[data-input="keyboard"]` is active.
*   **Pointer-Scoped Blur Refocus:** On textarea `onBlur` (wrapped in `requestAnimationFrame`), refocus `#command` with `{ preventScroll: true }` **only** if `performance.now() - lastPointer.at < 600`, `lastPointer.inDesk` is true, no modal/bottom drawer (`shareOpen`) is open, and `ownerDocument.activeElement` is not another editable control (`TEXTAREA`, `INPUT`, `SELECT`, or `isContentEditable`). Keyboard `Tab` navigation exits the command pill normally.

### 6.2 Voice Burst Detection & Command Event Bus (`lib/burst.ts` + `CommandPill`)

*   OS-level voice dictation injects text as rapid synthetic input bursts. `burstTracker()` defines `BURST_CHARS = 12` and `BURST_WINDOW_MS = 50`.
*   `onInput(len, now)` computes `added = len - lastLen`; if `added > 0 && now - lastAt < 50`, accumulates `run += added`, else resets `run = Math.max(0, added)`. Returns `true` once `run >= 12`.
*   When `burst && autoApply`:
    1.  Flashes pill outer halo from `var(--signal)` back to `var(--glow)` (`duration: 0.15, delay: 0.15`).
    2.  Starts a `QUIET_MS = 600` settling timer (reset on any subsequent input chunk) before auto-submitting with `source: "voice"`.
*   **Keyboard Submission & Best-Effort Listening:**
    *   `Enter` (without `Shift` and with `!isComposing`) submits with `source: "typed"`.
    *   `Escape` clears text, resets `burstTracker`, clears clarify/error state, and recalculates textarea height.
    *   Pressing `Ctrl + Meta` while `pill === "idle"` sets `pill = "listening"`; releasing `Control` or `Meta` returns to `"idle"`.
*   **External Command Bus:** `sendCommand(text, source = "chip")` dispatches `new CustomEvent("dd:command", { detail: { text, source } })` on `window`; the pill focuses `#command` (`preventScroll: true`) and submits.

### 6.3 Global Keyboard Shortcuts

*   Listener attaches to `consoleWin ? [window, consoleWin] : [window]` so shortcuts work identically whether focus is in the main page or the Document Picture-in-Picture console.
*   Determines `activeElement` from `(e.view?.document ?? document).activeElement`.
*   `Escape`: clears active card/group selection unless `activeElement.isContentEditable` is true.
*   `Ctrl/Cmd + Z` (undo) and `Ctrl/Cmd + Shift + Z` or `Ctrl/Cmd + Y` (redo): active when not `readOnly` and not typing inside another editable field (allowed when focus is inside `#command` and its value is empty).

--------------------------------------------------------------------------------

## 7. Complete Asset, Inline SVG & DOM Visual Inventory (Layer 1)

### 7.1 Static Assets

*   `public/`: `.gitkeep` only (zero images, videos, audio files, Lottie JSONs, or local fonts).
*   `app/favicon.ico`: standard site favicon only.

### 7.2 Inline SVGs (Exact Shipped Geometry)

1.  **Hero Hand-Drawn Strikethrough (`HeroStrip.tsx` → `strikeSvg(w)`):**
    *   Created dynamically with `w = wordEl.offsetWidth` so stroke thickness never distorts horizontally.
    *   Attributes: `viewBox="0 0 ${w} 20"`, `aria-hidden="true"`, inline style `position:absolute;left:0;width:${w}px;top:calc(52% - 10px);height:20px;overflow:visible;pointer-events:none`.
    *   Path (`x(n) = ((n / 100) * w).toFixed(1)`):
        `M${x(1)} 12 C ${x(14)} 8.5, ${x(27)} 13.5, ${x(41)} 10.5 S ${x(67)} 8, ${x(80)} 11 S ${x(93)} 12.5, ${x(99)} 9`
    *   Stroke: `fill="none"`, `stroke="var(--vast)"`, `stroke-width="4"`, `stroke-linecap="round"`.

2.  **Continuous Dual-Path Voice Ribbon (`Ribbon.tsx`):**
    *   The stage wrapper is `position: relative` (`id` not required). The SVG is a child with `top: -360px` (`ABOVE = 360`), `width = stage.width`, `height = stage.height + 360`, `pointer-events-none absolute left-0 z-0 max-lg:hidden`, `aria-hidden`. Because the SVG origin sits `360px` above the stage, every path Y is `pillCenterRelativeToStage + ABOVE`. Horizontal inputs: `x0 = pill.left - stage.left`, `x1 = pill.right - stage.left`.
    *   Both paths live in `<defs>`. Each visible `<text data-phrase>` contains one empty `<textPath href="#rb-left|#rb-right">`. Measure one copy with `getComputedTextLength()`, then set `textContent` to `phrase.repeat(ceil(pathLength / phraseLen) + 1)`. Tween each `textPath` independently: `startOffset` from `-phraseLen` to `0`, `duration = phraseLen / 42`, `ease: "none"`, `repeat: -1`. `#rb-right` text uses `dominantBaseline="central"` so it sits in the middle of the `40px` stroke; `#rb-left` does not.
    *   Loop radius `r = Math.min(110, x0 * 0.3)`, center `cx = x0 * 0.36`, `cy = y - 210` (with `y` already including `ABOVE`):
        *   `#rb-left` (raw speech loop entering left side of pill):
            `M -40 ${y - 120} C ${x0 * 0.12} ${y - 112}, ${cx + r} ${cy + r * 0.9}, ${cx + r} ${cy} C ${cx + r} ${cy - r * 0.56}, ${cx + r * 0.56} ${cy - r}, ${cx} ${cy - r} C ${cx - r * 0.56} ${cy - r}, ${cx - r} ${cy - r * 0.56}, ${cx - r} ${cy} C ${cx - r} ${cy + r * 1.3}, ${x0 * 0.55} ${y}, ${x0 + 30} ${y}`
            Styled with `fontSize="17"`, `fontWeight={500}`, `fill="var(--dark-30)"`.
        *   `#rb-right` (cleaned structured output exiting right side of pill):
            `M ${x1 - 30} ${y} C ${x1 + (w - x1) * 0.35} ${y}, ${x1 + (w - x1) * 0.6} ${y - 40}, ${w + 80} ${y - 190}`
            Backed by `<use href="#rb-right" stroke="var(--vast)" strokeWidth="40" fill="none" strokeLinecap="butt" />`; text styled `fontSize="18"`, `fontWeight={700}`, `fill="var(--lumen)"`, `dominantBaseline="central"`.

3.  **Scroll-Scrubbed Background Band (`HowItWorks.tsx`):**
    *   `<svg aria-hidden viewBox="0 0 1440 1400" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full">`
    *   Path: `M -100 1100 C 200 1300 450 1250 650 900 C 850 550 1000 300 1250 330 C 1450 350 1550 500 1600 520`
    *   Stroke: `fill="none"`, `stroke="var(--band)"`, `strokeWidth="120"`, `strokeLinecap="round"`.

### 7.3 DOM Visuals & Unicode Symbols

*   **`Waveform` (`components/ui/Waveform.tsx`):**
    *   Props: `count = 7`, `live = false`, `height = 16`, `barWidth = 2`, `gap = 2`, `className = ""`.
    *   Relative bar heights:
        *   7-bar default `BASE`: `[0.35, 0.6, 0.9, 1, 0.8, 0.55, 0.3]`.
        *   Multi-bar `SPEECH` (repeats modulo 28 when `count !== 7`): `[0.3, 0.7, 0.45, 1, 0.25, 0.6, 0.9, 0.2, 0.2, 0.5, 0.85, 0.35, 0.95, 0.3, 0.2, 0.2, 0.65, 0.4, 1, 0.55, 0.3, 0.8, 0.2, 0.45, 0.9, 0.6, 0.25, 0.7]`.
    *   Bars render as `<span className="rounded-full bg-current" style={{ width: barWidth, height: `${h * 100}%`, transformOrigin: "center" }} />` inside `<span aria-hidden className="inline-flex items-center">`.
    *   When `live && !reducedMotion()`: `gsap.to(children, { scaleY: "random(0.25, 1)", duration: 0.18, ease: "none", repeat: -1, repeatRefresh: true, stagger: { each: 0.02, from: "random" } })`.
*   **Threshold Confetti (`DealSummary.tsx` → `confetti(fromEl)`):**
    *   Spawns 12 `<span>` elements (`position: fixed`, `left: rect.right`, `top: rect.top + rect.height / 2`, `width: 7px`, `height: 7px`, `zIndex: 70`, `pointerEvents: none`, `border: 1px solid var(--vast)`, alternating `background: var(--glow)` and `var(--dawn)`).
    *   Tweens each square: `{ x: random(-90, 60), y: random(-110, -30), rotate: random(-200, 200), duration: 0.9, ease: "power2.out", onComplete: remove }` + `{ opacity: 0, duration: 0.3, delay: 0.6 }`.
*   **Unicode UI Symbols:** `✓` (confirmed/done/copied), `↶` (undo), `↷` (redo), `⏎` (submit), `→` (forward/arrow), `◷` (history/terms/revert), `⊞` (Win keycap), `←` (back), `?` (clarify), `−` (minus sign for negative amounts).

--------------------------------------------------------------------------------

## 8. Component & Motion Blueprints (Layer 2 — Adoptable Catalog)

Downstream projects pick whichever blueprints fit their product and choose their own route map and section order.

### 8.1 `FloatingNav` & `Wordmark` (`components/nav/FloatingNav.tsx`)
*   **Shell:** Fixed `inset-x-0 top-4 z-50 px-4 no-print` (`pointer-events: none` on `<header>`). Inner `<nav aria-label="Main">` uses `pointer-events-auto mx-auto grid max-w-[64rem] grid-cols-[auto_1fr_auto] items-center gap-4 rounded-[0.6rem] border-2 border-lumen-dark transition-[padding,background-color] duration-200`, solid `background: var(--lumen)` (stays solid cream over dark/teal sections).
*   **Scroll Compression:** Passive `scroll` listener toggles `compact = scrollY > 80`: padding shifts from `.5rem .5rem .5rem 1.2rem` to `.375rem .375rem .375rem .9rem` over `200ms`.
*   **Entrance:** `gsap.from(nav, { y: -20, opacity: 0, duration: 0.5, ease: "power3.out" })` (`0.2s` opacity-only in reduced motion).
*   **Contents:** Left `Wordmark` (`text-[1.5rem]`, clicking calls native `scrollTo({ top: 0, behavior: "smooth" })`), center desktop links (`hidden md:flex justify-end gap-6 pr-2`, `.ulink text-[.9375rem] font-medium text-muted hover:text-vast`, smooth-scrolling via `scrollToEl`), right primary CTA (`.btn .btn--sm .btn--primary col-start-3 whitespace-nowrap`).

### 8.2 `HeroStrip` & `ClientHeader` (`HeroStrip.tsx` + `Desk.tsx`)
*   **Editorial Hero (`HeroStrip` default):** `relative z-10 px-4 pt-[6.5rem] text-center`. Eyebrow (`.eyebrow`), two-line `.h1-sm mx-auto mt-3 max-w-[16ch] md:max-w-none` with italic second line and animated `strikeSvg` on one target word, `max-w-[34rem]` subline (`text-[1.125rem] md:text-[1.25rem] leading-[1.4]`), and muted micro-hint (`text-[.9375rem] text-muted`).
*   **Presentation Header — Landing/Standalone Variant (`HeroStrip` `clientView`):** `mx-auto mt-24 max-w-[80rem] px-[max(1rem,5%)] md:px-0`, inner `rounded-[2rem] bg-fathom px-8 py-8 md:px-12 text-lumen`, animates in with `gsap.from(ref, { opacity: 0, y: 12, duration: 0.35, ease: "power3.out" })`.
*   **Presentation Header — Workspace App Variant (`Desk.tsx` `ClientHeader`):** `no-print mx-auto mt-6 max-w-[80rem] px-[max(1rem,5%)] xl:px-8`, inner `flex flex-wrap items-end justify-between gap-4 rounded-[2rem] bg-fathom px-8 py-7 md:px-12 text-lumen`, optional `live` pill (`rounded-full bg-[var(--light-10)] px-4 py-2 text-[.875rem] font-medium` with `size-2 animate-pulse rounded-full bg-glow` and `aria-live="polite"`), followed `mt-3` by `<DiffChips audience="client" />`.

### 8.3 `Ribbon` & `StatusChip` (`Ribbon.tsx` + `Desk.tsx`)
*   **`Ribbon`:** Renders only when `innerWidth >= 1024`. Re-measures on `ResizeObserver(stage)` and `document.fonts.ready`, updating state only when horizontal geometry (`w`, `x0`, `x1`) changes so multi-line textarea growth does not reset the loop. Measures one phrase via `text.getComputedTextLength()`, repeats `Math.ceil(path.getTotalLength() / phraseLen) + 1` copies, and tweens `attr: { startOffset: -phraseLen → 0 }` linearly at `SPEED = 42 px/s` (`repeat: -1`). First mount fades in `opacity: 0 → 1` over `0.8s` at `delay: 1.1`. Reduced motion freezes `startOffset="0"`.
*   **`StatusChip`:** `pointer-events-none absolute -right-4 bottom-full mb-2 hidden xl:flex items-center gap-2 rounded-full bg-fathom px-4 py-2 text-[1rem] font-medium text-lumen` (`aria-hidden`). Cycles messages every `2600ms` (disabled in reduced motion) with a `✓` prefix and inner `gsap.from(span, { y: 8, opacity: 0, duration: 0.35, ease: "power3.out" })` transition per tick.

### 8.4 `CommandPill` & `KbdHints` (`CommandPill.tsx`)
*   **Double-Border Anatomy:**
    *   Outer halo (`data-pill`): `no-print z-40 rounded-full border-[3px] border-lumen transition-colors duration-300`, `padding: 6px 9px` (`4px 6px` in `mini`), background keyed by `HALO[pill]`.
    *   Inner body: `flex items-center gap-3 rounded-[52px] border-[2.29px] border-[#EEEBE3] bg-vast` (`py-2 pl-2.5 pr-2.5`; `py-1.5 pl-1.5 pr-1.5` in `mini`; adds `.shimmer` when `pill === "thinking"`).
    *   Left orb: `grid shrink-0 place-items-center rounded-full transition-colors duration-300` (`size-9`; `size-8` in `mini`) holding `<Waveform live={listening || thinking} height={16} />`.
    *   Auto-growing `<textarea id="command" rows={1}>`: caps height at `4 * 28 + 8 = 120px`, `text-[1.125rem] md:text-[1.25rem]` (`1rem` in `mini`), `leading-[1.4]`, `text-lumen placeholder:text-[var(--light-50)] !outline-none`.
    *   Submit button: `.btn .btn--sm shrink-0 !rounded-full !border-lumen`, displays `⏎` + `Apply` (label `max-sm:hidden`, omitted in `mini`) or 3 dots (`size-1.5 rounded-full bg-vast animate-pulse`, `animationDelay: ${i * 0.15}s`) while thinking. `readOnly` disables the textarea and the button and swaps the placeholder to a read-only message. Auto-grow sets `height = "auto"` then `height = min(scrollHeight, 120) + "px"`.
*   **Three Layout Variants:**
    1.  `default`: `relative w-full` inside `max-w-[56rem]`; pins `max-md:fixed max-md:inset-x-3 max-md:bottom-3 max-md:w-auto` on `<768px`.
    2.  `mini` (`clientView && variant !== "console"`): `fixed bottom-5 left-1/2 -translate-x-1/2 w-[min(28rem,calc(100vw-2rem))] shadow-[var(--shadow-soft)]`.
    3.  `console` (inside PiP): `relative w-full`, listeners bound to `ta.current?.ownerDocument.defaultView ?? window`.
*   **Load Flourish:** `gsap.from(wrap, { rotate: -9, y: 16, x: -8, opacity: 0, duration: 0.9, ease: "back.out(1.6)", delay: 0.8 })`, followed by a single halo pulse at `delay: 1.4` (`boxShadow: "0 0 0 0 rgba(255,169,70,.45)" → "0 0 0 14px rgba(255,169,70,0)"`, `0.9s power2.out`, `clearProps: "boxShadow"`).
*   **Six Visual States:**

| State | Halo Color | Orb Colors | Motion & Behavior | Auto-Reset |
|---|---|---|---|---|
| `idle` | `--glow` | `#9D9C98` bg / `#FCFCFB` fg | Steady; static bars | — |
| `listening` | `--glow` | `--glow` bg / `--vast` fg | Halo breathes `scale 1→1.015`, `boxShadow 0→8px rgba(255,169,70,.25)` (`1.2s sine.inOut yoyo`); live waveform | On `Ctrl`/`Meta` keyup |
| `thinking` | `--glow` | `--glow` bg / `--vast` fg | `.shimmer` (`1.1s`) on inner body; live waveform; 3 pulsing button dots | On command resolve |
| `applied` | `--fathom` | Idle | Textarea glides `y: -8, opacity: 0` (`0.25s power2.in`, `0s` in reduced motion), then `gsap.set` restores `y: 0, opacity: 1`, clears text, resets height | `400ms` → `idle` |
| `clarify` | `--warning-bg` | Idle | Same glide, restore, and clear. The amber `?` chip is rendered by `DiffChips` from `clarify` text, not inside the pill | On next input or `Escape` |
| `error` | `--flare` | Idle | Horizontal shake `x: 0 → 6` (`0.05s`, `repeat: 5, yoyo: true`, `ease: "none"`, `clearProps: "x"`); preserves text | `1600ms` → `idle` |

*   **`KbdHints`:** `no-print mt-3 flex flex-wrap items-center justify-center gap-x-2 gap-y-2 text-[.8125rem] text-muted max-md:hidden` pairing `.kbd` keycaps.

### 8.5 `SampleChips` & `DiffChips` (`Chips.tsx`)
*   **Anti-Jump Overlap Slot (`Desk.tsx`):** Parent `group relative z-10 mx-auto mt-3 grid min-h-[2.75rem] max-w-[64rem] items-center px-4`. Both chip groups sit in `[grid-area:1/1]`. The `SampleChips` wrapper adds `transition-opacity duration-200 group-has-[[data-chip]]:invisible group-has-[[data-chip]]:opacity-0` so active diff/clarify chips hide sample chips without vertical jump.
*   **`SampleChips`:** Entrance stagger `scale: 0.9, opacity: 0, duration: 0.3, stagger: 0.05, delay: 1, ease: "back.out(1.6)"`. Buttons use `.lift flex items-center gap-2 rounded-full border-2 border-transparent bg-panel px-3.5 py-2 text-[.875rem] font-medium hover:border-vast` with a `12px` (`barWidth: 1.5, gap: 1.5`) `--glow` `Waveform`. Clicking clones the button as a `position: fixed; z-index: 60; pointer-events: none` ghost and tweens it into `#command` (`scale: 0.85, opacity: 0, duration: 0.45, ease: "power3.inOut"`), then removes the ghost and calls `sendCommand(text)`.
*   **`DiffChips`:** `role="status" aria-live="polite"`. Staggers `[data-chip]` children (`y: 10, opacity: 0, scale: 0.92, duration: 0.35, stagger: 0.06, delay: 0.35, ease: "back.out(1.6)"`). Renders:
    *   Clarify chip (`border-2 border-[var(--warning-fg)] bg-[var(--warning-bg)] px-4 py-2 text-[.9375rem] font-medium text-[var(--warning-fg)]`, hidden in `audience="client"`).
    *   Operation chips (`border-2 border-vast bg-dawn px-3.5 py-1.5 text-[.875rem] font-medium`, with `size-5` `--vast` circular `.mono` icon badge).
    *   Net delta chip (`bg-vast px-4 py-1.5 text-[.875rem] font-medium text-lumen` with inline `CountUp`).
    *   Optional fallback parser tag (`.mono rounded-full border border-[var(--dark-30)] px-2.5 py-1 text-muted`, hidden in `audience="client"`).
    *   Hidden `<span className="sr-only">` full status readout.
    *   Auto-dismisses `6000ms` after each beat, recursively deferring expiry while hovered (`onMouseEnter` / `onMouseLeave`).

### 8.6 `Guide` (`Desk.tsx`)
*   3-column progressive strip (`no-print mx-auto grid max-w-[60rem] gap-2 px-4 sm:grid-cols-3`; bottom margin `mb-8` in app mode, `mb-8 xl:mb-16` in landing mode to leave breathing room for `Ribbon`).
*   Step index jumps from `active = 0` (initial) directly to `active = 2` once the first action completes (`history.length > 0`), marking steps 0 and 1 as `done`.
*   Visual states: `done` (`bg-fathom text-lumen` `size-7` circle with `✓`), `now` (`bg-panel rounded-[1rem] p-3` + `bg-glow` numbered circle + `aria-current="step"`), `next` (`opacity-50` + `border-2 border-[var(--dark-15)]` circle). Non-active items use `max-sm:hidden`.

### 8.7 `Editable` & `CountUp` (`components/ui/Editable.tsx`, `CountUp.tsx`)
*   **`Editable`:** Renders `contentEditable={readOnly ? false : "plaintext-only"}` (`role="textbox"`, `aria-label`, `aria-multiline`, `spellCheck`, `suppressContentEditableWarning`, `data-placeholder`, `.editable`). Syncs prop changes into `el.textContent` only when `document.activeElement !== el`, commits on `onBlur` (so one dictation focus session equals one undo step), and blurs on `Escape`.
*   **`CountUp` props:** `{ value: number; format?: (n: number) => string; from?: number; delay?: number; flash?: boolean; className?: string }`. Default `delay` is `0.15`. `flash` is opt-in. Renders `<span className="money rounded-[.25rem]">`. React renders the first formatted string only. `useLayoutEffect` owns later `textContent`, tweening `{ v: start } → value` over `0.8s power3.out`. When `flash` is true, also tween `backgroundColor` from `var(--signal)` to `rgba(255,188,242,0)` over `0.9s power2.out`. Under `reducedMotion()`, write the final string immediately. `Enter` inside a single-line `Editable` is left to the browser unless the host calls `preventDefault` and blurs; the shipped control commits on blur only.

### 8.8 `WorkspaceBoard` / `ProposalBoard` & Selectable Cards (`ProposalBoard.tsx` + `Desk.tsx`)
*   **Page shells:** Landing (`/`) is `SmoothScroll`, `FloatingNav`, `HeroStrip`, `#desk` workspace (guide, ribbon, pill, chips, board, summary, history, share, live console), then `HowItWorks`, `Faq`, `FooterCTA`, `Footer`. App (`/desk`) is `AppBar` plus the same `#desk` workspace without ribbon, status chip, or sample chips, and with `Guide` in app copy. Library is a separate screen inside `DeskApp` before a proposal is open.
*   **Workspace root:** `<div id="desk" className="relative">` wraps the print header, banners, pill stage, chips, and the grid below. The grid is `mx-auto mt-5 grid max-w-[80rem] items-start gap-6 px-[max(1rem,5%)] pb-24 xl:grid-cols-12 xl:px-8 max-md:pb-32` (`xl:col-span-8` board + `xl:col-span-4` summary). Load entrance staggers the two direct children (`y: 24, opacity: 0, duration: 0.6, stagger: 0.08, delay: 1.05, ease: "power3.out"`).
*   **Print header (`.print-only`):** Inside `#desk`, a block hidden on screen (`display: none`, shown by the print rule) with `.eyebrow` client line, `.h3` title, and optional cover message. The board also ends with a `.print-only` currency note.
*   **Read-Only Shared Banner:** `no-print mx-auto mt-6 flex max-w-[56rem] flex-wrap items-center justify-between gap-3 rounded-[1rem] border-2 border-vast bg-dawn px-4 py-3` with `.btn .btn--primary .btn--sm` copy button.
*   **Board Panel:** `<article data-board className="print-plain rounded-[2rem] bg-panel p-5 md:px-7 md:py-6">`. Editable eyebrow/title header (hidden when `clientView` is active because the presentation header carries them), Undo/Redo/Reset `.btn--xs` toolbar (`aria-keyshortcuts`), stacked group sections (`gap-4`), `Timeline`, and bottom note card (`mt-5 rounded-[1rem] bg-lumen px-4 py-3.5`).
*   **Group Row (`data-phase-id`):** Header (`rounded-[.75rem] border-2 px-2 py-1`, `border-vast` when selected, `border-transparent` otherwise) with selectable `<button aria-pressed>` (`.eyebrow !text-[.6875rem]` + `font-serif text-[1.5rem]`), live `CountUp` totals, and right-aligned status toggle pill (`border-fathom bg-fathom text-white` vs `border-[var(--dark-15)] text-muted hover:border-vast`). Card grid: `grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2`. Empty group placeholder: `col-span-full rounded-[1rem] border-2 border-dashed border-[var(--dark-30)] p-3 text-center`.
*   **Selectable Item Card:** Outer `<li data-flip-id={id} data-card-id={id}>`, inner `<div data-arc className="lift group relative h-full rounded-[1rem] border-2 bg-lumen px-3.5 py-3">`.
    *   Unselected: `border-transparent hover:border-vast`.
    *   Selected: `border-vast shadow-[var(--shadow-hard)]`, top-right `size-3` `--glow` status dot (`-top-1.5 -right-1.5 border-2 border-vast`), bottom-right italic serif cue (`say "this"…`).
    *   Two-layer interaction: an absolute full-card `<button aria-pressed={selected} className="absolute inset-0 z-0 rounded-[.9rem]" />` handles first-click selection while keeping focus in `#command`; once selected, the `z-10` `.editable` description drops `pointer-events-none` and switches from `line-clamp-1` to `focus:line-clamp-none` for inline dictation.

### 8.9 `Timeline` (`Timeline.tsx`)
*   Nested `mt-5 rounded-[1rem] bg-lumen p-4` `<figure>` with `.eyebrow` + `.mono` date span caption.
*   Horizontal scroll track: `overflow-x-auto` with `data-lenis-prevent`, inner `min-w-[36rem]`.
*   Monospace week ticks (`W0`, `W2`, …; `step = weeks > 20 ? 4 : 2`).
*   Bars (`h-8 rounded-full px-3 text-[.8125rem] font-semibold whitespace-nowrap`): committed uses `bg-vast text-lumen`; optional uses `.hatch border-2 border-[var(--dark-30)] text-vast`. Inline transition: `left .6s cubic-bezier(.65,0,.35,1) .1s, width .6s cubic-bezier(.65,0,.35,1) .1s, background-color .3s` (`minWidth: 2.5rem` when non-zero).
*   Floating threshold badge (`-top-1 -translate-x-1/2 -translate-y-full rounded-full px-2 py-0.5 text-[.6875rem] font-semibold`, colored by `--success-*` / `--warning-*` / `--error-*`) tracks the end of the committed span with the same `0.6s .1s` delayed `left` transition.

### 8.10 `SummaryPanel` / `DealSummary` (`DealSummary.tsx`)
*   Container: `<aside data-summary className="print-plain rounded-[2rem] bg-panel p-5 lg:sticky lg:top-24 md:p-7">`.
*   **Threshold Meter:**
    *   Tone thresholds (`lib/compute.ts`): `ratio === null → "none"`, `<= 1.0 → "ok"` (`--fathom`), `<= 1.15 → "warn"` (`--glow`), `> 1.15 → "over"` (`--flare`).
    *   `role="meter"` (`aria-valuemin={0}`, `aria-valuemax={150}`, `aria-valuenow`, `aria-valuetext`), track `h-3 rounded-full bg-[var(--dark-10)]` scaled `0–150%` (`SCALE = 1.5`), vertical `w-0.5 bg-vast` target tick at `66.67%` (`100 / 1.5`) with `.mono` label beneath.
    *   Load entrance: `gsap.from(fill, { width: 0, duration: 0.8, delay: 1.3, ease: "power3.out", clearProps: "width" })`. `clearProps: "width"` hands width back to the CSS transition after the intro so later updates are not fought by GSAP.
    *   Fill width is `(Math.min(ratio, 1.5) / 1.5) * 100%`. `aria-valuenow` is `Math.round(ratio * 100)` and is not clamped. CSS update: `width .8s cubic-bezier(.215,.61,.355,1) .2s, background-color .8s ease .2s`.
    *   Crossing `prevTone === "over"` → `tone === "ok"` on a beat schedules `confetti(fillEl)` after `900ms` (skipped in reduced motion).
*   **Ledger (`<dl>`):** Rows separated by `border-b border-[var(--dark-10)]`; emphasized total renders in `font-serif text-[2rem] leading-none tracking-[-0.02em] tabular-nums`.
*   **Vertical Milestone Rail:** Nested `mt-4 rounded-[1rem] bg-lumen px-4 py-3.5`, `<ol className="relative flex flex-col gap-2 pl-5">` with a vertical `w-0.5 bg-lumen-dark` spine at `left-[5px]`, `size-3` `--glow` dots (`border-2 border-vast`), and `[data-flip-id="ms-${label}"]` rows so count changes animate via FLIP.

### 8.11 `HistoryPanel` (`HistoryPanel.tsx`)
*   **Render Guard:** Unmounts completely when `clientView || (!history.length && !open)` — the edge tab appears only after the first recorded change.
*   **Edge Tab:** `no-print fixed top-1/2 right-0 z-40 -translate-y-1/2 rotate-180 rounded-r-[.6rem] bg-vast px-2.5 py-4 text-[.875rem] font-semibold whitespace-nowrap text-lumen [writing-mode:vertical-rl] max-md:hidden`, `aria-expanded={open}`, `aria-controls="history"`.
*   **Drawer:** `no-print fixed top-0 right-0 z-50 flex h-dvh w-[22rem] max-w-full translate-x-full flex-col bg-vast text-lumen shadow-[var(--shadow-soft)]`, `inert={!open}`, `data-lenis-prevent`.
*   **Slide Tween:** `gsap.to(ref, { x: 0, xPercent: open ? 0 : 100, duration: reducedMotion() ? 0 : 0.45, ease: "power3.out" })` (zeroing `x` clears GSAP's parsed pre-hydration `translate-x-full` pixel offset).
*   **Entry Layout:** `<q className="font-serif text-[1.125rem] leading-snug italic">`, `.mono text-[var(--light-50)]` metadata (`source · parser · latency · HH:MM`), compact `rounded-full bg-[var(--light-10)] px-2 py-0.5 text-[.75rem]` diff pills, and ghost revert `.btn--xs`.

### 8.12 `ShareDrawer` (`ShareDrawer.tsx`)
*   **Sheet Wrapper:** `no-print fixed inset-x-0 bottom-0 z-[60] translate-y-[110%] px-3 pb-3`, `role="dialog"`, `aria-modal="false"`, `inert={!open}`. Driven by `gsap.to(ref, { y: 0, yPercent: open ? 0 : 110, duration: reducedMotion() ? 0 : 0.45, ease: "power3.out" })`.
*   **Form Reset & Focus:** Inner `ShareForm` mounts with `key={String(open)}` so draft text re-syncs cleanly per open; focuses textarea `300ms` after open (`preventScroll: true`); closes on `Escape` and returns focus to `#command`.
*   **Card Layout:** `mx-auto max-w-[56rem] rounded-[2rem] border-2 border-vast bg-lumen p-6 md:p-8 shadow-[var(--shadow-soft)]`, 2-column grid `md:grid-cols-[1fr_18rem]` (dictatable textarea + Copy link (`2000ms` `"Copied ✓"` feedback) + Download PDF (sets `shareOpen: false, clientView: true`, waits `700ms`, invokes `print()`) on left; white bordered `rounded-[1rem]` link preview card on right).

### 8.13 `AppShell` / `DeskApp`, `AppBar`, `Library` & Inline Form (`DeskApp.tsx`)
*   **Hydration Guard:** Uses `useSyncExternalStore(noop, () => true, () => false)` before reading `localStorage` or `location.hash`, rendering `<div className="min-h-dvh" />` during SSR to prevent hydration mismatch.
*   **`AppBar`:** Unmounts completely (`return null`) when `live` is true so the shared tab carries zero chrome. Otherwise `no-print fixed inset-x-0 top-4 z-50 px-4`, inner `max-w-[80rem] rounded-[0.6rem] border-2 border-lumen-dark bg-lumen py-2 pr-2 pl-4`: back `.ulink`, `Wordmark` (`max-sm:hidden`), segmented mode toggle (`hidden md:flex rounded-full bg-lumen-dark p-[3px]`, active tab `border border-[var(--dark-10)] bg-white`), ghost share `.btn--sm`, and primary live `.btn--sm` with `size-2 rounded-full bg-flare` dot.
*   **`Library`:** `max-w-[72rem] px-[max(1rem,5%)] pt-8 pb-24`. Staggers all `[data-rise]` sections/cards (`y: 20, opacity: 0, duration: 0.5, stagger: 0.06, ease: "power3.out"`). 3-column card grid (`sm:grid-cols-2 lg:grid-cols-3 gap-4`): `rounded-[1.5rem] border-2 border-transparent bg-panel p-5 .lift hover:border-vast`, full-card open button, tone pill (`ok` → `bg-fathom text-white`, `over` → `bg-flare text-white`, `warn` → `bg-glow`, `none` → `bg-[var(--dark-10)]`), inline two-step delete confirmation (`Delete` / `Keep`), collapsible bordered creation form (`rounded-[1.5rem] border-2 border-vast bg-lumen p-6 md:grid-cols-2`, invalid field helper in `text-pulse` with `aria-invalid`), and bottom `rounded-[2rem] bg-fathom p-8 md:p-10 text-lumen` 3-step explainer banner.

### 8.14 `LiveConsole` — Document Picture-in-Picture Portal (`LiveConsole.tsx` + `Desk.tsx`)
*   **Activation (`goLive`):** Must execute inside a user click gesture. Clears selection, sets `{ live: true, clientView: true, historyOpen: false, shareOpen: false }`, and calls `window.documentPictureInPicture.requestWindow({ width: 480, height: 260 })`.
*   **Fallback (Firefox / Safari / blocked prompt):** Main tab renders the in-page `mini` `CommandPill` plus a subtle `End live` escape button (`no-print btn btn--ghost btn--xs fixed right-4 bottom-6 z-40 opacity-40 hover:opacity-100`).
*   **Style Cloning (`adoptStyles`):** Iterates `[...document.styleSheets]`, cloning all readable `cssRules` into `<style>` tags in `win.document.head` (falling back to `<link rel="stylesheet" href={sheet.href}>` for cross-origin sheets) and copying `document.documentElement.className` so Google Font CSS variables work identically in the PiP window.
*   **Portal Body (`createPortal` into `win.document.body`):** `<div data-console className="flex min-h-dvh flex-col gap-2.5 bg-lumen px-3 py-2.5 text-vast">` with `onPointerDown` refocusing `#command`.
    *   Header: pulsing `size-2` `--flare` dot, `Live` label, window focus indicator (tracks `win` `focus`/`blur`: muted `"· mic armed, only you see this"` when focused, bold `text-pulse` `"· click here before you speak"` when OS focus leaves the window), Undo/Redo `.btn--xs`, `role="switch" aria-checked={autoApply}` (`btn--glow` `"Auto"` vs `btn--ghost` `"Paused"`), and `End` `.btn--primary .btn--xs`.
    *   Body: `<CommandPill variant="console" />`, `<DiffChips />`, and a `truncate .mono !text-[.6875rem] text-muted` last-transcript footer.
    *   Teardown: `win.addEventListener("pagehide", endLive, { once: true })` restores main tab controls when the floating window closes.

### 8.15 `HowItWorks` — Pinned 3-Step Scroll Showcase (`HowItWorks.tsx`)
*   Cream section (`no-print relative overflow-hidden px-[max(1rem,5%)] py-32`) backed by the `120px` `--band` SVG swoop (§7.2 #3).
*   **Desktop pin (`gsap.matchMedia()` for `(min-width: 768px) and (prefers-reduced-motion: no-preference)`):** The pinned stage uses `hidden md:grid`. The stacked list uses `md:hidden`.
*   **Reduced motion on desktop:** The reference repo's `md:hidden` stacked list stays hidden at `>=768px` while the pin is also skipped, so the stage freezes on step 0. A portable build must not copy that lockout. Render the stacked list whenever `reducedMotion()` is true, including desktop (drop `md:hidden` in that branch, or add a `motion-reduce:block` override).
    1.  Scrubs `.how-band` `drawSVG: "0%" → "100%"` (`ease: "none"`) across `trigger: section, start: "top bottom", end: "bottom top", scrub: 1`.
    2.  Pins `.how-stage` (`min-h-[80vh] grid-cols-[1fr_minmax(0,26rem)_1fr] items-center gap-12`) at `start: "center center", end: "+=250%", pin: true, scrub: true`, setting `step = Math.min(2, Math.floor(st.progress * 3))`.
    *   Left column: serif `1.375rem` step list (`text-vast` active, `text-[#AAA]` inactive, `aria-current="step"`) beside a `3px` `--lumen-dark` track and a `h-1/3 w-[3px] bg-flare` indicator translating `translateY(${step * 100}%)` (`duration-300`).
    *   Center column (`Mock`): `aspect-[4/5] rounded-[2rem] bg-vast p-6 text-lumen`.
        *   Step 0: italic serif quote + mini double-border pill with live `Waveform`.
        *   Step 1: looping timeline (`repeat: -1, repeatDelay: 1, defaults: { ease: "power3.inOut" }`): at `0s` sets label to `"165% · over"`; at `0.6s` slides `.mk-move` card `{ x: "108%", y: -6, duration: 0.7 }`; at `0.8s` shrinks/recolors `.mk-fill` bar `{ width: "62%", backgroundColor: "#034F46", duration: 0.8, ease: "power3.out" }`; at `1.2s` swaps label to `"95% · Fits ✓"`; holds `1.5s`.
        *   Step 2: cream preview card with `.mk-copied` badge pulsing `gsap.from(".mk-copied", { scale: 0.8, opacity: 0, duration: 0.4, ease: "back.out(1.6)", repeat: -1, repeatDelay: 2, yoyo: true })`.
    *   Right column: `aria-live="polite"` step title (`.h4 text-[2.25rem]`) and body (`max-w-[22rem] text-[1.0625rem]`).
*   **Stacked fallback:** `<ol className="mt-14 space-y-14 md:hidden motion-reduce:block">` shows every step and a static `Mock`. `motion-reduce:block` is required so desktop reduced-motion users still see steps 1 and 2.

### 8.16 `Faq` — Two-Pane Chat-Style Q&A (`Faq.tsx`)
*   Outer shell: `mx-auto mt-14 grid max-w-[60rem] gap-6 rounded-[2rem] bg-lumen-dark p-4 md:grid-cols-2 md:p-6`.
*   Left pane (`rounded-2xl bg-fathom p-4 text-lumen`): vertical `role="tablist"` (`aria-orientation="vertical"`). Supports circular `ArrowDown`/`ArrowUp` keyboard navigation with roving `tabIndex` (`0` on active, `-1` on inactive). Active tab uses `bg-[var(--light-10)]`; hover uses `hover:bg-[var(--light-10)]/50`.
*   Right pane (`role="tabpanel"`): echoes active question right-aligned in `text-muted`, followed by `.faq-ans` containing a `rounded-2xl bg-white p-5` answer bubble and a `size-9` `--fathom` circular avatar with a `14px` `Waveform`. Switching questions runs `gsap.from(".faq-ans", { y: 12, opacity: 0, duration: 0.35, ease: "power2.out" })`.

### 8.17 `FooterCTA` & `Footer` (`FooterCTA.tsx`, `Footer.tsx`)
*   **`FooterCTA`:** `<section className="no-print mx-[max(1rem,2.5%)] my-6 bg-fathom px-[max(1rem,5%)] py-40 text-center text-lumen" style={{ borderRadius: 80 }}>` wired to `useScrollCorners(ref)`. Headline (`.cta-h .h1 text-[clamp(3.5rem,8vw,7.5rem)]`) animates via `SplitText.create(".cta-h", { type: "words", mask: "words", autoSplit: true, onSplit: (self) => gsap.from(self.words, { yPercent: 110, stagger: 0.06, duration: 0.8, ease: "power3.out", scrollTrigger: { trigger: ".cta-h", start: "top 80%" } }) })`. Primary action uses `.btn .btn--glow mt-10`.
*   **`Footer`:** `no-print px-[max(1rem,5%)] pt-20 pb-10`, `max-w-[80rem]`, 3-column `.eyebrow` + `.ulink` grid (`sm:grid-cols-3 gap-10`), full-width decorative serif wordmark (`mt-20 font-serif text-[15vw] xl:text-[14.5rem] leading-[0.8] tracking-[-0.05em] whitespace-nowrap`), and bottom attribution row (`text-[.875rem] text-muted`).

--------------------------------------------------------------------------------

## 9. Responsive, Accessibility, Reduced-Motion & Print Contracts

### 9.1 Responsive Breakpoint Matrix

| Viewport | Layout & Component Behavior |
|---|---|
| `>= 1440px` | Full desktop layout; `.h1-sm` `min(6rem, 9.2vh)`; 12-col workspace (`8 + 4`); 4-col card rows (`lg:grid-cols-4`); `Ribbon` and `StatusChip` (`xl:flex`) visible |
| `1280px–1439px` | `.h1-sm` tightens to `min(5rem, 9.2vh)`; 12-col workspace, `Ribbon`, and `StatusChip` remain active |
| `1024px–1279px` | Workspace stacks single-column (`xl:grid-cols-12` inactive); `StatusChip` hides; `Ribbon` stays active (`>= 1024px`); card rows stay 4-col (`lg:grid-cols-4`) |
| `768px–1023px` | `Ribbon` unmounts (`innerWidth < 1024`); `FloatingNav` keeps desktop links; `HowItWorks` remains pinned; card rows drop to 2-col (`sm:grid-cols-2`); segmented toggle stays visible (`md:flex`) |
| `< 768px` | Heading scale shrinks (`.h1` `3.5rem`, `.h1-sm` `3rem`, `.h2` `2.5rem`, `.h3` `2rem`, `.h4` `1.5rem`); `CommandPill` pins `fixed inset-x-3 bottom-3`; workspace adds `max-md:pb-32`; `KbdHints`, nav links, segmented toggle, and right `HistoryPanel` tab hide; `HowItWorks` stacks vertically; card rows drop to 1-col; `Timeline` scrolls horizontally (`data-lenis-prevent`); non-active `Guide` steps hide below `640px` (`max-sm:hidden`) |

### 9.2 Contrast & ARIA Contract

*   **Verified WCAG AA Pairs:** `--vast` on `--lumen` (~17:1), `#444` on `--lumen` (~9.6:1), `--lumen` on `--fathom` (~9:1), `--vast` on `--glow` (~9:1).
*   **Strict Prohibition:** Never render `--glow` (`#ffa946`) text on `--lumen` (`#ffffeb`) or `--white`; it fails WCAG contrast.
*   **Required Semantics:**
    *   `role="meter"` with `aria-valuemin`, `aria-valuemax`, `aria-valuenow`, `aria-valuetext`, plus visible text label (never color-only).
    *   `role="tablist"` (`aria-orientation="vertical"`) / `role="tab"` (`aria-selected`, `aria-controls`, roving `tabIndex`) / `role="tabpanel"` (`aria-labelledby`).
    *   `role="dialog"` (`aria-modal="false"`) with `inert={!open}` on closed drawers/sheets.
    *   `role="switch"` with `aria-checked` on auto-apply toggle.
    *   `role="status" aria-live="polite"` with `<span className="sr-only">` summary on `DiffChips`.
    *   `aria-pressed` on selectable cards, groups, and segmented view toggles; `aria-current="step"` on active guide/scroll steps; `aria-invalid` on invalid form fields; `aria-hidden` on decorative SVGs, waveforms, and giant wordmarks.

### 9.3 Reduced-Motion Matrix (`prefers-reduced-motion: reduce`)

*   **CSS (`app/globals.css`):**
    ```css
    @media (prefers-reduced-motion: reduce) {
      .shimmer, .marquee-track { animation: none; }
      .lift:hover, .btn:hover { transform: none; }
    }
    ```
*   **JS / GSAP:**
    *   **Disabled completely:** Lenis smooth scroll, `useScrollCorners` ticker (sets static `borderRadius: "2.5rem"`), `CommandPill` `-9°` tilt / glow pulse / breathing halo / error shake, `Waveform` bar jitter, `SampleChips` entrance & ghost-clone flight, `Ribbon` `startOffset` scroll (freezes at `"0"`), `StatusChip` cycling timer, `HowItWorks` pin + `DrawSVG` + `Mock` loops, `FooterCTA` `SplitText` scroll reveal, `DealSummary` meter load tween & confetti, `Library` `[data-rise]` stagger.
    *   **Degraded gracefully:** Load entrances collapse to `0.2s` opacity fade; FLIP beat collapses to `0.2s` `opacity: 0.4 → 1` pulse; `CountUp` writes final value immediately; `HistoryPanel`, `ShareDrawer`, and `CommandPill` clear glide run with `duration: 0`.

### 9.4 Print / PDF Contract (`@media print`)

```css
@media print {
  @page { size: A4; margin: 14mm; }
  html, body { background: #fff; }
  .no-print { display: none !important; }
  .print-only { display: block !important; }
  .print-plain { box-shadow: none !important; border-color: #ccc !important; position: static !important; }
}
.print-only { display: none; }
```

--------------------------------------------------------------------------------

## 10. Project Adoption Guide & QA Verification Checklist

### 10.1 Minimal Adoption File Map

| Tier | Module / File | Purpose |
|---|---|---|
| Layer 1 (Required) | `app/layout.tsx` | Load `EB_Garamond`, `Figtree`, `JetBrains_Mono` variables onto `<html>` |
| Layer 1 (Required) | `app/globals.css` | All tokens, `@theme inline`, typography utilities, tactile primitives, reduced-motion & print rules |
| Layer 1 (Required) | `lib/motion.ts` | Client-guarded GSAP plugin registration, `EASE`, `DUR`, `reducedMotion()` |
| Layer 1 (Required) | `components/SmoothScroll.tsx` | Lenis + `gsap.ticker` sync (`lagSmoothing(0)`) + `scrollToEl()` |
| Layer 1 (Required) | `lib/useScrollCorners.ts` | Frame-rate-independent scroll-scrubbed border-radius hook |
| Layer 1 (Required) | `lib/choreo.ts` & `lib/burst.ts` | Pre-commit `Flip.getState` bridge & `12 chars / 50ms` voice burst detector |
| Layer 1 (Required) | `components/ui/Waveform.tsx`, `CountUp.tsx`, `Editable.tsx` | Core reusable visual & inline-dictation primitives |
| Layer 2 (Adoptable) | `FloatingNav`, `HeroStrip`, `Ribbon`, `CommandPill`, `Chips`, `WorkspaceBoard`, `Timeline`, `SummaryPanel`, `HistoryPanel`, `ShareDrawer`, `LiveConsole`, `AppShell`, `HowItWorks`, `Faq`, `FooterCTA`, `Footer` | Pick and place per project route structure |

### 10.2 Pre-Release Visual, Motion & Accessibility QA Checklist

*   [ ] Background `#ffffeb`, warm panel `#f2f1dd`, ink `#1a1a1a`, accent `#ffa946`, deep teal `#034f46`; zero `--glow` text on `--lumen` or `--white`.
*   [ ] `EB Garamond`, `Figtree`, and `JetBrains Mono` load with `display: "swap"`; hero `SplitText` waits for `document.fonts.ready` with `autoAlpha: 0 → 1` and reverts on unmount.
*   [ ] Page-load sequence runs cleanly (`Nav` → `SplitText` + `DrawSVG` strike → `-9°` pill tilt → chips → grid → ribbon → meter → glow pulse).
*   [ ] Coordinated `~1.2s` update beat runs without vertical page jump (`Flip.from` without `absolute: true`, inner `[data-arc]` yoyo lift, dual `--signal` flash, `CountUp`, timeline CSS transitions, meter transition, `900ms` delayed confetti on `over → ok`, `6s` hover-pausable `DiffChips`).
*   [ ] Keyboard `Tab` displays the `2px solid --focus` ring on `[data-pill]` (`html[data-input="keyboard"]`), while mouse clicks suppress it (`html[data-input="pointer"]`) and keep desk-scoped `600ms` refocus working.
*   [ ] `prefers-reduced-motion: reduce` disables Lenis, scroll corners (fixed `2.5rem`), confetti, shimmer, waveforms, pill tilt/breathe/shake, and hover transforms.
*   [ ] `@media print` strips `.no-print` chrome, reveals `.print-only`, and flattens `.print-plain`.
*   [ ] Zero horizontal page overflow at `1440×900`, `1024×768`, and `390×844`; mobile `CommandPill` pins cleanly without obscuring page bottom (`max-md:pb-32`).
*   [ ] Non-Chromium browsers fall back from Document PiP to in-page `mini` `CommandPill` + `End live` button cleanly.
*   [ ] Zero third-party trademarks, logos, external Webflow scripts, or unrequested Annex effects in production output.

--------------------------------------------------------------------------------

## 11. Fenced Annex — Unbuilt & Partial Reference Artifacts (STRICT OPT-IN ONLY)

> **STRICT OPT-IN BOUNDARY:** The three artifacts below exist in `D:\Hackathons\wisprflow_hackathon` only as unused CSS rules, registered-but-unused plugins, or legacy design-doc notes. None of them render in the shipped application. **Do NOT implement any item in this annex unless a downstream project explicitly opts in.**

1.  **Unused CSS Marquee (`app/globals.css:127–130`):**
    *   `@keyframes marquee { to { transform: translateX(-50%); } }`
    *   `.marquee-track { animation: marquee 40s linear infinite; }`
    *   `.marquee:hover .marquee-track { animation-play-state: paused; }` (already disabled in `@media (prefers-reduced-motion: reduce)`).
    *   Requires duplicated track items inside `.marquee > .marquee-track`; no component renders `.marquee` in the shipped repo.
2.  **Registered-But-Unused `MotionPathPlugin` (`lib/motion.ts:7, 10`):**
    *   Registered in `gsap.registerPlugin(...)` for an earlier `60px`-midpoint curved card path idea. Shipped code achieves the card arc more reliably via nested `[data-arc]` vertical yoyo lift inside transform-only `Flip.from`.
3.  **Legacy Unbuilt Effects (`D:\Hackathons\wisprflow_hackathon\design.md` §4.3, §6.7):**
    *   **3D Cylindrical Wave Deck (§6.7):** `ScrollTrigger({ pin: true, scrub: true })`, `perspective: 100vw`, `transformOrigin: "50% 50% -26vw"` (`ORBIT = 26vw`), `rotateX` `-50° → +50°`, per-card duration `1.1`, ease `"power1.inOut"`, total travel `170vw`, pin `220vh–350vh`, mobile fallback to horizontal scroll-snap. Never built in JSX.
    *   **Burst `SplitText` Char Reveal (§4.3):** Legacy spec proposed a `SplitText` character reveal when a voice burst arrives; shipped code flashes the pill outer halo `--signal` for `150ms` instead.

--------------------------------------------------------------------------------

*Drafted with EGM*

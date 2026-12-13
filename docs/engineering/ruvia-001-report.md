# RUVIA-001 — Engineering foundation and design-runtime migration

**Status: PARTIAL** — every Phase 1 engineering item is done and verified with the evidence below. Two items stay
open for the owner: the product-showcase screenshots are missing (not supplied), and the visual comparison with
V2.1 could not be done side by side, because the original pages only render inside the Claude Design runtime,
which is not available locally. Owner visual review of the screenshots is the remaining gate.

Date: 13 Dec 2026 · Environment: macOS, Apple M2, Node.js v26.13.1, npm 11.20.0, Google Chrome 158.0.8127.108

---

## 1. Initial source audit

Project folder at the start (no Git repository):

| Item | Notes |
|---|---|
| `ruvia-v2.1-source.zip` | 23 entries, as listed in the brief. Extracted to `reference/approved-v2.1/ruvia-v2-source/`, made read-only |
| `RUVIA-full-logo.png`, `RUVIA-symbol-transparent.png`, `RUVIA-symbol-white.png` | 1024×1024 originals of the logo (the archive has the cropped versions used by V2.1). Kept unchanged at the root |
| `RUVIA - Workspace (V2, working app).html` | A self-contained export of the workspace page (bundled runtime, the two logos, Google Fonts subsets). Kept unchanged; not used |

Source findings:

- `finance-engine.js`: pure functions, integer paise, no DOM: categories, `parseAmount`, `validateTx`, `inr`,
  `summary`, `goalState`, `weekly`, `sampleData`, `sortTx`, `filterTx`, CSV parser, `importPreview`, `toCSV`,
  `validateBackup`.
- `workspace-logic.js` (47 kB): a `DCLogic` class whose `renderVals()` builds every screen's view model; storage in
  `load()` / `persist()` / `commit()`.
- `landing-logic.js`: landing state (theme, menu, demo, savings, manifesto scroll) + `LF_DARK` / `LF_LIGHT`.
- `lightfall.js`: React Bits Lightfall @ `c58b18c`, React wrapper replaced by `LF.mount()`; licence MIT + Commons Clause.
- Templates: CSS in `<helmet><style>`, markup in `<x-dc>` with `{{holes}}`, `<sc-if>`, `<sc-for>`, `onClick="{{…}}"`.
- `build.py` splices `src/` into `canvas/*.dc.html`; verified reproducible (byte-identical rebuild).
- Storage: `ruvia.v1` → `{ app: "RUVIA", version: 1, savedAt, transactions, goal }`; `ruvia.theme` → `light|dark|system`.
- Code comment vs behaviour: the handoff says the landing demo "lists the latest 8"; the code lists the latest **6**
  (`slice(0, 6)`). The code was treated as authoritative.

Design-runtime and external dependencies found:

| Dependency | Where | Replaced by |
|---|---|---|
| `<x-dc>`, `<helmet>`, `{{…}}`, `<sc-if>`, `<sc-for>`, `onClick="{{…}}"`, `ref="{{refs.x}}"` | Both templates | React components, JSX conditions and lists, React event props, `useRef` |
| `class Component extends DCLogic`, `renderVals()` | Both logic files | React state/hooks; pure model functions (`landingModel.ts`, `src/lib/`) |
| `<script type="text/x-dc">`, `./support.js` | Both templates | Vite module entry `src/main.tsx` |
| `/_blob/aa04c2ef…` (GSAP 3.15.1) | Both templates | `gsap@3.15.1` from npm |
| `/_blob/40e07b42…` (symbol), `/_blob/081ae584…` (full logo) | Both templates | `public/brand/ruvia-symbol.png`, `public/brand/ruvia-full-logo.png` |
| `/_blob/1644b0e4…`, `/_blob/9c740250…` (workspace screenshots) | Landing | **Missing**; placeholder (see §6) |
| `Workspace.dc.html`, `Main.dc.html` links | Both templates | Router links to `/app` and `/` |
| `fonts.googleapis.com` | Both templates | Self-hosted woff2 in `public/fonts/` |

Search of the shipped code (`src/`, `index.html`, `public/`) after migration: no `_blob`, `support.js`, `x-dc`,
`DCLogic`, `renderVals`, `.dc.html` or `googleapis` reference remains (comments that *document* the old URLs aside).
The browser test "no production request depends on the design runtime or a CDN" checks every network request.

## 2. Baseline test results

9/9 engine tests and 15/15 journey checks passed on Node.js 26.13.1, after fixing an environment problem (a
`"type": "module"` `package.json` in the home folder). Details and raw output: `docs/engineering/ruvia-001-baseline.md`.

## 3. Changes implemented

- **Git**: repository initialised; baseline commit holds the untouched supplied files and the reference copy.
- **App**: Vite 8 + React 19 + TypeScript 6 + React Router 8, static SPA.
- **CSS**: `scripts/extract-css.mjs` copies the approved CSS from the templates and wraps bare selectors in
  `:where(.rx)` / `:where(.rv)`; it fails if removing the wrappers does not give back the original CSS exactly.
  `html{scroll-behavior:smooth}` became `html:has(.rx){…}` so it only applies on the landing page. All new rules
  live in `src/styles/migration.css` (one rule: the screenshot placeholder).
- **Theme**: `ThemeProvider` + `useTheme`; pre-paint script in `index.html`; Settings → Appearance (light/dark/system).
- **Landing**: one component per approved section; markup translated 1:1 (same classes, text, ARIA, inline
  styles); state and maths moved to `landingModel.ts`.
- **Lightfall**: unchanged engine + `Lightfall.tsx` lifecycle wrapper.
- **GSAP**: hero/nav entrance in `LandingPage` (`gsap.context`, reverted on unmount); dialog and toast entrances in
  the UI primitives; all skipped with reduced motion; no page-transition animations; no state waits for animation.
- **Workspace shell**: `WorkspaceLayout` (header, sidebar with collapse and indicator, phone bottom bar, help
  dialog, "not migrated yet" add dialog) + six routes with engineering shells.
- **Engine**: TypeScript port in `src/lib/` + `RV` facade with the original names; storage contract module.
- **Tests**: Vitest and Playwright suites (§9).
- **Docs**: README, THIRD_PARTY_NOTICES, AI-USAGE, IAIB matrix, baseline, this report, Phase 2 handoff.

Small behaviour differences from V2.1, all deliberate:

| Difference | Why |
|---|---|
| An unknown saved `ruvia.theme` value falls back to `system` on the landing page too | V2.1 workspace already did this; the landing page treated it as light. One shared rule now |
| Lightfall context restore remounts with the *current* theme | V2.1 remounted with the theme from first load (a latent bug) |
| `<html>` gets class `dark` and a matching background before React loads | Prevents a white flash in dark mode; values are the approved `--bg` tokens |
| Smooth scrolling only on the landing page | In one app it would otherwise also animate workspace scroll resets |
| Help dialog has no "Load sample data" button | Sample data is a Phase 2 ledger feature; a non-working button would be fake functionality |

## 4. Dependencies installed (exact versions, `package-lock.json`)

Runtime: react 19.3.1, react-dom 19.3.1, react-router 8.5.4, gsap 3.15.1, @fontsource/hanken-grotesk 5.3.1,
@fontsource/jetbrains-mono 5.3.1 (font files are copied to `public/fonts/`; the packages are the source).

Development: vite 8.4.2, @vitejs/plugin-react 6.3.1, typescript 6.0.3 (TypeScript 7 exists but typescript-eslint
supports < 6.1), vitest 5.1.2, jsdom 31.3.0, @playwright/test 1.66.0, eslint 10.17.0, @eslint/js 10.0.1,
typescript-eslint 8.75.0, eslint-plugin-react-hooks 7.1.1, eslint-plugin-react-refresh 0.5.8, globals 17.15.0,
@types/react 19.3.3, @types/react-dom 19.3.0, @types/node 26.6.12.

Not added: `@gsap/react` (plain `gsap.context` is enough), any UI kit, CSS framework, state library, CSV library,
backend, auth, analytics or cloud service. `npm install` reported 0 vulnerabilities. Licences: `THIRD_PARTY_NOTICES.md`.

## 5. Brand assets

- Nav (landing and workspace): `ruvia-symbol.png` (320×254, transparent) at 40×32, as in V2.1.
- Footer and plates: `ruvia-full-logo.png` (560×522, white background) at 60×56 on the approved white plate.
- Favicon: the symbol padded to a transparent 320×320 square (`sips -p`), not recoloured.
- Dark mode: unchanged V2.1 treatment (symbol only in the nav, full logo on a white plate).
- Would help: a light-on-dark (or transparent) **full wordmark** for dark mode; a square, high-resolution **icon
  master** (the root `RUVIA-symbol-transparent.png` 1024×1024 could become an `apple-touch-icon` once the owner
  approves the crop).

## 6. Missing assets

| Asset | Status | Handling |
|---|---|---|
| Workspace capture, dark (`/_blob/1644b0e4…`, 1426×920) | Not in the archive | Placeholder in the approved `.shot` frame, labelled "DEVELOPMENT PLACEHOLDER · WORKSPACE CAPTURE (DARK) PENDING" |
| Workspace capture, light (`/_blob/9c740250…`) | Not in the archive | Same, "(LIGHT)" |

To add them: copy the files to `public/images/` and set the two paths in `src/features/landing/showcaseAssets.ts`.
If the originals are not available, capture the migrated workspace with the sample data after Phase 2. No fake
dashboard image was generated.

## 7. Theme, Lightfall and routing implementation

**Theme.** `ThemeProvider` reads `ruvia.theme` synchronously on first render (so it agrees with the pre-paint
script), follows `prefers-color-scheme` while "system" is chosen, listens to `storage` events from other tabs, and
toggles `.dark` on `<html>`, `.rx` and `.rv`. Switching is a class change: no reload, no data touched, the
landing intro does not replay and Lightfall is updated in place.

**Lightfall.** `lightfall-engine.js` is the supplied `lightfall.js` plus one export line (`diff` shows nothing
else). `Lightfall.tsx` mounts it once on its canvas, calls `update()` when the theme changes, calls `destroy()` on
unmount, remounts after a restored WebGL context, and shows the approved CSS gradient (`.hero-lf.fb`) when
`LF.mount` returns null. Settings are the exact `LF_DARK` / `LF_LIGHT` objects (a unit test compares them with
`landing-logic.js`). Verified in Chrome with the real GPU (`ANGLE (Apple, ANGLE Metal Renderer: Apple M2)`):

| Check | Result |
|---|---|
| WebGL2 rendering | `data-lightfall="webgl2"`; canvas 2160 px wide at 1440 CSS px (dpr cap 1.5); canvas visibly changes the hero pixels |
| One render loop | **14.00 draw calls per frame** (1 streak + 4×3 bloom + 1 composite = one loop) |
| Strict Mode (dev) | Mounted twice on the same canvas (expected), still 14 draws/frame: no duplicate loop |
| Theme switching | Same canvas element, one WebGL2 context, still one loop after 3 switches |
| Off-screen | 0 draw calls while scrolled to the FAQ; resumes on return |
| Route change | Canvas removed, 0 draw calls in the workspace; going back mounts one fresh loop |
| No WebGL2 | Fallback gradient, canvas hidden, page fully usable, no errors |
| Pointer / selection / keyboard | Canvas has `pointer-events: none`; the headline is hit-testable; Tab reaches the header |
| Reduced motion | No intro, no motion, no cursor lens (engine behaviour); content fully visible |
| Mobile scrolling | Passive listeners only; no overflow at 390 and 320 px. Not tested on a physical phone |

**Routing.** `createBrowserRouter` with `/`, `/app` (layout) and its five children, `/app/*` → in-workspace "page
doesn't exist" with a link to the overview, `*` → "Page not found" with links home and to the app.
`ScrollRestoration` resets scroll on navigation and restores it on back/forward. Navigation items stay `<button>`s
(the approved CSS targets buttons) and call `navigate()`, so history works. `vite preview` serves `index.html` for
deep links; `vercel.json` has the equivalent rewrite (not yet exercised on a real host).

## 8. Fonts and typography

Hanken Grotesk 400/500/600/700 and JetBrains Mono 400/500, latin + latin-ext only (the rupee sign is in
latin-ext), with Google's `unicode-range` values and `font-display: swap`; two preloads for the hero weights. In
Chrome all requested faces reported `loaded`; no network request leaves the origin. Typography values (sizes,
`letter-spacing`, line heights, `tabular-nums`) come from the unchanged CSS. Headline: two lines at ≥ 761 px
(`white-space: nowrap` per line, as approved), three lines at 390 px; no horizontal overflow at 320 px.

## 9. Test results

| Command | Result |
|---|---|
| `npm test` (Vitest 5.1.2) | **45 passed** in 6 files |
| `npm run test:reference` | 9/9 engine, 15/15 journey (untouched V2.1 files) |
| `npm run test:e2e` (Playwright 1.66, Chrome 158, headless, real GPU) | **25 passed** |
| `npm run screenshots` | 20 capture runs, 24 PNGs |

Vitest suites:

- `finance-engine.test.js` — the 9 V2.1 engine tests against the TypeScript port; generated from the original
  with every assertion line byte-identical (checked with `diff`).
- `finance-parity.test.ts` — 7 differential tests: the TypeScript engine and the original JS engine get the same
  generated inputs (5,000 amounts × 6 format options, 3,000 forms, 300 ledgers × 9 filters, CSV round trips, hostile
  backups) and must return identical results.
- `reference-suites.test.ts` — runs the two untouched V2.1 test files.
- `storage.test.ts` — 11 tests: keys, V2.1 file shape, a record written by V2.1 loads unchanged, corrupt data kept
  and reported, invalid records skipped and counted, unavailable storage never reports a save, sample separation,
  theme fallback.
- `landing-model.test.ts` — the landing model against `renderVals()` of the original `landing-logic.js`
  (week 0–7 days, 63 demo sequences, the full slider ranges) + worked examples.
- `ui-primitives.test.tsx` (jsdom) — button classes, dialog labelling and Escape, drawer scrim, toast undo and
  6 s / 9 s timers, empty/error states, theme provider persistence and cross-tab sync.

Playwright: the 15 cases from the brief (1–15 in the test names) + no CDN/runtime requests, workspace theme
applying to the landing page, OS theme following, direct links and refresh on every route, unknown routes, shell
controls (help dialog focus in and back, add notice, sidebar 232 ↔ 64 px), five Lightfall checks and one Strict Mode
check.

Two test-side corrections were needed on the first run (no application change): the approved `.rx` background has
a 0.35 s colour transition, so the assertion now polls; the approved segmented control overlays a transparent
radio on its label, so the test checks the radio. One dialog test now waits for focus to enter the dialog (the
V2.1 30 ms focus delay) before pressing Escape.

## 10. Build, typecheck and lint

| Command | Result |
|---|---|
| `npm run typecheck` | Pass (0 errors) |
| `npm run lint` | Pass (0 errors, 0 warnings) |
| `npm run build` | Pass: `index.html` 1.62 kB, CSS 45.47 kB (8.0 kB gzip), JS 445.73 kB (146.4 kB gzip) |
| `npm run dev`, `npm run preview` | Both start and serve the app (used by the tests) |

## 11. Visual regression check

Captures (production build, Chrome, `docs/engineering/ruvia-001/screenshots/`):

- Landing, full page, light and dark at 1440×900, 1280×800, 768×1024, 390×844, 320×568 (10 files,
  `landing-*-full.png`). Taken with reduced motion so Lightfall draws one static frame and the scroll-driven parts
  show their final state: repeatable between runs.
- Landing hero with normal motion 4 s after load, light and dark, 1440×900 and 390×844 (4 files).
- Landing hero without WebGL2 (fallback), 1440×900 dark.
- Workspace overview and settings, light and dark, 1440×900 and 390×844 (8 files); Savings Studio 1280×800 light.

Comparison: no approved screenshots were supplied, and the V2.1 pages need the Claude Design runtime, so a
pixel comparison with V2.1 was **not possible**. Fidelity rests on: (1) the CSS is the approved CSS, verified by
script; (2) markup was translated element by element with the same classes, text, inline styles and ARIA; (3)
review of the captures. Reviewed: headline size and two-line break on desktop, nav position, hero height
(`max(620px, 100svh − 64px)`), Lightfall density/brightness consistent with `LF_DARK` / `LF_LIGHT`, logo
placement, rectangular buttons with the fill wipe, section spacing, mono labels, showcase proportions, footer plate.

Differences found:

| Difference | Cause |
|---|---|
| Product showcase shows a placeholder | Screenshots missing (§6) |
| Workspace screens show engineering shells | Phase 2 scope |
| On a phone, the workspace bottom bar sits under the short shell content rather than at the screen bottom | Approved CSS uses `position: sticky; bottom: 0`, which only pins when the page is taller than the screen. V2.1 screens with data are tall. Re-check in Phase 2; not changed |

## 12. Known limitations and risks

- F1–F6 do not work in the standalone app yet (Phase 2).
- Tested only in Chrome 158 on macOS with a real GPU. Not tested: Safari (WebGL2 and `:has()` are supported in
  current Safari, but unverified), Firefox, Windows, physical Android/iOS devices, low-end GPUs.
- `vercel.json` rewrite not tested on a deployed host.
- Lightfall Commons Clause: confirm before a public repository (Phase 6).
- The JS bundle (146 kB gzip) has not been optimised (e.g. lazy-loading the landing page); acceptable for Phase 1.
- `.claude/launch.json` (dev-server launch configuration for this tooling) is committed; remove it if unwanted.

## 13. Remaining work

Phase 2 (`docs/engineering/ruvia-002-handoff.md`): `useLedger` on the storage contract, then the six workspace
screens and the F1–F6 browser tests; then the product-showcase captures.

---

## How it works, in plain words

1. **Two copies of the design, one untouched.** `reference/approved-v2.1/` is the approved prototype exactly as
   supplied, made read-only. Everything new lives in `src/`. You can always compare against the reference.
2. **The page is now React.** The prototype described pages with a private template language that only the Claude
   Design preview understood (`{{value}}`, `<sc-if>`, `<sc-for>`). Each section is now an ordinary React component:
   `{condition && …}` replaces `<sc-if>`, `list.map(…)` replaces `<sc-for>`, and `onClick={…}` replaces
   `onClick="{{…}}"`. Same HTML elements, same class names, same text.
3. **The styles are copied, not rewritten.** `scripts/extract-css.mjs` copies the CSS out of the old templates.
   Because the landing page and workspace both use names like `.btn`, each rule is wrapped as
   `:where(.rx) .btn` (landing) or `:where(.rv) .btn` (workspace). `:where()` counts for nothing in CSS priority, so
   the look does not change; it only stops the two pages' styles from mixing. Run
   `node scripts/extract-css.mjs --check` to prove the files still match the reference.
4. **The maths is separated from the screens.** Money calculations are plain functions in `src/lib/`, working in
   whole paise (₹1 = 100 paise) so there are no floating-point errors. They are a line-by-line TypeScript copy of
   the original engine, and a test feeds both versions thousands of inputs to show they agree.
5. **The theme lives in one place.** `ThemeProvider` remembers light/dark/system in `localStorage` under
   `ruvia.theme`. Both the landing page and the workspace read it with `useTheme()`. A tiny script in
   `index.html` applies dark mode before the page draws, so there is no white flash.
6. **Lightfall is wrapped, not rewritten.** The WebGL effect is the original file. `Lightfall.tsx` starts it when
   the hero appears, tells it about theme changes, and shuts it down (freeing the GPU) when you leave the page.
7. **Routes.** React Router maps `/` to the landing page and `/app/...` to the workspace screens. Because the
   browser handles these addresses itself, a static host must send `index.html` for any address (see `vercel.json`).
8. **Tests at three levels.** Vitest checks the maths and small components in Node; Playwright opens the real
   built site in Chrome and clicks through it; the original V2.1 tests still run unchanged.

To reproduce: `npm install`, `npm test`, `npm run test:e2e`, `npm run dev`.

## Git commits (RUVIA-001)

| Commit | Content |
|---|---|
| `a260811` | Baseline: supplied files, read-only reference, baseline evidence |
| `703fb45` | Standalone React/TypeScript/Vite foundation |
| `5dfcfb8` | Browser tests, landing/UI unit tests, visual evidence |
| (this commit) | Documentation and handoff |

Nothing was pushed or deployed.

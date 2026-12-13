# RUVIA

**Make every rupee meaningful.** RUVIA is a student-first pocket money and savings tracker built for the
**MoneyWise** problem statement (BUILD track, Financial Literacy) at the **Ignite AI Buildathon 2026**.
Students record money in and out, see where it goes, set a dated savings goal and learn how much to save each day.

It is a small browser-only educational app: no account, no backend, no bank or UPI connection, no real payments,
and no financial advice. Every record stays in the browser.

## Current status: Phase 1 (RUVIA-001) complete, workspace screens pending

| Part | Status |
|---|---|
| Landing page (Lightfall hero, product showcase, manifesto, interactive demo, savings sliders, FAQ, footer) | Migrated from V2.1 and verified in Chrome |
| Shared light / dark / system theme (`ruvia.theme`) | Working |
| Routing (`/`, `/app`, `/app/transactions`, `/app/savings`, `/app/insights`, `/app/capture`, `/app/settings`) | Working, incl. back/forward, deep links, unknown routes |
| Workspace shell (header, sidebar, phone bottom bar, help) | Working |
| Workspace financial screens (Overview, Transactions, Savings Studio, Insights, Capture, Settings data tools) | **Engineering shells**: marked "IN DEVELOPMENT · RUVIA-002". The working versions exist in the V2.1 prototype (`reference/approved-v2.1/`) |
| Finance engine (integer paise) | Ported to TypeScript in `src/lib/`, tested, not yet used by screens |
| Product-showcase screenshots | **Missing** (see Limitations) |

The IAIB F1–F6 features are **not yet working in this standalone app**. See `docs/compliance/iaib-matrix.md`.

## Requirements

- Node.js **22.12 or newer** (Vite 8 needs `^20.19 || >=22.12`). Developed and tested on Node.js 26.13.1, npm 11.20.
- For browser tests: Google Chrome installed (Playwright uses `channel: 'chrome'`).

## Install and run

    npm install
    npm run dev          # http://localhost:5173
    npm run build        # type-check + production build into dist/
    npm run preview      # serve dist/ at http://localhost:4173

Vite 8 allows one dev server per project folder; stop any other `npm run dev` before starting the browser tests.

## Checks

    npm run typecheck       # tsc -b (app, tests, configs)
    npm run lint            # ESLint
    npm test                # Vitest: engine, parity, storage, landing, UI + the untouched V2.1 suites
    npm run test:reference  # only the original V2.1 tests (9 engine tests + 15 journey checks)
    npm run test:e2e        # Playwright in Chrome: builds, serves and tests the production build (+ a dev-server Strict Mode check)
    npm run screenshots     # writes visual evidence to docs/engineering/ruvia-001/screenshots/

Maintenance scripts:

    node scripts/extract-css.mjs [--check]   # regenerate / verify src/styles/landing.css and workspace.css from the reference
    node scripts/copy-fonts.mjs              # copy self-hosted fonts from node_modules/@fontsource to public/fonts

## Architecture

    index.html                  pre-paint theme script (no flash), fonts preload
    public/brand, public/fonts  logo files as supplied; self-hosted OFL fonts + licences
    src/main.tsx                entry: styles + <App/> in StrictMode
    src/app/                    App (ThemeProvider + router), routes, Root (scroll restoration), NotFoundPage
    src/hooks/                  useTheme (shared theme context), useReducedMotion, useDocumentTitle
    src/features/landing/       one component per approved landing section + landingModel.ts (demo/savings/week maths)
    src/features/workspace/     Phase 1 workspace screens (engineering shells, real Appearance setting)
    src/layouts/                WorkspaceLayout (header, sidebar, bottom bar, dialogs)
    src/components/ui/          Button, IconButton, FormField, Input, SegmentedControl, Dialog, Drawer, Toast, EmptyState, ErrorState, Icon
    src/components/backgrounds/lightfall/   unchanged Lightfall port + React lifecycle wrapper + licence
    src/lib/                    finance engine (dates, finance, validation, import, storage): pure TypeScript, no DOM
    src/styles/                 landing.css / workspace.css (generated, approved CSS), fonts.css, migration.css (new rules only)
    tests/unit, tests/browser   Vitest and Playwright
    reference/approved-v2.1/    read-only copy of the approved V2.1 source and its tests
    docs/                       engineering reports, compliance matrix, AI usage

How the approved design was kept: the CSS is copied from the V2.1 templates by a script, unchanged except that
each selector is wrapped in `:where(.rx)` (landing) or `:where(.rv)` (workspace). `:where()` adds no specificity, so
every style rule wins exactly as before, while the two pages (which reuse class names like `.btn`) no longer
clash inside one app. The script proves this by removing the wrappers and comparing with the original.

## Deployment note

The app is a static single-page app. A host must send `index.html` for unknown paths so that refreshing
`/app/...` works; `vercel.json` contains that rewrite. Deployment itself is Phase 6 and has not been done.

Browser storage belongs to one origin (address). Records saved in the Claude Design preview, or on another
address, do not appear here automatically: use Settings → Download a backup, then Restore (Phase 2) on the new
address.

## Limitations (end of Phase 1)

- Workspace financial screens are not migrated (Phase 2). F1–F6 are not available in this app yet.
- The two theme-specific workspace screenshots used by the landing product showcase were canvas uploads
  (`/_blob/…`) and are not in the supplied archive. A clearly labelled placeholder keeps the 1426×920 frame.
- The full logo has a white background, so it always sits on a white plate; dark-mode navigation uses the
  symbol only. A light-on-dark wordmark file would allow a better dark treatment.
- Verified only in Google Chrome 158 on macOS (real GPU). Safari, Firefox and physical phones are not yet tested.
- Lightfall licence compatibility with public source publication must be confirmed before Phase 6.

## Educational disclaimer

RUVIA is an educational project. It is not a bank, does not hold or move money, and does not give financial
advice. Use fictional data only.

## Credits

See `THIRD_PARTY_NOTICES.md` (React, React Router, Vite, TypeScript, GSAP, Lightfall by React Bits © 2026 David Haz
under MIT + Commons Clause, Hanken Grotesk and JetBrains Mono under SIL OFL 1.1) and `docs/compliance/AI-USAGE.md`.

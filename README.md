# RUVIA

**Make every rupee meaningful.** RUVIA is a student-first pocket money and savings tracker built for the
**MoneyWise** problem statement (BUILD track, Financial Literacy) at the **Ignite AI Buildathon 2026**.
Students record money in and out, see where it goes, set a dated savings goal and learn how much to save each day.

It is a small browser-only educational app: no account, no backend, no bank or UPI connection, no real payments,
and no financial advice. Every record stays in the browser.

## Current status: RUVIA-003 (release hardening) complete; not deployed

| Part | Status |
|---|---|
| Landing page (Lightfall hero, product showcase with real workspace captures, manifesto, interactive demo, savings sliders, FAQ, footer) | Working, verified in Chrome |
| Shared light / dark / system theme (`ruvia.theme`) | Working |
| Routing (`/`, `/app`, `/app/transactions`, `/app/savings`, `/app/insights`, `/app/capture`, `/app/settings`) | Working, incl. back/forward, deep links, unknown routes |
| Workspace: Overview, Transactions, Savings Studio, Insights, Capture (CSV), Settings data tools | **Working**, on one shared ledger (`localStorage['ruvia.v1']`) |
| IAIB F1–F6 | **Working and verified** on the production build at 1440×900 and 390×844 in Chrome and Playwright WebKit (`tests/browser/iaib-f1-f6.spec.ts`). See `docs/compliance/iaib-matrix.md` |
| Browsers and screens (RUVIA-003) | Automated in Google Chrome and Playwright WebKit (the engine behind Safari, not the Safari app), emulated iPhone 15 and Pixel 7, and 8 viewport sizes from 320×568 to 1440×900 plus landscape. Not yet tested: real phones, the Safari app, Firefox |
| Accessibility (RUVIA-003) | axe-core (WCAG 2.0–2.2 A/AA rules) finds no violations in 20 states, light and dark; keyboard-only journeys pass. Screen readers not yet tested. Automated checks do not prove WCAG conformance |

Engineering detail and evidence: `docs/engineering/ruvia-003-report.md` (earlier: `ruvia-001-report.md`,
`ruvia-002-report.md`). Independent verification before any release: `docs/engineering/ruvia-004-handoff.md`.

## Requirements

- Node.js **22.12 or newer** (Vite 8 needs `^20.19 || >=22.12`). Developed and tested on Node.js 26.13.1, npm 11.20.
- For browser tests: Google Chrome installed (Playwright uses `channel: 'chrome'`); for `npm run test:cross` also
  `npx playwright install webkit`.

## Install and run

    npm install
    npm run dev          # http://localhost:5173
    npm run build        # type-check + production build into dist/
    npm run preview      # serve dist/ at http://localhost:4173

Vite 8 allows one dev server per project folder; stop any other `npm run dev` before starting the browser tests.

## Checks

    npm run typecheck       # tsc -b (app, tests, configs)
    npm run lint            # ESLint
    npm test                # Vitest: engine, parity with V2.1, financial scenarios, ledger store, storage, landing, UI
    npm run test:reference  # only the original V2.1 tests (9 engine tests + 15 journey checks)
    npm run test:e2e        # Playwright in Chrome: builds, serves and tests the production build — F1–F6 on desktop and phone, data tools, recovery, accessibility (axe), keyboard, viewports, fonts, Lightfall lifecycle (+ dev-server Strict Mode checks)
    npm run test:cross      # the same F1–F6, data, compatibility, axe, Lightfall and viewport checks in Playwright WebKit, plus emulated iPhone/Android compatibility checks
    npm run screenshots     # writes visual evidence (docs/engineering/ruvia-00x/screenshots/) and the landing showcase captures (public/images/)

Maintenance scripts:

    node scripts/extract-css.mjs [--check]   # regenerate / verify src/styles/landing.css and workspace.css from the reference
    node scripts/copy-fonts.mjs              # copy self-hosted fonts from node_modules/@fontsource to public/fonts
    npm run images                           # WebP copies of the showcase captures (run after npm run screenshots)

## Architecture

    index.html                  pre-paint theme script (no flash), fonts preload
    public/brand, public/fonts  logo files as supplied; self-hosted OFL fonts + licences
    public/images               real workspace captures for the landing showcase (fictional sample data)
    src/main.tsx                entry: styles + <App/> in StrictMode
    src/app/                    App (ThemeProvider + LedgerProvider + router), routes (landing and workspace load as separate chunks), Root, NotFoundPage
    src/hooks/                  useTheme, useLedger (the one ledger every screen reads), useLocalToday, useReducedMotion, useDocumentTitle
    src/features/landing/       one component per approved landing section + landingModel.ts (demo/savings/week maths)
    src/features/workspace/     six screens, dialogs, drawer, banners; viewModels.ts turns the ledger into display text
    src/layouts/                WorkspaceLayout (header, sidebar, phone bottom bar)
    src/components/ui/          Button, IconButton, FormField, Input, SegmentedControl, Dialog, Drawer, Toast, EmptyState, ErrorState, Icon
    src/components/backgrounds/lightfall/   unchanged Lightfall port + React lifecycle wrapper + licence
    src/lib/                    finance engine (dates, finance, validation, import, storage) and ledger/ (store + pure operations): no DOM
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
address, do not appear here automatically: use Settings → Download a backup, then Restore on the new address.

## Limitations (end of RUVIA-003)

- Records live in one browser profile on one device. Clearing site data removes them; Settings offers a JSON
  backup and restore and a CSV export.
- Undo after a delete lasts while its confirmation is shown (6 s), as in V2.1. Filters are not kept across reloads.
- Automated tests ran in Google Chrome and Playwright WebKit on one Mac, with emulated phones. The Safari app,
  Firefox and physical phones still need the owner's manual check (`docs/engineering/ruvia-003-report.md` §14).
- Screen readers (VoiceOver, TalkBack) have not been tested. The ₹ sign is drawn by the system font because
  neither bundled typeface has that glyph.
- The repository is not yet ready to be public: git history still contains personal metadata (see the report, §8).
- The full logo has a white background, so it always sits on a white plate; dark-mode navigation uses the symbol.
- Lightfall is MIT + Commons Clause, not plain MIT. The React Bits maintainer has said publicly that adapted
  components may stay in a public website repository if they are not redistributed on their own (see
  `THIRD_PARTY_NOTICES.md`). It must never be published as a separate package.
- Not production software: an educational prototype with no accounts, sync or server-side backup.

## Educational disclaimer

RUVIA is an educational project. It is not a bank, does not hold or move money, and does not give financial
advice. Use fictional data only.

## Credits

See `THIRD_PARTY_NOTICES.md` (React, React Router, Vite, TypeScript, GSAP, Lightfall by React Bits © 2026 David Haz
under MIT + Commons Clause, Hanken Grotesk and JetBrains Mono under SIL OFL 1.1) and `docs/compliance/AI-USAGE.md`.

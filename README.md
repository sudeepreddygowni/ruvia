# RUVIA

**Make every rupee meaningful.** RUVIA is a browser-based financial-literacy companion for students: record pocket
money coming in and spending going out, see where it goes, set a dated savings goal, and learn how much to save
each day. Built for the **MoneyWise** problem statement (BUILD track, Financial Literacy) at the
**Ignite AI Buildathon 2026 (IAIB)**.

It is a small educational web app with no account, no backend, no bank or UPI connection, no real payments and no
financial advice. Every record stays in the user's own browser.

| | |
|---|---|
| Live application | **https://ruvia-nu.vercel.app** (no sign-in; records stay in your browser) |
| Source | https://github.com/sudeepreddygowni/ruvia |
| Status | Released (RUVIA-005): F1–F6 working and verified on the live site; see `docs/compliance/iaib-matrix.md` and `docs/engineering/ruvia-005/deployment.md` |

## The problem (MoneyWise)

Pocket money arrives; a snack here, a bus fare there, a game top-up at night. By the end of the week the money is
gone and nobody can say where. Students rarely have a simple, private way to see their spending by category,
compare it with what came in, and turn a savings goal into a daily habit. MoneyWise asks for a tool that does
exactly that, built around six mandatory features (F1–F6).

**Who it is for:** school and college students (and parents helping them) who manage small, irregular amounts of
pocket money, gifts and rewards, and want to understand and plan it without linking a bank account.

## Screenshots

Real captures of the production build with fictional sample data.

| Workspace, light | Workspace, dark |
|---|---|
| ![Overview in light mode](docs/engineering/ruvia-002/screenshots/overview-1440-light.png) | ![Overview in dark mode](docs/engineering/ruvia-002/screenshots/overview-1440-dark.png) |

| Phone: Overview | Phone: Savings Studio | Phone: Add a transaction |
|---|---|---|
| ![Overview on a 390 px phone screen](docs/engineering/ruvia-002/screenshots/mobile-overview-390.png) | ![Savings Studio on a phone](docs/engineering/ruvia-002/screenshots/mobile-savings-390.png) | ![Add transaction form on a phone](docs/engineering/ruvia-002/screenshots/mobile-add-form-390.png) |

More: `docs/engineering/ruvia-002/screenshots/` (transactions, insights, capture, settings, validation, empty states).

## Features and IAIB F1–F6

| IAIB | Feature | Where in RUVIA |
|---|---|---|
| **F1** Add an entry | Validated form: date, money in or out, category, positive INR amount (up to 2 decimals), optional note. Clear messages for empty, negative, non-numeric, zero, too-precise and too-large amounts, future dates and missing categories | "Add transaction" dialog (header, sidebar, phone bottom bar, Overview, Transactions) |
| **F2** Saved history | All records newest first, kept in browser storage, still there after refresh and after closing and reopening the browser | Transactions; Overview "Recent activity" |
| **F3** Edit and delete | Any record can be corrected or deleted; balance, chart, goal and alerts update at once; Undo after delete | Transaction detail drawer, edit dialog, notice with Undo |
| **F4** Filter or search | Search by note or category, filter by type, category and date range (today, last 7 days, this month, custom), clear filters | Transactions filter bar |
| **F5** Goal and dashboard | Total received, total spent, available balance, spending-by-category chart; savings goal with target amount and date, progress, remaining amount, days left | Overview; Savings Studio |
| **F6** Smart alerts | Data-driven messages: category share of spending, daily amount needed for the goal (date-based), week-on-week spending change, negative balance | Overview "Smart alerts"; Insights (each alert shows its calculation) |

Also in the app: a landing page (Lightfall hero, interactive "Record / Understand / Save" demo, savings sliders,
FAQ), light / dark / system theme, **Savings Studio** (goal progress along a "Rupee Path" plus a "What if?"
simulator: save more or spend less each day, for a number of days, and see the effect on the goal; it never changes
your records), **Capture** (import a bank-statement-style CSV with a preview, checks and
duplicate detection before anything is saved), and **Settings** (sample data, CSV export, JSON backup and
restore, delete all).

## How the calculations work

- **Integer paise.** Every amount is stored as a whole number of paise (₹1 = 100 paise), never as a floating-point
  rupee value, so ₹0.10 + ₹0.20 − ₹0.01 is exactly ₹0.29. Typed amounts are parsed as text into paise.
- **Balance** = total money in − total money out. **Category share** = category spending ÷ total spending × 100,
  rounded to a whole percent (each category is rounded on its own, so shares can add up to 99 or 101).
- **Goal progress** = saved ÷ target, where *saved* is the available balance (never below ₹0).
  **Daily requirement** = (target − saved) ÷ days left, **rounded up** to the next rupee. Example: ₹5,000 goal,
  ₹2,450 balance, 25 days → (₹5,000 − ₹2,450) ÷ 25 = **₹102 per day**.
- **This week** = the last 7 calendar days including today, compared with the 7 days before.
- Dates are calendar dates in the browser's time zone; "today" is re-checked every 30 seconds, so days-left and
  daily amounts move on at midnight without a reload.
- **The "smart" alerts are fixed rules over your own records, not an AI model.** Each alert shows the numbers it
  was calculated from. RUVIA calls no AI service and sends no data anywhere.

## Where data lives

- Records and the goal are saved in the browser's `localStorage` under `ruvia.v1`; the theme choice under
  `ruvia.theme`. Nothing is sent to a server; there are no cookies, analytics or third-party requests.
- Data belongs to one browser profile on one device. Clearing site data removes it. Settings offers a JSON backup
  (restore checks the whole file and refuses it if any record is invalid) and a CSV export (formula characters are
  neutralised so a spreadsheet will not execute them).
- If the browser refuses to save (storage full or blocked), the app says so and keeps working for the visit.

## Run it locally

Requirements: Node.js **22.12 or newer** (developed and tested on 26.13.1 with npm 11.20).

```bash
npm ci
npm run dev        # http://localhost:5173
npm run build      # type-check + production build into dist/
npm run preview    # serve dist/ at http://localhost:4173
```

## Tests

Browser tests need Google Chrome installed (Playwright uses `channel: 'chrome'`); `npm run test:cross` also needs
`npx playwright install webkit`. Vite allows one dev server per project folder: stop `npm run dev` before
`npm run test:e2e`.

```bash
npm run typecheck        # TypeScript (app, tests, configs)
npm run lint             # ESLint
npm test                 # Vitest: finance engine, parity with the approved V2.1 engine, financial scenarios, storage, backup restore, UI
npm run test:reference   # the original V2.1 tests only (9 engine tests + 15 journey checks)
npm run test:e2e         # Playwright, Chrome: production build — F1–F6 on desktop and phone sizes, data tools, axe accessibility, keyboard, viewports, Lightfall
npm run test:cross       # the same in Playwright WebKit, plus emulated iPhone and Android checks
npm audit
```

Each Playwright run keeps its failure evidence in its own folder under `test-results/`.

## Architecture

```
index.html                  pre-paint theme script (no flash), font preload, icons
public/                     self-hosted fonts (+ licences), logo files, favicon, showcase images
src/app/                    App (theme + ledger providers + router); landing and workspace load as separate chunks
src/features/landing/       one component per landing section
src/features/workspace/     Overview, Transactions, Savings Studio, Insights, Capture, Settings, dialogs, drawer;
                            viewModels.ts turns the ledger into display text
src/lib/                    finance engine with no DOM: dates, amounts and validation, ledger maths, CSV import,
                            storage and backup checks; ledger/ = one store + pure operations
src/components/             UI primitives, brand, Lightfall background (port + React lifecycle wrapper + licence)
tests/unit, tests/browser   Vitest and Playwright
reference/approved-v2.1/    read-only copy of the approved V2.1 design source and its original tests
docs/                       engineering reports (RUVIA-001 to -005), IAIB compliance matrix, AI usage record
```

Stack: React 19, TypeScript, Vite 8, React Router, GSAP (landing interactions), WebGL2 (Lightfall), Vitest,
Playwright. Static single-page app; `vercel.json` sends `index.html` for app routes so deep links and refreshes
work.

## Known limitations

- One browser, one device: no accounts, sync or server-side backup (by design, for privacy).
- Undo after a delete lasts while its notice is shown (6 s). Filters are not kept across reloads.
- Category percentages are rounded independently and may total 99–101 %.
- Tested automatically in Google Chrome and Playwright WebKit on macOS, with emulated phone sizes. The Safari app,
  Firefox, physical phones and screen readers (VoiceOver, TalkBack) have not been tested by the team yet.
- Automated accessibility checks (axe, Lighthouse) find no violations, but that does not prove full WCAG
  conformance.
- The ₹ sign is drawn by the system font (neither bundled typeface includes it).
- An educational prototype, not production financial software.

## AI assistance (disclosure)

IAIB asks participants to disclose AI use. Full record, owner-confirmed: `docs/compliance/AI-USAGE.md`.

| Tool | Used for |
|---|---|
| **ChatGPT** (OpenAI) | Product research, requirements, architecture planning, and writing the engineering briefs for each phase |
| **ChatGPT Image Generation** (OpenAI) | Generating the RUVIA logo (symbol and full logo) |
| **Claude Design** (Anthropic) | Visual direction, prototypes and the approved V2.1 design source (landing page, workspace, finance engine, Lightfall port, reference tests) |
| **Claude Code** (Anthropic, Claude Opus 5.5) | The standalone implementation (RUVIA-001 to -003), verification (RUVIA-004) and release (RUVIA-005): code, tests, screenshots and engineering documents. Commits it helped write carry `Co-Authored-By: Claude Opus 5.5` |

Non-AI tools: axe-core and Lighthouse (automated audits), Playwright and Vitest (tests). The owner directed the
work, set the requirements and reviewed the changes. The running app uses no AI service.

## Licences and credits

- **RUVIA's own code and content:** © 2026 the RUVIA project owner, all rights reserved. No open-source licence
  is granted for RUVIA's own code; it is public for review and judging.
- **Lightfall** (`src/components/backgrounds/lightfall/`, and the copy in `reference/`): © 2026 David Haz / React
  Bits, **MIT + Commons Clause**, licence file kept beside the code. Used inside this website only; never
  distributed as a separate library or component package.
- **Fonts:** Hanken Grotesk and JetBrains Mono, SIL Open Font License 1.1 (licence texts in `public/fonts/`).
- **Libraries:** React, React DOM, React Router (MIT), GSAP (GreenSock standard no-charge licence), Vite,
  TypeScript and the test tools (their own licences, installed from npm).

Details and obligations: `THIRD_PARTY_NOTICES.md`.

## Educational disclaimer

RUVIA is an educational project. It is not a bank, does not hold or move money, does not connect to UPI or any
bank, and does not give financial or investment advice. Use fictional data.

## Engineering record

`docs/engineering/`: RUVIA-001 (migration), RUVIA-002 (financial workspace), RUVIA-003 (release hardening),
RUVIA-004 (independent verification), RUVIA-005 (release and deployment), each with evidence.

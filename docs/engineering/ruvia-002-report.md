# RUVIA-002 — CORE FINANCIAL WORKSPACE

**Status: PASS**, with the open owner decisions listed in §12 and the limitations in §13.

Date: 14 Dec 2026. Scope: Ignite AI Buildathon 2026, BUILD track, MoneyWise. Phase 2 of the standalone React app.
All results below were produced on this machine (macOS, Node 26.13.1, npm 11.20.0, Google Chrome via Playwright
`channel: 'chrome'`). Evidence files are in `docs/engineering/ruvia-002/evidence/`; screenshots are in
`docs/engineering/ruvia-002/screenshots/`. No marks are claimed, and the app is an educational prototype, not
production software.

---

## 1. Implementation summary

The V2.1 workspace (`reference/approved-v2.1/ruvia-v2-source/`) now runs as real React screens on one shared ledger.

- **Ledger.** `src/lib/ledger/ledgerStore.ts` is a small store (plain TypeScript, read through
  `useSyncExternalStore`). Changes are pure functions in `src/lib/ledger/operations.ts`: add, update, delete,
  restore (undo), set/remove goal, add/remove samples, import rows. `src/app/LedgerProvider.tsx` exposes the ledger
  and derived values (sorted history, summary, goal state, weekly comparison) through `useLedger()`. No Redux or
  Zustand.
- **View models.** `src/features/workspace/viewModels.ts` turns ledger values into the exact V2.1 display text. It
  is a port of V2.1's `renderVals()`, and a differential test runs the original `workspace-logic.js` side by side
  (§4).
- **Screens.** Overview, Transactions, Savings Studio, Insights, Capture and Settings
  (`src/features/workspace/*Screen.tsx`). They share one Add/Edit dialog, a detail drawer, confirm dialogs, a goal
  dialog, the help dialog, a toast with Undo, and storage banners (`WorkspaceDialogs.tsx`,
  `WorkspaceUIProvider.tsx`, `StorageBanners.tsx`).
- **Design.** The approved V2.1 CSS is used unchanged (generated `workspace.css`). New rules live in
  `migration.css` and are documented there. No new framework, component library, gradient or effect.
- **Landing.** The product showcase now uses two genuine captures of this workspace (light and dark).
- **Removed.** The Phase 1 engineering shells (`EngineeringShell.tsx`) and the showcase placeholder.

Commits: see §11.

## 2. Screen by screen

| Screen | What works | Evidence |
|---|---|---|
| **Overview** | Available balance, received, spent (GSAP count-up, final value for screen readers and under reduced motion); spending donut and legend (a category opens a filtered history); goal card with Rupee Path, progress, remaining, days, per day; three smart alerts; recent activity (5); empty states with "Load sample data" | `overview-1440-light/dark`, `empty-ledger-overview-1440`, `mobile-overview-390(-full)` |
| **Transactions** | Newest-first table (phone: list); search, type, category, date range (7 days, 30 days, this month, custom); removable filter chips; clear; count text; empty, no-match and invalid-range states; edit/delete per row; detail drawer | `transactions-1440`, `active-filters-1440`, `detail-drawer-1440`, `edit-dialog-1440`, `mobile-transactions-390`, `empty-ledger-transactions-1440` |
| **Add / Edit dialog** | Money in/out, amount, category (filtered by type), date (default today, no future), note; inline errors keep values; summary banner when 2+ fields are wrong; Enter submits; one save per submission; focus starts in Amount and returns to the opener | `add-dialog-1440`, `validation-errors-1440`, `mobile-add-form-390` |
| **Savings Studio** | Goal create/edit/remove; Rupee Path; stats; "What if?" simulator (never writes to the ledger) with "Use required ₹…/day" | `savings-1440`, `mobile-savings-390(-full)` |
| **Insights** | Spending share with bars and the calculation; savings progress; daily requirement (date-based); weekly comparison (last 7 days vs the 7 before) | `insights-1440` |
| **Capture** | CSV (≤ 1 MB, read in the browser only): header check, per-row validation and fixes, duplicate detection against saved records and inside the file, include/exclude, sample statement, example file, confirmed import | `capture-1440` |
| **Settings** | Theme; sample data load/remove (own records kept); CSV export (formula-safe); JSON backup download; restore with validation and confirmation; delete all (theme kept) | `settings-1440` |

## 3. IAIB F1–F6

"Desktop" = 1440×900, "Mobile" = 390×844 (Chrome emulation), production build, visible controls only. Test file:
`tests/browser/iaib-f1-f6.spec.ts` (8 tests × 2 viewports = 16, all passing).

| Feature | Desktop | Mobile | Evidence | Issues |
|---|---|---|---|---|
| F1 Add a validated entry | Pass | Pass | `F1 · add income and expense…`, `F1 · invalid entries are rejected…` | None found |
| F2 Saved history (refresh + browser reopen) | Pass | Pass | `F2 · history newest first, kept after refresh`, `F2 · records survive closing and reopening the browser` (persistent Chrome profile in a temporary directory, closed and relaunched) | Per-browser-profile storage by design |
| F3 Edit and delete | Pass | Pass | `F3 · edit and delete a record…` (scenarios C, D, E through the UI, then reload) | Undo window = toast lifetime (6 s), as V2.1 |
| F4 Search + category + date range | Pass | Pass | `F4 · search, category, type and date filters…` | Filters reset on reload (as V2.1) |
| F5 Totals, chart, target amount + date, progress | Pass | Pass | `F5 · dashboard totals, category chart and a dated goal…` | None found |
| F6 ≥ 2 data-driven alerts, ≥ 1 date-based; daily need; category share | Pass | Pass | `F6 · smart alerts follow transactions and the goal date`; midnight rollover test | None found |

CSV import is not counted towards F4, and Settings is not counted towards F6 (per the authoritative definitions in
`docs/compliance/iaib-matrix.md`).

## 4. Financial correctness

All amounts are integer paise. The brief's scenarios are tested twice: as pure logic
(`tests/unit/financial-correctness.test.ts`) and through the browser UI (F3, F5, F6).

| Scenario | Expected | Unit | Browser |
|---|---|---|---|
| A: ₹4,500 in; food 820, entertainment 615, travel 410, other 205 | Balance ₹2,450; 40/30/20/10 % | Pass | Pass (F3 end state, F5) |
| B: target ₹5,000 in 25 days | 49 %, ₹2,550 remaining, ₹102/day | Pass | Pass (F5, F6) |
| C: add ₹100 food | Spent ₹2,150, food 42.79 % (shown 43 %), ₹106/day | Pass | Pass (F3, F6) |
| D: edit it to ₹150 | Spent ₹2,200, ₹108/day, same record (no duplicate) | Pass | Pass (F3, F6: "₹2,700.00 ÷ 25 days = ₹108.00") |
| E: delete, then undo | A restored; undo restores D | Pass | Pass (F3) |

Edge cases (unit): zero records; income only; negative balance; ₹0.10 + ₹0.20 = ₹0.30 exactly; goal expired, due
today, achieved (never NaN/Infinity); same-date ordering; the 7-day window includes today and excludes day −7;
midnight changes the daily amount; invalid inputs keep the V2.1 messages; the simulator never changes data.

**Parity with V2.1.** `tests/unit/workspace-view-models.test.ts` runs the original `workspace-logic.js` with the
original engine and compares every display value on 10 datasets, plus the simulator, filters, CSV import, delete
text and the Rupee Path curve (18 tests). The engine parity suite from Phase 1 (`finance-parity.test.ts`, 300
generated ledgers, 5,000 amounts) still passes.

**Corrections to V2.1** (each documented in code and covered by a regression test):

1. Percentages were computed with floating-point division before rounding, so some values were off by one
   (₹1,450 of ₹5,000 showed 28 % instead of 29 %; an exact 28.5 % share rounded down). Now computed as
   `part × 100 / whole` on integer paise.
2. Fixing one of two identical CSV rows left a stale duplicate flag on the other row. Every row is now re-checked.
3. CSV export could produce cells a spreadsheet would run as formulas (`=`, `+`, `-`, `@`, tab, CR). Those cells are
   now prefixed with `'`. Stored notes are unchanged.
4. The desktop dialog entrance tween rewrote the CSS centring transform. On some screens the dialog ended 287 px low,
   with Save below a 900 px window. Dialog and toast now tween CSS `translate`
   (`riseIn()` in `src/hooks/useReducedMotion.ts`). A browser test fails on the old code and passes on the new.
5. Storage robustness (next section): corrupt data overwritten on first save; quota failure stopping saves
   permanently; repeated sample loads duplicating records; sample-goal removal matched by name; skipped invalid
   records never surfaced; a second tab's changes being lost.

## 5. Persistence and recovery

- **Key and shape unchanged:** `localStorage['ruvia.v1']` =
  `{app:"RUVIA", version:1, savedAt, transactions, goal}`. The theme stays in `ruvia.theme`. `localStorage.clear()`
  is never called; "Delete all" writes an empty ledger and keeps the theme.
- **Corrupt data** is kept as it is. A banner offers to download the unreadable text and to "Start fresh" (with
  confirmation). Until then, new changes are not written over it, and the toast says so.
- **Invalid single records** are skipped and counted; the original text stays downloadable.
- **Refused write** (storage full): the change stays on screen for the visit, is marked "not saved", and is
  retried on the next change.
- **No storage** (blocked): the workspace works for the visit and says nothing is saved.
- **Other tab:** a commit re-reads storage and, if another tab saved first, applies the change on top of that
  newer data. Storage events from other tabs refresh the screen.
- **Date rollover:** "today" is re-checked every 30 s and on focus/visibility, so day counts and daily amounts move
  at midnight without a reload.
- Browser tests: `workspace-data.spec.ts` › Storage recovery (3), midnight test, settings data tools (3).

## 6. Optional features

Present and tested: dark/light/system theme; fictional sample data (load once, remove keeps own records, and the
sample goal is removed only if it is the one loaded with the samples); CSV import with fixes and duplicate checks;
CSV export; JSON backup and restore; savings simulator; weekly comparison alert; category drill-down from the
chart; help dialog. Not added (out of scope): OCR, accounts, sync, AI features, payments.

## 7. Phase 1 regression

All Phase 1 browser tests still pass (landing 13 + 1 new, Lightfall 5, workspace 6, Strict Mode 1 + 1 new).
Two Phase 1 assertions checked the placeholder shells and became obsolete once the screens were real. They were
replaced with stronger checks, each with a comment in `tests/browser/workspace.spec.ts`:

- "IN DEVELOPMENT · RUVIA-002 visible" → the empty Transactions state works, and no placeholder text appears on
  any route.
- "Add dialog says 'not migrated yet'" → the dialog is a real form: Amount focused, Money out default, Save is a
  submit button, focus returns to the opener.

No other assertion was changed or weakened.

## 8. Test counts

| Suite | Result |
|---|---|
| Vitest (`npm test`) | **87 passed**, 8 files: view models 18, financial correctness 24, storage 11, engine parity 7, landing model 8, UI primitives 8, V2.1 engine 9, reference wrapper 2 |
| Reference (`npm run test:reference`) | **9 + 15 passed** (original V2.1 suites, untouched) |
| Playwright (`npm run test:e2e`) | **59 passed** (F1–F6 16, workspace data 16, landing 14, workspace 6, Lightfall 5, Strict Mode 2) |

Evidence: `evidence/regression-final.txt` (all commands; Playwright 58 at that point) and `evidence/e2e-final.txt`
(final Playwright run, 59, after the second Strict Mode test was added). Baseline before Phase 2:
`evidence/baseline-phase1.txt`.

## 9. Typecheck, lint, build

`npm run typecheck`: pass. `npm run lint`: pass. `npm run build`: pass (JS 531.30 kB, 170.19 kB gzip; CSS 45.40 kB,
7.96 kB gzip). `node scripts/extract-css.mjs --check`: pass (approved CSS unchanged). Vite warns that the main
chunk is over 500 kB (see §14).

## 10. Screenshots

`docs/engineering/ruvia-002/screenshots/` (22 PNGs, produced by `tests/browser/ruvia-002.capture.ts`, production
build, fixed date 14 Dec 2026, fictional sample data):
`overview-1440-light`, `overview-1440-dark`, `transactions-1440`, `add-dialog-1440`, `edit-dialog-1440`,
`detail-drawer-1440`, `active-filters-1440`, `savings-1440`, `insights-1440`, `capture-1440`, `settings-1440`,
`empty-ledger-overview-1440`, `empty-ledger-transactions-1440`, `validation-errors-1440`, `mobile-overview-390`,
`mobile-overview-390-full`, `mobile-add-form-390`, `mobile-transactions-390`, `mobile-savings-390`,
`mobile-savings-390-full`, `landing-showcase-light`, `landing-showcase-dark`.
Landing showcase images: `public/images/workspace-light.png`, `workspace-dark.png` (2852×1840).

## 11. Git commits (local only; nothing pushed or deployed)

| Commit | Content |
|---|---|
| `ffba12f` | Ledger store, operations, view models, LedgerProvider, unit tests; IAIB mapping correction |
| `5b686da` | Workspace screens, dialogs, banners; phone bottom-bar fix |
| `f4322c5` | F1–F6 and data/recovery browser suites; dialog centring fix |
| `87b16c7` | Real showcase captures and evidence screenshots |
| `be2308c` | Strict Mode workspace check; regression evidence |
| `3c2d8bb` | Privacy pass, licence review, compliance docs, README |
| `HEAD` (latest) | This report and the Phase 3 handoff |

No history was rewritten.

## 12. Licence and privacy

- **Lightfall** (React Bits, © 2026 David Haz) is **MIT + Commons Clause, not plain MIT**. The local licence matches
  upstream word for word. RUVIA's use inside its own website fits the licence as written. **Owner decision needed
  before the repository is public:** the licence does not say whether publishing the ported source in a public
  repository counts as "redistributing the component". Options are listed in `THIRD_PARTY_NOTICES.md`. Notices are
  kept; the renderer is unchanged. This is an engineering reading, not legal advice.
- **Privacy scan of tracked files:** no secrets, keys, tokens or email addresses. Absolute machine paths containing
  the macOS account name were in four evidence/doc files; they are now redacted, with a note in each file.
  `.claude/launch.json` (local tooling) is untracked and `.claude/` is ignored.
- **Already in commit history (flagged, not rewritten):**
  1. Those absolute machine paths are in the content of earlier commits (`a260811`, `8333723`, `ffba12f`, `be2308c`; removed from the current files in `3c2d8bb`).
  2. **Every commit's author and committer is a personal Gmail address**, from the local Git configuration.
     If the repository is pushed publicly, that address becomes public.
  3. `.claude/launch.json` was committed in `703fb45`. It holds only dev-server commands.
  Before any public push the owner may want to set a no-reply address and decide whether to rewrite history. That
  was not done here, because the brief forbids history rewrites in this phase.
- **Data handling:** no network calls beyond the site's own origin; CSV and backup files are read in the browser;
  no analytics; fictional data only; no financial advice (Insights states this).

## 13. Limitations

- Verified in Google Chrome on macOS (desktop and emulated phone/tablet widths) only. Not yet run on Safari,
  Firefox or physical phones.
- Data is per browser profile and origin; no sync or server backup (by design). Clearing site data removes it.
- Undo lasts as long as its toast (6 s); filters are not kept across reloads (both as V2.1).
- The main bundle is 531 kB (170 kB gzip) in one chunk, and source maps are emitted in `dist/`.
- An automated accessibility audit (axe) and screen-reader testing have not been run. Keyboard flows, focus
  handling, labels and live regions are covered by the browser tests.
- Design additions to the frozen V2.1 design, kept minimal and documented in code:
  - the active-filter chip row (V2.1 computed chips but did not render them)
  - banners for refused writes and skipped records
  - the phone content area filling the screen height, so the bottom bar sits at the edge on short pages
  - the dialog entrance fix (§4)
  The stretched alert tag on Overview is unchanged V2.1 styling.

## 14. Phase 3 recommendation

Proceed to Phase 3 with: cross-browser and real-device testing (Safari iOS, Chrome Android, Firefox);
an accessibility audit (axe + VoiceOver/TalkBack); performance (split the GSAP/Lightfall landing code from the
workspace, decide on production source maps); and the owner decisions in §12 before any public repository or
deployment. Details: `docs/engineering/ruvia-003-handoff.md`.

## 15. Plain-language explanation

**React state and the ledger.** All money records live in one place, the *ledger*: a list of transactions plus an
optional savings goal. Screens never keep their own copies. They ask `useLedger()` for the current ledger and for
values worked out from it (totals, goal progress, last week's spending). When something changes, the screen calls
an action such as "add this transaction". The action builds a *new* ledger from the old one (it never edits the
old one in place), saves it, and tells React that the ledger changed. React then redraws every screen that uses it.

**Integer paise.** Amounts are stored as whole numbers of paise (₹1 = 100 paise), so ₹120.50 is stored as 12050.
Computers cannot store some decimal fractions exactly (0.1 + 0.2 is not exactly 0.3 in floating point), but whole
numbers add up exactly. Rupees are shown only at the last step, when text is put on screen.

**localStorage.** The browser gives each website a small private store that survives refreshes and restarts.
RUVIA writes the whole ledger there, as text, under the name `ruvia.v1`, after every change. When the page opens
it reads it back. If the text can't be read, RUVIA keeps it untouched and asks you what to do. If the browser
refuses to save, RUVIA tells you rather than pretending it saved.

**Balances.** Money received = the sum of all "money in" amounts. Money spent = the sum of all "money out"
amounts. Available balance = received − spent. All of it is recalculated from the full list every time, so it
can never drift out of step with the records.

**Alert calculations.**
- **Category share** = that category's spending ÷ total spending × 100. Example: ₹820 ÷ ₹2,050 = 40 %.
- **Goal progress** = the available balance (counted as zero if negative) ÷ the target, capped at 100 %.
- **Daily saving needed** = (target − balance) ÷ days left, rounded *up* to a whole rupee so that the goal is
  reached. Example: ₹2,550 ÷ 25 days = ₹102 a day. Days left count from today's date, and today is re-checked
  regularly, so the figure changes at midnight on its own.
- **Weekly comparison** = spending over the last 7 days (today included) against the 7 days before that.

**How changes propagate.** Example: you edit a ₹100 snack to ₹150.
1. The edit action replaces that one record in a new ledger, keeping its identity.
2. It saves the new ledger to localStorage.
3. React is notified, and every number above is worked out again from the new list.

As a result the Overview total, the donut chart, the goal card, the alerts, the Insights working and the history
row all show ₹150 straight away, and still do after a reload.

# RUVIA-002 — Phase 2 handoff: workspace migration

For the engineer (or agent) who migrates the V2.1 workspace screens into the standalone app. Read
`docs/engineering/ruvia-001-report.md` first. The design freeze still applies: the target is
`reference/approved-v2.1/ruvia-v2-source/src/workspace-template.html` + `workspace-logic.js`, reproduced exactly.

## 1. Architecture as of RUVIA-001

```
src/
  main.tsx                 font + CSS imports, StrictMode, <App/>
  app/                     ThemeProvider, router (routes.tsx), Root (ScrollRestoration), NotFoundPage
  layouts/WorkspaceLayout  .rv shell: header, sidebar (collapse + indicator), bottom bar, help + add dialogs
  features/landing/        landing sections + landingModel.ts (pure)
  features/workspace/      WorkspaceScreens.tsx (6 shells), EngineeringShell.tsx  ← Phase 2 replaces these
  components/ui/           Button/ButtonLink/IconButton, FormField/Input/SegmentedControl, Dialog/Drawer,
                           Toast/EmptyState/ErrorState, Icon (+ the V2.1 IC path map in icons.ts)
  components/brand/        BrandSymbol, FullLogo
  components/backgrounds/  Lightfall (landing only)
  hooks/                   useTheme, useReducedMotion (prefersReducedMotion), useDocumentTitle
  lib/finance|dates|validation|import|storage/   the engine (pure TypeScript, integer paise)
  types/ledger.ts          Transaction, Goal, LedgerFile, BackupFile, TxForm, TxType, TxSource
  styles/                  workspace.css (generated, scoped :where(.rv)), landing.css, fonts.css, migration.css
```

Routes: `/app` → overview, `/app/transactions`, `/app/savings`, `/app/insights`, `/app/capture`, `/app/settings`.
V2.1 used one `screen` state value; it is now the URL. `goCategory(name)` in V2.1 becomes
`navigate('/app/transactions')` plus filter state (see §6 for where filters live).

## 2. Engine interface

`src/lib/finance/index.ts` exports `RV`, with the same member names as V2.1's global `RV`, so `workspace-logic.js`
calls translate one to one:

| Area | Functions |
|---|---|
| Categories | `INCOME_CATS`, `EXPENSE_CATS`, `CAT_COLORS`, `CAT_ICON`, `MAX_PAISE` |
| Money | `parseAmount(str)` → `{paise}` / `{error}`; `inr(paise, {paise?, sign?})` |
| Dates | `today()`, `dateStr`, `parseDate`, `addDays`, `daysBetween`, `fmtDate(d, withYear)`, `MONTHS` |
| Validation | `validateTx(form, today)` → `TxValidation` (`ok`, `errors`, see `src/lib/validation/transaction.ts`) |
| Totals | `summary(txs)`, `goalState(goal, balance, today)`, `weekly(txs, today)` |
| Lists | `sortTx`, `filterTx(txs, filters, today)` |
| CSV | `parseCSV`, `importPreview(text, existing)`, `toCSV(txs)`, `dupKey` |
| Backup | `validateBackup(obj)` |
| Samples | `sampleData(today)` → `{txs, goal}` (13 records, `source: 'sample'`) |

Every function is pure and proven equal to the V2.1 engine by `tests/unit/finance-parity.test.ts`. Do not change
behaviour here without changing the V2.1 assertions' owner-approved expectations first.

## 3. Ledger schema and storage contract

`localStorage['ruvia.v1']` — **do not rename or reshape** (types in `src/types/ledger.ts`; `note`, `source`, `created` are optional):

```json
{ "app": "RUVIA", "version": 1, "savedAt": "ISO-8601",
  "transactions": [{ "id": "…", "date": "YYYY-MM-DD", "type": "income|expense", "category": "…",
                     "amountPaise": 12345, "note": "…", "source": "manual|csv|sample|ocr", "created": 1765600000000 }],
  "goal": { "id": "…", "name": "…", "targetPaise": 500000, "targetDate": "YYYY-MM-DD" } | null }
```

`localStorage['ruvia.theme']` — `light|dark|system`, owned by `ThemeProvider`. Do not write it from the workspace;
call `useTheme().setPref()`.

`src/lib/storage/ledgerStorage.ts` (V2.1 `load()` / `persist()` / `commit()`):

- `loadLedger(storage?)` → `{status:'ok', txs, goal, skipped}` | `{status:'corrupt', raw}` (raw text kept, nothing
  overwritten) | `{status:'unavailable'}` (private mode / quota / disabled).
- `persistLedger(txs, goal, storage?)` → `true` / `false`. Never throws. `false` must show the V2.1
  "not saved" banner; never report a save that did not happen.
- `ledgerFile(txs, goal)` builds the record (also the backup file format).
- `withoutSamples(txs)` for "Remove sample records".

Storage is per origin: `localhost:5173`, `localhost:4173` and a deployed domain each have their own data. Data from
the Claude Design preview does not appear in the standalone app; use Settings → Backup/Restore to move it.

## 4. What exists for the screens

- Layout, nav, theme control, help dialog: done (`WorkspaceLayout`).
- `Dialog` / `Drawer`: V2.1 modal behaviour (GSAP entrance, focus after 30 ms, Tab trap, Escape, focus return).
  V2.1 also submits the form on Enter inside an input — add that in the transaction and goal forms.
- `Toast`: 6 s, 9 s for `warn`, optional Undo action.
- `Button` variants, `FormField` (label/hint/error ids), `SegmentedControl` (`.tabs2`), `EmptyState`, `ErrorState`.
- `Icon` + `IC` paths; `CAT_ICON` gives the category → icon name.

## 5. Screens to build (V2.1 `workspace-template.html` sections)

| Route | V2.1 content | IAIB features served (corrected in RUVIA-002) |
|---|---|---|
| Header / bottom bar "Add transaction" | Transaction form dialog (replaces the "not migrated yet" notice) | **F1** add an entry |
| `/app` | Balance/in/out counters, spending-by-category chart, goal card with progress, smart alerts, recent list | **F5** dashboard and goal, **F6** smart alerts, F2 (recent list) |
| `/app/transactions` | Saved history newest first, search, type/category/date filters + chips, detail drawer, edit, delete with undo | **F2** saved history, **F3** edit and delete, **F4** filter or search |
| `/app/savings` | Goal target amount and date, progress, Savings Studio path, what-if simulator | **F5** goal (target, date, progress) |
| `/app/insights` | Category share, goal gap, daily requirement (date-based), weekly comparison, with calculations | **F6** smart alerts (explained) |
| `/app/capture` | CSV import with preview, fixes, duplicates | Optional enhancement (does **not** satisfy F4) |
| `/app/settings` | Appearance, sample data, export, backup, restore, delete all, recovery | Supporting tools (does **not** satisfy F6) |
| Help dialog | Restore the "Load sample data" button with its V2.1 confirm text | — |

> Correction (RUVIA-002): the first version of this table linked F1 to Overview/Transactions, F3 to Savings,
> F4 to Capture and F6 to Settings. That was wrong. The authoritative mapping is the MoneyWise problem
> statement as summarised in `docs/compliance/iaib-matrix.md`: F3 is transaction edit/delete (not goal
> editing), F4 is search and filters on the history (not CSV import), F6 is data-driven alerts (not Settings).

`workspace-logic.js` is **not yet ported**: `renderVals()` (lines ~231–500) builds each screen's view model, and
`GPATH`, `paintCounters`, alert rules, chip labels and confirm texts live there. Port these into pure functions
(e.g. `src/features/workspace/viewModels.ts`) and test them against `renderVals()` the way
`landing-model.test.ts` does for the landing page.

## 6. Suggested implementation order

1. `useLedger` hook / context: state `{txs, goal, storageOK, corrupt, skipped}` from `loadLedger`; `commit(txs, goal,
   msg, undo)` = persist + toast. Unit-test with a fake storage.
2. View-model functions from `renderVals()` + parity tests.
3. Transaction form dialog (F1) → overview → transactions list/filters/drawer (F2).
4. Savings (F3), insights (F5), capture/CSV (F4), settings data tools (F6).
5. Browser tests for F1–F6 (the 15 V2.1 journey checks are the checklist), plus the existing 25.
6. Capture the two product-showcase screenshots from the finished workspace with sample data (if the owner has
   no originals) and set them in `showcaseAssets.ts`.
7. Re-run the full screenshot set and the RUVIA-001 checks.

Filters: V2.1 keeps them in component state and resets them on reload. Keeping them in a context (not the URL)
matches that; URL query parameters would be a behaviour change that needs owner approval.

## 7. Regression risks

- **CSS scoping.** Workspace markup must sit inside `.rv` (it does, via `WorkspaceLayout`). Do not add global
  selectors; new rules go in `migration.css` with a reason. Re-run `node scripts/extract-css.mjs --check`.
- **Strict Mode.** Effects run twice in development. GSAP tweens must be created in effects with cleanup
  (`gsap.context().revert()` or `tween.kill()`); V2.1 counter tweens (`tw_bal`, …) must be killed before a new one.
- **Counters.** `paintCounters` animates from the previous value; with reduced motion it sets the final value
  directly. Tests must read the final text, not mid-animation values.
- **Storage.** Never call `localStorage.setItem` directly; go through `persistLedger`. Never clear storage in tests
  outside a fresh browser context.
- **Undo.** V2.1 undo restores the previous `txs` array; keep the closure, do not re-read storage.
- **Toasts and timers.** Clear timers on unmount (the V2.1 Node tests needed ~9 s to exit because of them).
- **Mobile bottom bar.** `.bnav` is sticky, not fixed; verify it sits at the screen bottom once screens have content.
- **Dates.** Always pass `RV.today()` from one place per render so a midnight rollover cannot split a view.
- **Unsafe HTML.** Notes and CSV text are user data: render as text only, never `dangerouslySetInnerHTML`.

## 8. Commands

```bash
npm run dev            # http://localhost:5173
npm test               # Vitest
npm run test:e2e       # Playwright (builds, serves on 4173 and 5174)
npm run test:reference # untouched V2.1 tests
npm run screenshots
```

Stop any running `npm run dev` before `npm run test:e2e`: Vite 8 allows one dev server per project.

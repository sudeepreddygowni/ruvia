# RUVIA-005C — Real user experience, sample data and product hardening

15 Dec 2026. Scope: the owner could not find how to remove sample data, and removing it had to be proven safe for
everything the user owns. Then a structured audit of the whole product from a real user's point of view, with
corrections for confirmed problems. Design freeze respected: no new visual components; every new control uses the
existing RUVIA classes (`.banner`, `.acts`, `.btn.s`, `.chip[aria-pressed]`, `.smp`, `ErrorState`).
Evidence: `docs/engineering/ruvia-005c/`. No score is claimed; no implementation guarantees any particular rating.

| | Status |
|---|---|
| Owner issue (remove sample data) | **Fixed:** one shared "Remove sample data" action on Overview, Transactions and Settings |
| Data safety (P0) | **Fixed:** explicit, persisted provenance; user records and user goals are never removed with samples |
| Acceptance scenario (§20) | **Pass** on desktop and phone (Chrome), and on WebKit, through visible controls |
| Regression (fresh clone) | **Pass:** 140 unit, 9 + 15 reference, 111 Chrome e2e, 96 cross-browser, 0 vulnerabilities |
| Independent suite | **Pass:** 28 / 28 against the local production build (the 24 production checks + 4 crash checks) |
| Preview deployment | See §16 |
| Production | **Unchanged** until the owner approves (§16, §17) |

## 1. Reproduction (before)

Fresh browser profile, production `https://ruvia-nu.vercel.app` (commit `8fda614`), visible controls only
(`before/*.png`; script `repro.indep.ts` in the working notes):

1. Empty Overview → "Load sample data" (`before/01-empty-overview.png`).
2. Own records added; Overview and Transactions had **no** remove control and no sign that totals included fictional
   records apart from a small "SAMPLE DATA" chip in the header (`02`, `03`). Count of remove controls on Overview: 0;
   on Transactions: 0.
3. The only way out was Settings → "Remove" (`04`).
4. A sample record was edited (₹300 pizza): no explanation that it was still a sample.
5. The sample goal was personalised ("My new cycle"); the confirmation said:
   "13 records labelled SAMPLE will be removed… The sample goal “My new cycle” is removed too." (`05`)
6. After removal: balance ₹1,000; the **personalised goal was gone**, and the edited record silently removed (`06`).

## 2. Root cause

- **Goal ownership was inferred, not recorded.** A goal counted as a sample when its id (`g<stamp>`) matched the stamp
  of a sample record. Editing a goal kept its id, so a goal the user had made their own was still "the sample goal"
  and was deleted. Once every sample record was deleted, the link was gone and the untouched sample goal was no
  longer recognised either.
- **The saved-data reader dropped unknown goal fields.** `validateBackup` rebuilt the goal from four known fields, so
  any ownership field would have been lost on reload or restore (latent; found while designing the fix).
- **Discoverability.** Removal lived in one Settings row labelled "Remove", with no notice near the totals.
- **Edited samples** kept `source: 'sample'` (correct) but nothing told the user, and there was no way to keep one.
- **Stale Undo:** Undo after deleting a sample put it back even if sample data had since been removed (e.g. in another
  tab), re-introducing one fictional record.

## 3. Sample lifecycle (after)

| State | What the user sees |
|---|---|
| Empty ledger | "Add your first transaction" and "Load sample data". Copy: the 13 records are fictional, labelled SAMPLE, and "Remove sample data" takes them out in one step. Nothing loads by itself; no onboarding. |
| Samples loaded | Compact notice under the totals (Overview) and above the list (Transactions): "Sample data is active. Your totals include 13 fictional example records, labelled SAMPLE." + **Remove sample data**. Header chip "SAMPLE DATA". SAMPLE tags in the table, the phone list, the drawer and on a sample goal. |
| Mixed | Notice states both counts: "…13 fictional sample records and 3 records of your own." Transactions offers "Show only my records" / "Show only samples" / "Show all records" — list views only; the existing note says totals always include every record, and a chip shows the view is active. |
| Removal | Same flow from Overview, Transactions and Settings (`ui.askRemoveSamples` → one ledger operation `removeSamples`). Confirmation "Remove sample data?" with counts worked out when it opens: "13 fictional sample transactions will be removed. Your 5 own transactions stay exactly as they are. Your savings goal “…” will be kept." Buttons: Cancel (initial focus) / Remove sample data. |
| After removal | Totals, chart, history, weekly figures, goal, alerts, counts and notice update at once. Message from what the operation actually did (it can differ from the dialog if another tab changed data): "13 sample transactions removed. Your 5 own transactions are unchanged." A failed save says "Not saved…" and is never reported as saved. Samples can be loaded again; they are added alongside, never replacing anything. |
| Loading twice | Settings "Load sample data" is disabled while samples exist; Help's loader says "Sample data is already loaded." No duplicates. |

## 4. Provenance

- **Transactions:** `source` already existed (`'sample' | 'manual' | 'csv'`). Unchanged; now used as the only test.
- **Goals:** new optional `source: 'sample' | 'user'` (`src/types/ledger.ts`). "Load sample data" creates
  `source: 'sample'`. Creating a goal, or saving a changed name, amount or date, makes it `'user'`. Saving the sample
  goal unchanged keeps it a sample (the dialog says so).
- **Never** by merchant, category, amount, date, note, name or similarity. A user goal called "Wireless headphones" is
  kept (unit test "6").
- **Keep as my own transaction** (edit dialog toggle, or drawer button) sets the record's `source` to `'manual'`;
  id, values and creation time are unchanged. It then survives removal, refresh and backup.
- **One operation:** `removeSamples(ledger) → { ledger, plan }` in `src/lib/ledger/operations.ts`, run through
  `LedgerStore.commit`, which re-reads storage first if another tab saved, so the plan is computed on the newest data.
- **Undo:** `undoDelete` refuses to restore a sample record if sample data was present after the deletion and none
  remains now (it was removed in the meantime). Own records always restore.

## 5. Backward compatibility

- Storage key `ruvia.v1` and backup format version 1 unchanged. The goal field is additive and optional.
- Data saved before 005C loads unchanged. A goal without `source` is the user's own. If it looks like an old sample goal
  (id linked to sample records), it is **kept** — never auto-deleted — and the confirmation says why:
  "it was set before RUVIA labelled sample goals, so it is treated as yours. Remove it in Savings Studio if you don't
  want it." Nothing is written behind the user's back (browser test: the saved goal is deep-equal to the old one after removal).
- Backups: older files (no goal `source`) restore as before. An unknown `source` value is refused on restore
  ("the goal has an unknown owner") and dropped when reading saved data, so it can never mark a goal as a sample.
- CSV: the usual 5 columns unchanged. Full export adds an optional `source` column; files without it import as before.
- Contract changes (internal; all callers and tests updated): `isSampleGoal(goal)` (was `(goal, txs)`);
  `removeSamples` returns `{ ledger, plan }`; `setGoal(…, editing)`; `Filters.source`; `saveGoal` result includes the
  saved goal; `toCSVExport(txs, { withSource })`; `ImportRow.sample`.

## 6. Before / after screenshots

- Before (production, 8fda614): `docs/engineering/ruvia-005c/before/01…06`.
- After (this build, Chrome emulation): `docs/engineering/ruvia-005c/after/`, for 320, 390, 430, tablet (768) and
  desktop (1440), light and dark: `01-overview-sample-notice`, `02-transactions-labels`, `03-remove-confirmation`,
  `04-after-removal` (40 files, captured by the width sweep with `RUVIA_CAPTURE=1`).

## 7. Persona audit

Each persona started from a realistic state and used visible controls (in-app browser and Playwright, Chrome; WebKit
for the cross-browser run). Findings link to §8.

| Persona | Start → tasks | Findings |
|---|---|---|
| A. First-time student | Empty profile → add first record, read empty states | No onboarding needed; validation is clear ("Choose a category."). Sample copy now says fictional + removable (D3). |
| B. Curious explorer | Empty → load samples → explore → remove | D3 (no way out except Settings), D9 (rounded shares). Fixed. |
| C. Returning student | Own records + goal → load samples → remove | D1 (goal lost when personalised). With an untouched user goal it was kept already. Fixed. |
| D. Frequent mistakes | Edit / delete / undo, cancel dialogs | D4 (edited sample silently removed), D6 (stale Undo). Cancel changes nothing (tested). |
| E. Weeks of mixed data | Samples + many own records → find own records, export | D7 (phone list had no SAMPLE label), D8 (CSV mixed samples), mixed state unclear (D3). Fixed. |
| F. Low-end phone | 320 × 568 | D11 (Settings rows squeezed), D13 (drawer actions off-screen after the new note). Fixed. Toast over sheet: L1, fixed in 005D. |
| G. Keyboard only | Tab/Enter through removal | D12 (focus lost on `<body>` after removal). Fixed. Safari Tab behaviour: L2. |
| H. Backup recovery | Mixed backup → delete all → restore → remove | D2 (ownership would be lost on reload/restore). Fixed; restore keeps every owner. |
| I. Judge, no instructions | Landing → workspace, poke around offline | D14 (blank page when a screen's code can't be downloaded). Fixed. Notice and header chip make sample state obvious. |

## 8. Severities and status

Fixed = corrected and covered by a regression test. P0 data loss/security/privacy · P1 broken mandatory feature or
significant usability · P2 confusing flow, poor recovery, meaningful accessibility · P3 polish.

| # | Sev | Defect | Status | Regression evidence |
|---|---|---|---|---|
| D1 | P0 | Personalised sample goal deleted with sample data | Fixed | unit "goal ownership 1–6"; e2e §20 step 6, backup test |
| D2 | P0 (latent) | Goal ownership dropped by the saved-data reader | Fixed | unit "provenance survives saving and loading"; e2e §20 steps 5, 7 |
| D3 | P1 | Removal only in Settings; no notice that totals include samples | Fixed | e2e §20, Transactions, Settings tests |
| D4 | P1 | Edited samples silently removed; no way to keep one | Fixed | e2e "edited samples"; unit keepAsOwn |
| D5 | P2 | Untouched sample goal not recognised after its records were deleted | Fixed | unit "goal ownership 5" |
| D6 | P2 | Stale Undo restored a sample after removal (incl. other tab) | Fixed | unit "stale Undo"; e2e two-tab stale Undo |
| D7 | P2 | Phone list without SAMPLE labels | Fixed | e2e width sweep (label in `.txlist`) |
| D8 | P2 | CSV export mixed samples with own records; re-import made them own | Fixed | unit CSV; e2e CSV round trip |
| D9 | P3 | Rounded category shares could total 99/101% without a word | Fixed | unit "rounded shares" |
| D10 | P2 | Settings "Load"/"Remove" vague; removal close to "Delete all" in wording | Fixed | e2e Settings test |
| D11 | P2 | Settings rows squeezed in narrow cards (phone, tablet) by the new labels | Fixed (found during this work) | e2e width sweep (description ≥ 240 px) |
| D12 | P2 | Keyboard focus lost after removal (the button disappears) | Fixed | e2e width sweep (`#rv-main` focused) |
| D13 | P2 | Drawer Edit/Delete pushed off-screen at 320 px by the new sample note | Fixed (found during this work) | existing e2e "reachability at 320px" |
| D14 | P2 | A screen whose code could not be downloaded showed a blank page | Fixed | e2e "connection lost" (2) |
| D15 | P3 | "1 saved record … alongside them" | Fixed | — (text only) |

D14 root cause: when a lazily loaded route's `lazy()` rejects, React Router keeps the route marked as loading and
renders the root `HydrateFallback` (which renders nothing) instead of the route's error boundary. The screen loader
now resolves to an explanation instead of rejecting; route error boundaries cover errors while rendering.

## 9. Corrections (files)

Data: `src/types/ledger.ts`, `src/lib/ledger/operations.ts`, `src/lib/finance/ledger.ts` (sample goal source,
`filterTx` source), `src/lib/storage/backup.ts`, `src/lib/import/csv.ts`. Wiring: `src/app/LedgerProvider.tsx`,
`src/hooks/useLedger.ts`, `src/features/workspace/WorkspaceUIProvider.tsx`, `workspaceUi.ts`, `viewModels.ts`.
UI: `parts.tsx` (`SampleNotice`), `OverviewScreen`, `TransactionsScreen`, `SavingsScreen`, `SettingsScreen`,
`WorkspaceDialogs`, `WorkspaceLayout` (chip). Recovery: `src/app/RouteError.tsx`, `src/app/routes.tsx`,
`src/components/ui/focus.ts` (shared focus fallback, moved from the toast). CSS: one additive rule in
`src/styles/migration.css` (row wrap); `workspace.css` untouched (`extract-css --check` passes).
The ledger store and its cross-tab logic are unchanged.

## 10. Acceptance results (§20)

`tests/browser/sample-lifecycle.spec.ts`, "§20 acceptance scenario", desktop 1440 × 900 and phone 390 × 844, in Chrome
(`npm run test:e2e`) and WebKit (`npm run test:cross`). All through visible controls; storage only read.

| Step | Expected | Result |
|---|---|---|
| 1 | Empty ledger, both starts, nothing loaded | Pass |
| 2 | 13 records; ₹4,500 in, ₹2,050 out, ₹2,450 | Pass |
| 3 | + ₹1,000 / ₹120 food / ₹80 travel → ₹3,250 | Pass (₹5,500 in, ₹2,250 out) |
| 4 | Personalise goal | Pass ("My new cycle", saved `source: 'user'`) |
| 5 | Refresh | Pass |
| 6 | Remove via Overview → 3 records, ₹1,000 / ₹200 / ₹800, Food 60 % / Travel 40 %, goal kept, no indicator, no sample goal | Pass |
| 7 | Close and reopen the browser | Pass (new browser context with only site data carried over; identical ledger) |
| 8 | Reload samples → 3 records and goal untouched | Pass (16 records; the 3 records and the goal deep-equal to before) |
| 9 | Remove again → same 3 records | Pass |

Separate tests: Transactions removal and own/sample views; Settings; edited samples (editor and drawer); CSV round
trip; mixed backup restore; two tabs with a confirmation opened before another tab added a record; stale Undo across
tabs; refused save during removal (warning, storage unchanged, samples still there after reload); data saved before
005C; connection lost before a screen was downloaded (2); width × theme sweep (10).

## 11. Regression results

Fresh clone, Node 26, `npm ci` (`docs/engineering/ruvia-005c/regression.txt`):

| Command | Baseline (005B) | Now |
|---|---|---|
| typecheck, lint | pass | pass |
| `npm test` | 115 | **140** (+25 `sample-provenance.test.ts`) |
| `npm run test:reference` | 9 + 15 | 9 + 15 |
| `npm run build` | pass | pass; entry 418.7 kB (138.7 kB gzip), was 415.8 (137.8) |
| `extract-css --check` | pass | pass |
| `npm run test:e2e` | 88 | **111** (+23 lifecycle) |
| `npm run test:cross` | 73 | **96** (+23 lifecycle on WebKit) |
| `npm audit` | 0 | 0 |
| Independent suite (local build) | 24 (+4 local crash checks) | **28 / 28** |

Changed existing tests (no assertion weakened): Settings sample test uses the new labels and checks the exact live
text; the phone-list title reader ignores the new SAMPLE tag, as the desktop reader already did; the axe audit covers
two more states (removal confirmation, "Keep as my own" pressed); three unit tests follow the documented contract
changes (§5); the parity test checks every V2.1 sample value unchanged plus the new goal field separately.

## 12. Mobile and accessibility

- Width × theme sweep (320, 390, 430, 768, 1440; light and dark): "Remove sample data" reachable; confirmation buttons
  fully on screen and the dialog no wider than the screen; no horizontal overflow; SAMPLE label visible in the phone
  list; Settings descriptions readable; keyboard-only removal (Enter, Cancel has initial focus, Tab to the action,
  Enter); focus then on the main content, not lost.
- Screen readers: the notice is a polite status region; results are announced by the existing status toast; SAMPLE is
  text, so colour is never the only cue; the "Keep as my own" toggle exposes `aria-pressed` and its explanation.
- axe (WCAG 2.0/2.1/2.2 A/AA + best practice), light and dark, now including the new states: no violations.
- **Emulation only.** Chrome device emulation and Playwright WebKit. Not tested: the Safari app, Firefox (Playwright's
  Firefox does not start on this macOS; no Firefox installed), physical phones.

## 13. Limitations (investigated, not changed)

- **L1 — resolved in RUVIA-005D.** On phones a message from the previous action (for example "added", or "deleted" with
  Undo) sat above the bottom sheet and covered its fields (Category, Note) and the confirmation's buttons for up to 6 s,
  measured at 320, 390 and 430 px. Correction: while a dialog or drawer is open the message sits behind the dialog's
  backdrop and its timer waits; when the dialog closes it returns in front with its full time and Undo. Same look, same
  `role="status"` announcement, no new library; desktop unchanged. Regression: `tests/browser/toast-dialogs.spec.ts`
  (fails without the correction, naming the covered fields). Evidence: `ruvia-005c/after/05-dialog-with-message-*.png`.
- **L2** Safari moves Tab through fields and links only by default; Option+Tab reaches buttons. Platform behaviour; the
  WebKit test uses Option+Tab.
- **L3** Old goals that look like sample goals are kept as the user's (conservative by design, §5).
- **L4** "Show only my records / samples" are list views; totals always include every record (stated on screen).
- **L5** No offline support is claimed and no service worker was added. Screens already downloaded keep working; a screen
  not yet downloaded explains itself and offers Try again.
- **L6** Rounded category shares are still rounded independently (official display); a note appears when they do not
  total 100 %. Monetary amounts are exact. The last-7-days definition is unchanged.
- **L7** Not tested on physical devices, the Safari app or Firefox (§12).

## 14. Privacy gate

Sanitised release clone rebuilt; `verify-release-privacy.sh`: **RESULT: PASS** (853 objects, no personal email, home
path or account name; one noreply identity). Fast-forward of public `main` confirmed. Details: `release.md`.

## 15. Commits

Development repository: `RUVIA-005C: sample data you can find and remove safely; user data protected`;
`RUVIA-005C: Settings rows wrap in any narrow card, with a regression check`; this report. The public history receives
the same changes as a fast-forward of `main` after owner approval (`release.md`).

## 16. Preview and production status

Production (RUVIA-005D, owner-approved): https://ruvia-nu.vercel.app, deployment `dpl_8zWUvspvmNTZoohcRMaAEdanvCRi`
from public `main` (fast-forward from `8fda614`). Live results, every run included: `docs/engineering/ruvia-005c/release.md`.

Preview: branch `ruvia-005c-preview` → Vercel preview https://ruvia-hwc0dmjp2-sudeepreddygowni.vercel.app — 24 / 24
independent checks, 23 / 23 lifecycle tests (incl. §20 desktop and phone), Lighthouse performance 98–100, accessibility
and best practices 100 (details and the preview-only SEO note in `docs/engineering/ruvia-005c/release.md`). Production `https://ruvia-nu.vercel.app` is
**unchanged** until the owner approves.

## 17. Owner checklist

1. Open the preview URL (`release.md`) in a fresh/private window.
2. Overview → **Load sample data**. Check the notice under the totals and the SAMPLE tags.
3. Add two of your own records; open Savings Studio → Edit goal → change the name → Save.
4. Edit a sample record; see that it says it stays a sample; try **Keep as my own transaction**.
5. Overview → **Remove sample data**. Read the counts; confirm. Your records and goal stay; the notice disappears.
6. Settings: see Load / Remove sample data, Export my records, backup, restore and Delete all as separate actions.
7. Try the same on your phone.
8. If satisfied, approve promoting the update to `main` (production stays `https://ruvia-nu.vercel.app`).
   The product film and the IAIB form are not part of this phase.

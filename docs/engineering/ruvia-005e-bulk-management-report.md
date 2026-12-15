# RUVIA-005E · Bulk transaction management and large-statement review

Owner brief: RUVIA-005E. Starting point: production and public `main` at `8c036b4` (RUVIA-005D). All data in this
work is fictional: the owner's `RUVIA_Stress_Test_Statement.csv` (148 rows, kept unchanged as
`tests/fixtures/RUVIA_Stress_Test_Statement.csv`, SHA-256 `3cd73a5a…a73e`, checked by a unit test) and generated
rows. No production change, video or competition submission is part of this work.

**RUVIA-005F (final release).** The owner approved RUVIA-005E subject to one data-integrity correction: a stale
Undo must never merge deleted records into a ledger replaced in another tab. §5, §12, §15 and §16 record it.

Severity scale used below: **critical** (data loss or wrong totals), **significant** (a main task cannot be done
or is very hard), **minor** (works, could be better).

## 1. Reproduction (production `8c036b4`, before)

Script: `w5c/prod-check/before-005e.mjs`. Screenshots: `ruvia-005e/before/`.

| Finding | Desktop 1440×900 | Phone 390×844 | Severity |
|---|---|---|---|
| Capture page height with the 148-row file | 9,894 px | 10,825 px | significant |
| Import button position | 9,773 px (10.9 screens down) | 10,513 px (12.5 screens down) | significant |
| Excluded samples counted in the summary | no (4 hidden in "SELECTED") | no | minor |
| Ways to select several records | none (0 checkboxes) | none | significant |
| Remove 120 imported records | 120 single deletions | 120 single deletions | significant |
| Remove one imported statement | not possible | not possible | significant |
| Transactions page height with 120 records | 7,556 px | 8,570 px | minor |

Also found while reproducing (fixed):
- Rows after a note spanning two lines reported a line number one lower than the file's (line 110 shown as "Line 109"). Minor.
- The Note field in the review was a one-line input. Editing a two-line note dropped the line break. Minor.

## 2. Bulk features

- **Selection (Transactions).**
  - Desktop: a checkbox column, plus a header checkbox for the page (ticked, empty or mixed).
  - Phone: a compact **Select** button. The list rows then become checkbox rows; **Done** leaves the mode.
  - A selection is a set of exact record ids and only ever covers records in the filtered list:
    - **Select all N matching** takes every matching record on every page.
    - **Select all N in your history** first clears the filters, then selects everything, so nothing selected is hidden.
  - Changing the filters clears the selection and shows "Selection cleared because the filters changed."
- **Selection bar** (only while something is selected, or in phone Select mode).
  - Shows the count ("120 transactions selected · Your whole history.") and money in, money out and net.
  - Actions: Select all matching, Export selected (CSV, with a source column if samples are included), Delete selected, Clear selection.
  - It sticks under the header (z 20). That is below dialogs (scrim 55), messages (90) and the phone navigation, which sits at the bottom.
- **Delete selected.**
  - Title: "Delete 120 selected transactions?". Buttons: Cancel and "Delete 120 transactions".
  - The confirmation states:
    - the money-in and money-out counts with their amounts;
    - the balance effect;
    - whether samples are included;
    - that only the selected records are removed;
    - that the goal and appearance settings are kept.
  - From 10 records up it offers **Download a backup first**.
  - It removes the ids shown when the dialog opened. Records added meanwhile, in any tab, are never touched.
  - Ids already gone are reported ("2 selected records were already gone").
- **Undo.** Every bulk removal (Delete selected, Remove import, Clear history) has Undo. See §5.
- **Clear transaction history.**
  - In Transactions (under the list) and Settings → Your data.
  - It is separate from "Remove sample data" (samples only) and "Delete all data" (everything).
  - The goal choice is explicit: "Keep my savings goal" (default for a user goal) or "Also remove my savings goal" (default only for an unchanged sample goal).
  - The theme is always kept. Only `ruvia.v1` is written; `localStorage.clear()` is never called.
- **Pages.**
  - Transactions shows 25, 50 (default) or 100 records a page, with a range ("1–50 of 120") and Previous/Next.
  - Search and filters work on all records. Overview, Insights and alerts always use the full ledger.

## 3. Batch model

- Each record added by a CSV import carries `batch: { id, name, at, n, edited? }`:
  - `id`: random, `[A-Za-z0-9_-]`, at most 40 characters.
  - `name`: the file name without folders or control characters, at most 80 characters.
  - `at`: the import time.
  - `n`: how many records that import added.
  - `edited`: set when the record is really changed after import. Saving it unchanged does not count.
- No file contents are stored.
- There is no separate batch table. The list of imports is derived from the records (`batchList`), so it can never disagree with them.
- **Imported statements** (Capture, left panel): name, date, count ("3 of 5 records still here", "1 edited"), and two actions:
  - **View transactions**: Transactions filtered to that import, shown as the chip "Import: name".
  - **Remove**: removes that import's records only. Manual records, other imports, samples, the goal and the theme stay.
  - If records were edited, the dialog says so and offers "Keep the edited record(s)". To keep other particular records, view the import, tick only the ones to remove, and delete those.
- Records imported before RUVIA-005E have no batch, are not listed, and are never given an invented one.

## 4. Capture layout

- **Order:** preview header → summary (ROWS / SELECTED / NEED A FIX / DUPLICATES / **SAMPLES**) → status filters → search and selection controls → review table → pages → import bar.
- **Review table.**
  - Inside a box of at most `min(62vh, 640px)` (`min(56vh, 520px)` on phones), with its own scroll and a sticky header row.
  - Horizontal scrolling of the 780 px table on phones happens inside the same box, so there is one scroll area and the page never overflows sideways.
  - 25, 50 (default) or 100 rows a page.
- **Status filters.**
  - All rows 148 · Ready 120 · Need a fix 12 · Duplicates 12 · Excluded samples 4.
  - Every row has exactly one status, by precedence: needs a fix → duplicate → sample → ready. The four counts always add up to the rows. The screen states this.
  - The summary keeps the statement totals and is not affected by the filter.
  - A row changed while a filter or search is active stays in view until the view changes, so it doesn't vanish from under the cursor when it becomes valid.
- **Search:** note, category, date (as typed or normalised), or type words ("money in", "expense"). Notes use a text area: two-line notes keep their line break and long notes can be read in full. They stay plain text.
- **Selection controls.**
  - **Select all eligible (N)** ticks ready rows only.
  - **Deselect all.**
  - **Select eligible in view (N)** appears while filtered or searching.
  - Rows that need a fix can never be ticked. Duplicates and samples start unticked. Ticking one explicitly shows a warning in the import bar ("…will be saved as your own record").
- **Import bar.**
  - Sticks to the bottom of the screen while the preview is visible. On phones it sits above the bottom navigation and the safe area.
  - Shows "120 selected · 28 excluded" and the money preview: In ₹26,511.20 · Out ₹18,159.84 · Net +₹8,351.36 · Balance ₹0.00 → ₹8,351.36. All of it is integer paise.
  - Buttons: Cancel, and "Import 120 transactions" (disabled with "Nothing selected to import").
  - A second click is ignored.
- **Unsaved review.** Once a row is changed:
  - Leaving Capture (navigation, back button) asks "Discard your import review?" with **Continue reviewing** / **Discard import**.
  - Choosing another file asks "Replace the statement you are reviewing?".
  - Cancel and Clear ask too.
  - Closing the tab triggers the browser's own warning.
  - An unedited review never asks.
- On phones the preview scrolls into view after a file loads.

## 5. Data integrity

| Rule | How |
|---|---|
| One ledger for every operation | All new operations go through `LedgerStore.commit`, which applies a pure function to the newest ledger (re-read if another tab saved). |
| Removal by id only | `deleteMany`, `removeBatch` and `clearHistory` match ids. A record with the same date, amount and note but another id is kept (unit test). |
| Stale confirmation never removes new records | Ids are fixed when the dialog opens. Records added afterwards are not in the set. Clear history reports records "added meanwhile" as kept. |
| Undo restores only the removed records | `restoreMany` adds back the removed records that are missing now, with id, amount, date, creation time, category, note, sample and import provenance unchanged. Present ids are skipped (never duplicated). The goal comes back only if no goal has been set since. |
| Undo after the ledger was replaced (RUVIA-005F) | A persisted reset marker (`ruvia.v1.reset`, beside the unchanged `ruvia.v1`) is renewed only by whole-ledger replacements: backup restore, Clear history, Delete all, Start fresh. Every Undo (bulk and single-record) records the marker of the ledger it was made in. Immediately before restoring, `LedgerStore.commit` re-reads the newest saved ledger and marker. If the marker changed, in this tab or another, nothing is written and the message is "Not restored: your records were replaced or cleared after this… Nothing was changed." Ordinary additions, edits and deletions do not change the marker, so a safe Undo stays available. The marker is saved before the ledger, so a replacement is never saved under the old marker. Backups never contain it, so a restored backup always gets a new one. Data saved before RUVIA-005F has no marker and behaves exactly as before. The RUVIA-005E check (none of the surviving records still exist) remains as a second guard. |
| Undo after sample removal | Sample records are not brought back if sample data has been removed since (reported). |
| Import against the newest ledger | At confirm time each row is checked again. A row not flagged in the review that now equals a saved record (added meanwhile, e.g. in another tab) is skipped and reported. A row the user explicitly ticked despite a duplicate flag is imported. |
| Storage failure | Unchanged: messages and Undo use the commit result. Nothing claims a save that failed. |
| Money | Integer paise throughout. Selection, import preview and dialogs use the same `impact()` sums. |

## 6. Backward compatibility

- Storage key `ruvia.v1` and its top-level keys `app, version, savedAt, transactions, goal` are unchanged (test).
- `batch` is optional and additive. Loading drops malformed batch details and keeps the record. A strict restore reports "record N has invalid import details" (tests).
- A backup made before RUVIA-005E restores unchanged (test). Legacy imported records stay listed in Transactions without a batch.
- Every pre-existing test still passes: 140 unit, 9 + 15 reference, 118 Chrome and 103 cross-browser. Three test helpers changed:
  - `historyTitles` reads `td .desc`, because the first column is now a checkbox.
  - The phone keyboard test waits for the drawer's initial focus before tabbing to Delete, as it already did before tabbing to Edit. Without that wait it failed once under load, when it pressed Tab inside the 30 ms the drawer takes to move focus.
  - No assertion was removed or loosened.
- The Capture summary's first four figures are unchanged (ROWS, SELECTED, NEED A FIX, DUPLICATES). SAMPLES was added.
- RUVIA-005F adds `ruvia.v1.reset`, a separate key holding only a short random marker. Browser data saved before it has no marker, loads unchanged, and its Undo behaves as before (unit test). Backups neither contain nor restore the marker; each restore writes a new one (unit test). No existing data is reset or rewritten.

## 7. Acceptance A–D (`tests/browser/bulk-management.spec.ts`)

All of these run on desktop 1440×900 and phone 390×844 in Chrome, and on Playwright WebKit.

- **A · select all 120, delete, Undo.** Steps:
  1. Create a user goal.
  2. Import the stress file (120 records).
  3. Tick one record, then the page, then "Select all 120 transactions". The bar shows "In ₹26,511.20 · Out ₹18,159.84 · Net +₹8,351.36".
  4. Delete selected → Cancel. The ledger is unchanged.
  5. Delete selected → confirm. 0 records; Overview shows ₹0 / ₹0 / ₹0; the goal remains.
  6. Undo. Overview shows ₹8,351.36 / ₹26,511.20 / ₹18,159.84, and the records are identical to before.
  7. Reload. Everything persists.
- **B · imported statements.** Steps:
  1. Import statement 1 (3 rows).
  2. Add ₹1,000 income and a ₹200 expense.
  3. Import statement 2 (2 rows).
  4. Edit one record of statement 1.
  5. Remove statement 1 keeping the edited record. Then remove that record, then statement 2.

  Result: exactly the 2 manual records remain; ₹1,000 / ₹200 / ₹800; the goal is kept; persists after reload. "View transactions" shows only that import's records.
- **C · filtered deletion across pages.** Steps:
  1. Filter Money out: 96 of 120 records, 2 pages.
  2. Select all 96 matching (still selected on page 2) and delete.
  3. Clear the filters: exactly the 24 money-in records remain, identical to before.
  4. Undo restores the 120 records exactly.

  Also tested: changing the filter clears the selection and says so.
- **D · 148-row review.**
  - Import is visible at once. The table box is ≤ 640 px and scrolls inside. The page is under 3 screens with no overflow.
  - Summary, filter counts and money preview are exact. Duplicates and samples are unticked; rows needing a fix can't be ticked.
  - Fixing line 135 inline: the row stays in view, becomes Ready, and the counts (121 / 11), "121 selected · 27 excluded" and the money (Out ₹18,172.34, Net +₹8,338.86) update at once.
  - The fix survives a filter change and page 3. Search by Telugu text finds the row.
  - Deselect all, then Select all eligible (121).
  - Navigating away asks; Continue reviewing keeps the edits. Cancel asks; Discard imports nothing.
  - A double-click Import imports exactly 120, in one import.
- **D · 1,000 rows (generated, 51 KB):**
  - Summary ROWS1000 SELECTED1000; Import visible; 20 pages.
  - Import → "1000 records, newest first", 50 rows shown.
  - Overview totals equal the independently computed sums.
- **Owner's Undo example.** Delete 120 in one tab, add ₹500 in another tab, Undo in the first: 121 records with unique ids; Overview ₹8,851.36 / ₹27,011.20 / ₹18,159.84.
- **Stale Undo.** Delete 96, then Delete all in another tab, then Undo: nothing is restored and the reason is shown.
- **Clear history.**
  - Keeping the goal: the goal stays and the theme value is unchanged.
  - Removing the goal: Undo brings back the records and the goal.
- **Unit tests** (`tests/unit/bulk-management.test.ts`, 22): the stress file's exact counts and money; the same ids and provenance after Undo; duplicate and sample rules; line numbers after a two-line note; batch validation; legacy backups; file-name safety.

## 8. Performance (`ruvia-005e/large-data.json`, script `ruvia-005e/measure-large-data.mjs`)

These numbers come from a local production build in Google Chrome via Playwright on the development Mac. They are indicative only and include Playwright's own overhead.

| Rows in file | Records imported | Review shown | Capture page height (desktop / phone) | Import → history | Delete all (incl. dialog) | Undo | Saved size |
|---|---|---|---|---|---|---|---|
| 10 | 10 | 27 ms | 1,329 / 2,230 px | 116 ms | 408 ms | 251 ms | 2 KB |
| 148 | 120 | 67 ms | 1,337 / 2,331 px | 122 ms | 421 ms | 279 ms | 30 KB |
| 500 | 500 | 65 ms | 1,337 / 2,331 px | 121 ms | 425 ms | 261 ms | 119 KB |
| 1,000 | 1,000 | 48 ms | 1,337 / 2,331 px | 122 ms | 421 ms | 262 ms | 239 KB |

- The Import button was on screen at once in every case: desktop top 834 px of 900, phone 730 px of 844.
- Transactions renders one page (≤ 50 rows), so its height no longer grows with the history.
- The 1 MB file limit and the storage-failure handling are unchanged.
- No claim of unlimited size is made. Browser storage (about 5 MB) fits roughly 20,000 such records, and that was not tested.

## 9. Before and after screenshots

- **Before:** `ruvia-005e/before/`
  - `capture-preview-{desktop,mobile}-top.png`
  - `…-import-button.png`: the Import button 10–12 screens down
  - `transactions-120-{desktop,mobile}.png`
- **After:** `ruvia-005e/after/`
  - `01-capture-148-*`: light and dark, desktop and phone
  - `02-capture-need-a-fix-edited-*`
  - `03-capture-table-scrolled-*`
  - `04-transactions-selected-*`
  - `05-delete-confirm-*`
  - `06-imported-statements-*`
  - `07-remove-import-*`
  - `08-clear-history-*`

## 10. Mobile and accessibility

- **Widths:** 320, 390, 430, 768 and 1440 px, each in light and dark (20 tests). Every one checks:
  - no page-level horizontal overflow;
  - the import bar and the selection bar are on screen and clear of the bottom navigation;
  - the selection bar stays visible while scrolling;
  - axe (WCAG 2.0/2.1/2.2 A/AA) finds no serious or critical violation in either state.
- One recorded axe finding, kept out of the audited states: while scrolling, the sticky selection bar partly covers a row checkbox passing underneath, and axe's `target-size` rule reports it. Any sticky header does the same; the check runs before scrolling.
- **Keyboard:**
  - Every new control is a native checkbox, button, select or search field, in DOM order.
  - The review table box is focusable (`role=region` with a name) so it can be scrolled from the keyboard.
  - Dialogs keep the existing focus trap and Escape (Escape on the review guard means Continue reviewing).
  - The existing keyboard suite passes: tab into the review table, fix a category with the arrow keys, and reach Import after the table.
- **Screen readers:** counts are announced through `role=status` / `aria-live`. Checkbox names include the record ("Select Bus pass, 14 Dec 2026, −₹50.00").
- **Motion:** no new animation. Dialogs use the existing reduced-motion handling.
- The RUVIA-005D fix (messages sit behind a dialog on phones) is unchanged and its 7 tests pass.
- **Not covered:** physical phones, the Safari app, Firefox (Playwright's Firefox does not start on this Mac), and screen readers. Coverage is Google Chrome, Playwright WebKit, and emulated iPhone and Pixel for the compatibility checks.

## 11. Regression (fresh clone of `2ad0ac3`; record `ruvia-005e/regression-2ad0ac3.txt`)

| Check | Result |
|---|---|
| npm ci / typecheck / lint | pass |
| Unit (`npm test`) | 162 passed (140 before + 22) |
| Reference engine | 9 passed, 15 journey steps |
| Build / `extract-css --check` | pass |
| Chrome e2e | 142 passed (118 + 24) |
| Cross-browser | 127 passed (103 + 24 on WebKit) |
| npm audit | 0 vulnerabilities |

- Earlier fixes re-verified by the unchanged suites:
  - F1–F6;
  - sample removal, goal ownership and sample conversion;
  - existing-data compatibility and CSV provenance;
  - strict backup restore and storage recovery;
  - cross-tab sync and route-load recovery;
  - toast and dialog positions, reduced motion, accessibility, theme persistence and Lightfall.
- Bundle: JS 426.46 kB (141.38 kB gzip), CSS 50.85 kB.

## 12. Limitations

- ~~Undo across tabs after everything was deleted~~ (reported in RUVIA-005E, **significant**: a stale Undo could merge deleted records into a backup restored in another tab). **Resolved in RUVIA-005F** by the reset marker (§5). Unit and browser tests reproduce the defect with the check switched off (`ruvia-005e/undo-safety-without-fix.txt`: 7 unit tests fail; the browser shows 122 records) and pass with it.
- **One message at a time** (existing design): within a tab, a later action's message replaces the Undo of an earlier bulk removal. Undo stays available while the message is shown and focus inside it holds it open.
- **Removing an import** removes all its remaining records, optionally keeping the edited ones. To keep other records, use View transactions and Delete selected.
- **Leaving Capture:** the browser's own close-tab warning cannot carry RUVIA's wording.

## 13. Privacy

- No new network requests, storage keys, cookies or third-party code. Statements are still read in the browser and never uploaded.
- Only the safe file name, the time and the count are kept per import. No file contents are stored.
- Exports and backups are generated in the browser.
- The test fixture and every generated row are fictional.
- The release uses the existing sanitised workflow and privacy gate (§14).

## 14. Preview URL and commit

- Preview: https://ruvia-9ttmexjke-sudeepreddygowni.vercel.app (Vercel `dpl_7dJxtvVbN1FeMujmhvvJAfFTw2rr`, READY, preview target).
- Public branch `ruvia-005e-preview` at `8d8ded8`, the sanitised equivalent of development `bfb7087`. Privacy gate PASS (1,018 objects).
- All 140 browser tests passed against the preview (four only on re-run, after network load timeouts). Console: 0 errors. Lighthouse: 98–100 / 100 / 100.
- Production and public `main` are unchanged at `8c036b4`, waiting for the owner's approval. Details: `ruvia-005e/preview.md`.

## 15. RUVIA-005F · cross-tab Undo correction

| Check | Result |
|---|---|
| Defect reproduced | `tests/unit/undo-safety.test.ts`, first test, uses the RUVIA-005E guard only. Delete all 120, restore a 2-record backup in another tab, Undo: 122 records are saved. |
| Fix proven | With the marker check switched off in a scratch copy, 7 of 14 unit tests fail. Browser test B fails and shows "122 records". With the check, everything passes (`ruvia-005e/undo-safety-without-fix.txt`). |
| A: delete 120, add ₹500 in tab B, Undo | 121 records, the ₹500 is kept once and the goal is kept (unit test and existing browser test). |
| B: delete all in A, restore a different backup in B, Undo in A | Refused: "Not restored: your records were replaced or cleared after this… Nothing was changed." Storage is byte-identical to the restored backup; tab A shows 2 records (unit and browser tests). |
| C: delete in A, Clear history or Delete all in B, Undo in A | Refused; nothing comes back (unit tests for both, browser test for Clear history). |
| Also covered | Same-tab restore; single-record Undo across tabs, both refused and allowed; edits and deletions in tab B keep Undo valid; Undo after removing an import; samples removed since are not restored; Clear history's own Undo brings back its goal; failed writes are reported and the replacement is never half-saved; pre-005F data. |
| Unchanged | Every RUVIA-005E feature and screen. No new UI. The only new text is the refusal message, also used by the `stale` save reason. |

## 16. Final regression (fresh clone of `ea70d1c`; record `ruvia-005e/regression-ea70d1c.txt`)

npm ci, typecheck, lint and extract-css all OK. Unit 176/176. Reference 9 + 15 journey steps. Build OK (JS `index-DJ81adDq.js` 427.12 kB / 141.56 kB gzip; CSS `index-CAJ7iYkY.css` 50.85 kB, unchanged). Chrome e2e 144/144, cross-browser 129/129. npm audit: 0 vulnerabilities. The stress-file figures are asserted on desktop and mobile:

- 148 rows: 120 selected, 12 need a fix, 12 duplicates, 4 samples excluded.
- In ₹26,511.20, Out ₹18,159.84, balance ₹8,351.36.
- The 120-record deletion covers Cancel, Undo, persistence after a reload, and a second deletion.

## 17. Production (RUVIA-005F)

- https://ruvia-nu.vercel.app serves public `main` `2c29d17`, a fast-forward from `8c036b4` with no force-push. Vercel `dpl_BwvybYGZzTpmnRJ3YvqYDvuuvmBH` is READY in production.
- Browser suite against production: 142/142 (2 only after a re-run, following network stalls; no product failure).
- Console and network: clean. Lighthouse: 98–100 / 100 / 100 / 100.
- Pre-005F browser data loads and undoes unchanged.
- Details: `ruvia-005e/production.md`. Development is frozen after this release. The product film and IAIB form are not part of this work.

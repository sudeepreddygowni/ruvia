# IAIB compliance matrix (MoneyWise, F1–F6)

Status at **RUVIA-005 (release)**, 15 Dec 2026. F1–F6 behaviour is unchanged since Phase 2 (RUVIA-005 only tightened backup restore and applied approved visual corrections). Two columns are kept apart on purpose:

- **V2.1 prototype**: the approved design-runtime prototype in `reference/approved-v2.1/`. Evidence is its own
  handoff board and its logic-level tests (engine unit tests + the Node journey harness with a stubbed runtime).
- **Standalone app**: the React app in this repository. "Verified" means a Playwright test drove the production
  build in Google Chrome through visible controls and checked the result (`tests/browser/iaib-f1-f6.spec.ts`), at
  1440×900 (desktop) and 390×844 (phone). It is evidence for these checks on this machine, not a competition
  judgement. RUVIA-003 also runs the same F1–F6 suite in Playwright's WebKit engine (`npm run test:cross`); that is
  the engine behind Safari, not the Safari app, and no physical phone has been tested.

## Authoritative F1–F6 definitions (MoneyWise problem statement)

Confirmed by the project owner in the RUVIA-002 brief. Screens are mapped to features by these definitions only.

| ID | Feature | Must include | Served by (standalone app) | Does not count |
|---|---|---|---|---|
| F1 | Add an entry | Validated form: date, money in or out, category, positive INR amount, optional note | Global "Add transaction" dialog (header, sidebar, phone bottom bar, Overview, Transactions) | — |
| F2 | Saved history | All transactions newest first, kept in browser storage, still there after refresh and after closing and reopening the browser | Transactions screen (+ Overview recent list), `ruvia.v1` | — |
| F3 | Edit and delete | Any saved entry can be corrected or removed; every dependent calculation updates at once | Transaction detail drawer and row actions → edit dialog, delete confirm with undo | Editing the savings goal |
| F4 | Filter or search | Working search plus category and date-range filters | Transactions filter bar (search, type, category, date range, custom range, chips) | CSV import (Capture) |
| F5 | Goal and dashboard | Total received, total spent, available balance, spending-by-category chart, savings target amount, target date, progress bar | Overview (summary, chart, goal card) and Savings Studio | — |
| F6 | Smart alerts | ≥ 2 data-driven messages, ≥ 1 using dates; daily savings needed for the goal; spending share of a category | Overview "Smart alerts" and Insights (with calculations) | Settings |

| Feature | Requirement | V2.1 prototype | Standalone app (Phase 2) | Desktop verified | Mobile verified | Evidence | Known issues |
|---|---|---|---|---|---|---|---|
| **F1** Add a validated entry | Date, money in/out, category, positive INR amount, optional note | Working (logic tests) | **Working.** One dialog opened from header, sidebar, phone bottom bar, Overview, Transactions; Enter submits; inline errors keep typed values; future dates, 0, negatives, letters, >2 decimals and > ₹10,00,000 rejected; one save per submission | Yes | Yes | F1 tests ×2 per viewport; `financial-correctness.test.ts` edge cases; screenshots `add-dialog-1440`, `validation-errors-1440`, `mobile-add-form-390` | None found |
| **F2** Saved history | Newest first; browser-local; survives refresh and reopen | Working (logic tests) | **Working.** Newest first (date, then time added); `localStorage['ruvia.v1']` with the V2.1 shape; survives reload and a full browser close/reopen (persistent Chrome profile) | Yes | Yes | F2 tests ×2 per viewport; LedgerStore unit tests; `transactions-1440`, `mobile-transactions-390` | Data lives in one browser profile only (by design; backup/restore in Settings) |
| **F3** Edit and delete | Correct or remove any entry; everything updates at once | Working (logic tests) | **Working.** Edit from drawer or row; delete with confirmation and Undo; totals, chart, goal and alerts update immediately and after reload | Yes | Yes | F3 test per viewport (scenarios C–E); `edit-dialog-1440`, `detail-drawer-1440` | Undo lasts as long as the toast (6 s), as in V2.1 |
| **F4** Filter or search | Search, category, date range | Working (logic tests) | **Working.** Search (notes and category), type, category, 7/30 days/this month/custom range, removable chips, clear, empty and invalid-range states; totals unaffected; Overview chart opens a filtered list | Yes | Yes | F4 test per viewport; `active-filters-1440` | Filters reset when the page is reloaded (not persisted, as in V2.1) |
| **F5** Goal and dashboard | Total received, total spent, balance, spending-by-category chart, target amount and date, progress | Working | **Working.** Overview summary, donut + legend, goal card with progress bar; Savings Studio with Rupee Path, stats and simulator. Scenario A/B: ₹4,500 / ₹2,050 / ₹2,450, 40/30/20/10 %, 49 %, ₹2,550, ₹102/day | Yes | Yes | F5 test per viewport; view-model parity tests; `overview-1440-*`, `savings-1440`, `mobile-savings-390` | None found |
| **F6** Smart alerts | ≥2 dynamic messages, ≥1 date-based; daily savings requirement; category share | Working | **Working.** Overview alerts: category share, goal daily requirement (date-based), weekly comparison (date-based); Insights repeats them with the calculation. Values change after add, edit and goal-date change, and at midnight without reload | Yes | Yes | F6 test per viewport; midnight test in `workspace-data.spec.ts`; `insights-1440` | None found |

## Technical constraints

| Constraint | Standalone app status | Evidence |
|---|---|---|
| No account, no login | Met: no auth code; every "Open RUVIA" goes straight to `/app` | `workspace.spec.ts` test 4 |
| No backend database; browser-only storage | Met: static build, no server code; only `localStorage` keys `ruvia.v1`, `ruvia.theme`; CSV and backup files are read in the browser, never uploaded | `landing.spec.ts` (no off-origin requests), `workspace-data.spec.ts` |
| Fictional data only, no real personal details | Met in the repository: sample and demo data are fictional | Source review |
| No secret API keys | Met: none exist | Source review |
| Laptop and mobile | Met for landing and workspace in the tested engines: F1–F6 at 1440×900 and 390×844 (Chrome and WebKit); every screen, empty and populated, without sideways scrolling or clipped ₹ amounts at 320×568, 390×844, 430×932, 768×1024, 1024×768, 1280×720, 1440×900 and 844×390 landscape (Chrome and WebKit); compatibility checks on an emulated iPhone 15 (WebKit) and Pixel 7 (Chrome). Physical phones and the Safari app: owner manual test pending | `iaib-f1-f6.spec.ts`, `viewports.spec.ts`, `compat.spec.ts`, `workspace-data.spec.ts`, screenshots |
| Accessibility | Automated: axe-core (WCAG 2.0–2.2 A/AA + best practice) reports no violations on 20 states in light and dark (Chrome and WebKit); keyboard-only journeys pass. Screen readers: not yet tested (owner checklist). This is not a WCAG conformance claim | `a11y.spec.ts`, `keyboard.spec.ts`, `docs/engineering/ruvia-003-report.md` §4 |
| General educational information only | Met: approved disclaimer text kept (FAQ, footer) | Landing page |
| "This week" = last 7 calendar days incl. today | Met in the engine (`weekly`: today − 6 … today) | Engine tests "weekly" |

## Verification log

- 13 Dec 2026 — Phase 1: matrix created. Standalone F1–F6: none working (by design of Phase 1).
- 14 Dec 2026 — Phase 2: F1–F6 working in the standalone app and verified in Chrome on desktop and phone viewports (production build). See `docs/engineering/ruvia-002-report.md`.
- 14 Dec 2026 — RUVIA-003: no feature changes. F1–F6 re-verified in Chrome and Playwright WebKit after the accessibility, browser and performance fixes. See `docs/engineering/ruvia-003-report.md`.
- 15 Dec 2026 — RUVIA-004 (verification, no feature changes): F1–F6 and the ₹4,500 scenario re-verified from a clean clone with separately written tests that use only visible controls, at 1440×900 and 390×844 in Chrome (emulation for the phone size). Real phones, native Safari and Firefox are pending owner checks. See `docs/engineering/ruvia-004-independent-verification.md`.
- 15 Dec 2026 — RUVIA-005 (release, no new features): owner-approved corrections (manifesto contrast, router console warning, right-sized logo files, all-or-nothing backup restore). F1–F6 re-verified by the full suite; production verification is recorded in `docs/engineering/ruvia-005-release-report.md`.

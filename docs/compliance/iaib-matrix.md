# IAIB compliance matrix (MoneyWise, F1–F6)

Status at the end of **RUVIA-001 (Phase 1)**. Two columns are kept apart on purpose:

- **V2.1 prototype**: the approved design-runtime prototype in `reference/approved-v2.1/`. Evidence is its own
  handoff board and its logic-level tests (engine unit tests + the Node journey harness with a stubbed runtime).
- **Standalone app**: the migrated React app in this repository. Phase 1 migrated the landing page, shell and
  engine; **no F1–F6 screen is working in the standalone app yet.** Nothing below is marked compliant for it.

"Engine ready" means the calculation exists in `src/lib/` as a tested TypeScript port, but no screen uses it yet.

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

| Feature | Requirement | V2.1 prototype | Standalone app (Phase 1) | Desktop verified (standalone) | Mobile verified (standalone) | Pending work |
|---|---|---|---|---|---|---|
| **F1** Add a validated entry | Date, money in/out, category, positive INR amount, optional note | Working (logic tests; viewer render) | **Not working.** Engine ready: `validateTx`, `parseAmount` (9 + parity tests). "Add transaction" opens a dialog that says it is not migrated | No | No | Phase 2: add/edit dialog wired to the ledger |
| **F2** Saved history | Newest first; browser-local; survives refresh and reopen | Working (logic tests) | **Not working.** Engine ready: `sortTx`. Storage contract ready and tested: `loadLedger` / `persistLedger` on `ruvia.v1` (corrupt and unavailable storage covered) | No | No | Phase 2: Transactions screen + `useLedger`; real-browser refresh/reopen test |
| **F3** Edit and delete | Correct or remove any entry; everything updates at once | Working (logic tests) | **Not working** | No | No | Phase 2: drawer, edit, delete with confirm + undo |
| **F4** Filter or search | Search, category, date range | Working (logic tests) | **Not working.** Engine ready: `filterTx` | No | No | Phase 2: filter bar |
| **F5** Goal and dashboard | Total received, total spent, balance, spending-by-category chart, target amount and date, progress | Working (sample figures match: ₹4,500 / ₹2,050 / ₹2,450, 40/30/20/10 %, 49 %, ₹102/day) | **Not working.** Engine ready: `summary`, `goalState` | No | No | Phase 2: Overview + Savings Studio |
| **F6** Smart alerts | ≥2 dynamic messages, ≥1 date-based; daily savings requirement; category share | Working (logic tests) | **Not working.** Engine ready: `goalState` (daily, rounded up), `summary` (shares), `weekly` (last 7 days incl. today) | No | No | Phase 2: alerts + Insights |

## Technical constraints

| Constraint | Standalone app status | Evidence |
|---|---|---|
| No account, no login | Met: no auth code; every "Open RUVIA" goes straight to `/app` | `workspace.spec.ts` test 4 |
| No backend database; browser-only storage | Met: static build, no server code; only `localStorage` keys `ruvia.v1`, `ruvia.theme` | `landing.spec.ts` (no off-origin requests) |
| Fictional data only, no real personal details | Met in the repository: sample and demo data are fictional | Source review |
| No secret API keys | Met: none exist | Source review |
| Laptop and mobile | Layout verified for landing and shell (1440 → 320 px, no horizontal overflow); **features not yet** | `landing.spec.ts` test 13, screenshots |
| General educational information only | Met: approved disclaimer text kept (FAQ, footer) | Landing page |
| "This week" = last 7 calendar days incl. today | Met in the engine (`weekly`: today − 6 … today) | Engine tests "weekly" |

## Verification log

- 13 Dec 2026 — Phase 1: matrix created. Standalone F1–F6: none working (by design of Phase 1).

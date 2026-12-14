# RUVIA-003 — Phase 3 handoff

For the engineer (or agent) who takes RUVIA on after Phase 2. Read `docs/engineering/ruvia-002-report.md` first.
The scope below is a **recommendation**. The owner's Phase 3 brief decides it. The V2.1 design freeze still
applies, and so do the constraints from earlier phases: browser-only storage, no login, no backend, no external
AI, fictional data, no financial advice, no pushing or deploying without the owner's instruction.

## 1. Where things are

```
src/
  app/LedgerProvider.tsx        owns the LedgerStore; derives sorted/summary/goalState/weekly; defines the actions;
                                useLocalToday() re-checks today's local date every 30 s and on focus/visibility
  hooks/useLedger.ts            LedgerContext + useLedger(): the only way screens read or change records
  hooks/useReducedMotion.ts     prefersReducedMotion(), riseIn() (dialog/toast entrance; tweens CSS translate)
  lib/ledger/operations.ts      pure ledger changes (add/update/delete/restore, goal, samples, import)
  lib/ledger/ledgerStore.ts     persistence: ruvia.v1, corrupt/failed/unavailable handling, other-tab rebase
  lib/finance|dates|validation|import|storage/   the Phase 1 engine (integer paise), unchanged API
  features/workspace/
    viewModels.ts               ledger → V2.1 display text (port of renderVals; parity-tested)
    workspaceUi.ts              UI context: modal, toast, filters, simulator, newId highlight, go()
    WorkspaceUIProvider.tsx     dialogs, delete + undo, sample loading, category drill-down
    WorkspaceDialogs.tsx        TxDialog, DetailDrawer, ConfirmDialog, GoalDialog, HelpDialog
    *Screen.tsx                 the six screens; StorageBanners.tsx; parts.tsx (TxRow, GoalPath)
  layouts/WorkspaceLayout.tsx   header, sidebar, phone bottom bar, SAMPLE DATA chip
  styles/migration.css          every non-V2.1 CSS rule, each with its reason
tests/unit                      Vitest (87): view-model parity, scenarios A–E, store, engine, UI
tests/browser                   Playwright (59): F1–F6 ×2 viewports, data/recovery, landing, Strict Mode
tests/browser/*.capture.ts      screenshots + landing showcase captures (npm run screenshots)
```

Rules that keep the app correct:
- Never write `ruvia.v1` directly. Go through a `useLedger()` action, so the store can save, report failures and
  merge with other tabs.
- Never call `localStorage.clear()`. Never overwrite corrupt saved data unless the user chooses "Start fresh".
- Money stays in integer paise until it is formatted for display. Percentages are `part × 100 / whole`.
- Display text comes from `viewModels.ts`. If you change wording or a calculation, update the parity test only for
  documented, intentional differences from V2.1.
- After visual changes to the Overview, re-run `npm run screenshots` so the landing showcase stays a true capture.

## 2. Owner decisions needed first

1. **Lightfall licence** (MIT + Commons Clause): is a public source repository acceptable? Ask the licensor, get
   advice, or keep the repository private. See `THIRD_PARTY_NOTICES.md`. Do not replace the renderer without the
   owner's approval.
2. **Git identity and history:** all commits use a personal Gmail address. Earlier commits contain absolute machine
   paths and `.claude/launch.json`. Decide on a no-reply address, and decide whether to rewrite history, before any
   public push.
3. **Root-folder originals:** `RUVIA - Workspace (V2, working app).html`, `ruvia-v2.1-source.zip` and three root
   logo PNGs duplicate `reference/` and `public/brand/`. Keep them, or move them out of the repository.

## 3. Recommended Phase 3 work

| Priority | Work | Done when |
|---|---|---|
| 1 | Cross-browser and real-device testing: Safari (macOS, iOS), Chrome Android, Firefox. Add Playwright `webkit`/`firefox` projects if installable; check date inputs, file inputs, `translate` tween, safe-area bottom bar | F1–F6 pass on each, or issues are logged with screenshots |
| 2 | Accessibility audit: axe on every route and dialog; VoiceOver/TalkBack pass on add, edit, delete+undo, filters | No serious/critical axe findings; screen-reader script recorded |
| 3 | Performance: split landing-only code (Lightfall, landing sections) from the workspace with route-level `lazy()`; decide whether production source maps ship (`vite.config.ts` `sourcemap: true`) | Main chunk under Vite's 500 kB warning; Lighthouse run recorded |
| 4 | Deployment preparation (only when the owner asks): the `vercel.json` SPA rewrite exists; check caching headers, and allow the inline pre-paint theme script in `index.html` if a CSP is added | Preview deployment verified with the e2e suite against its URL |
| 5 | Optional, owner's choice: keep filters in the URL; longer undo; persistent "last backup" reminder | Each has tests and a note in the report |

## 4. How to verify

```
npm run typecheck && npm run lint && npm test && npm run test:reference
npm run test:e2e        # stop any other `npm run dev` first (Vite allows one dev server per project)
npm run build && node scripts/extract-css.mjs --check
npm run screenshots     # only when visuals change
```

Expected at handoff: Vitest 87, reference 9 + 15, Playwright 59, all passing.

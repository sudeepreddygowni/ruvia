# RUVIA-005F · live production verification

Owner authorisation (RUVIA-005F §5): publication after all acceptance tests and the privacy gate pass. Both passed
(report §15–§16; privacy gate below). Checked on 2026-12-15 from one Mac; laboratory runs, not real-user data.

## Release

| Item | Value |
|---|---|
| Public repository | https://github.com/sudeepreddygowni/ruvia, `main` fast-forwarded `8c036b4..2c29d17` (no force-push; history preserved) |
| Contains | the approved preview `8d8ded8` plus the RUVIA-005F correction and records |
| Privacy gate | PASS: 1,062 objects; personal email, home path and account name: 0 in every blob, tree and commit; one noreply identity |
| Vercel | existing project `ruvia`, deployment `dpl_BwvybYGZzTpmnRJ3YvqYDvuuvmBH`, READY, target production, region iad1 |
| Production URL | https://ruvia-nu.vercel.app (aliases `ruvia-sudeepreddygowni.vercel.app`, `ruvia-git-main-sudeepreddygowni.vercel.app`) |
| Bundle | `index-DJ81adDq.js`, identical to the fresh-clone regression build; contains the reset marker code |
| Access | `/`, `/app`, `/app/capture`, `/app/transactions`, `/app/settings`: 200 without login; no `x-robots-tag: noindex` |

## Browser suite against production (Chrome, 142 tests; `strict-mode.spec.ts` needs a dev server and is excluded)

- First run: 140 passed, 2 failed.
  - `sample-lifecycle` 320 · dark: `page.goto: net::ERR_TIMED_OUT` (network).
  - `workspace` 4: the landing page never rendered; no page snapshot, 0 of 4 links found. A blank page means a stalled load.
- Re-run of both with one worker: 2 passed. **No product failure**; both were the intermittent Vercel edge stalls from this Mac, already seen in RUVIA-005D and 005E.
- Covered:
  - IAIB F1–F6 (`iaib-f1-f6.spec.ts`).
  - Bulk management A–D on desktop and mobile with the 148-row stress file: 148 / 120 / 12 / 12 / 4, In ₹26,511.20, Out ₹18,159.84, balance ₹8,351.36; 120-record delete with Cancel, Undo, reload persistence.
  - Cross-tab Undo, owner example (121 records), and the RUVIA-005F scenarios:
    - B: a backup restored in another tab, so Undo is refused and the backup is unchanged;
    - C: Clear history in another tab, so Undo restores nothing.
  - Clear history, import batches, 1,000 rows.
  - Sample ownership (`sample-lifecycle.spec.ts`).
  - Compatibility (`compat.spec.ts`).
  - axe sweeps at 320 / 390 / 430 / 768 / 1440 in light and dark, keyboard, and viewports.

## Existing browser data (`legacy-005f-check.mjs`, phone viewport 390 × 844, touch)

A ledger saved before RUVIA-005F has no reset marker and no import details. On production:

- It loaded unchanged: "2 records", with the goal kept.
- Mobile Select → Delete selected → Undo restored both records.
- Saved keys stayed `app,version,savedAt,transactions,goal`.
- No reset marker was written by these ordinary changes, and the `ruvia.theme` setting was untouched.

## Console and network (`evidence/production/console-network.json`)

48 pages, 676 requests: 0 console errors, 0 failed requests, 0 bad responses, 0 foreign hosts, 0 navigation stalls.

## Lighthouse 13.8.0 (`evidence/production/lighthouse/summary.json`, median of 3)

| Page | Form | Performance | Accessibility | Best practices | SEO | LCP | CLS |
|---|---|---|---|---|---|---|---|
| Landing | mobile | 98 | 100 | 100 | 100 | 2.31 s | 0 |
| Landing | desktop | 100 | 100 | 100 | 100 | 0.34 s | 0 |
| Workspace | mobile | 99 | 100 | 100 | 100 | 1.73 s | 0.0022 |
| Workspace | desktop | 100 | 100 | 100 | 100 | 0.27 s | 0 |

One workspace-desktop run did not load in headless Chrome (`NO_FCP`). It was recorded as a load failure, retried, and is not counted in the median.

## Not covered

No physical phone, the Safari app, Firefox or a screen reader. Mobile results come from Chrome's phone emulation, plus WebKit in the local cross-browser suite.

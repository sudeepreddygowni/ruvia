# RUVIA-005C / 005D — Release record (preview, owner approval, production)

Kept in the development repository; published with the approved production update.

## Sanitised release

- Release clone rebuilt from the development repository with `ruvia-004/sanitise-release.sh` (public identity
  Sudeep, GitHub noreply address). Earlier commits keep their public hashes, so the update is a fast-forward of the
  public `main` (checked with `git merge-base --is-ancestor` against `origin/main`); no force-push, no rewritten history.
- Privacy gate (`ruvia-004/verify-release-privacy.sh`): **RESULT: PASS** — 853 objects scanned; personal email, home path
  and account name 0 in blobs, trees, commits and tags; one identity (Sudeep, noreply); dates, messages and order
  identical; `.claude/`, the design export and the source zip absent from every commit.
- Public `main` (`8fda614`) is an ancestor of the release head `595daed`: the approved update is a fast-forward.
- Previous release clone kept in the private archive (`superseded/`).

## Preview

- Branch: `ruvia-005c-preview` of the public repository, commit `595daed` (`main` untouched at `8fda614`).
- Vercel preview deployment: `dpl_AX6Vi3fiQuvknrEZ5Ra1Xrd8XGgT`, https://ruvia-hwc0dmjp2-sudeepreddygowni.vercel.app
  (target: preview; built by the Git connection; serves the same entry bundle `index-DIqXImJs.js` as the regression build).
- Verification on the preview (evidence in `evidence/preview/`):
  - Independent production checks: **24 / 24** (`preview-indep.txt`).
  - Sample lifecycle suite pointed at the preview, Chrome: **23 / 23**, including the §20 acceptance scenario on
    desktop and phone, width × theme sweep, CSV, backup, two tabs, stale Undo, refused save, data saved before 005C and
    connection loss (`preview-lifecycle.txt`).
  - HTTP: `/`, `/app`, `/app/transactions`, `/app/settings` 200; a missing asset 404.
  - Lighthouse, medians of 3 (`lighthouse-summary.json`): performance 98 / 100 (landing mobile / desktop), 99 / 100
    (workspace); accessibility 100; best practices 100. SEO 66 on the preview only: Vercel sends
    `x-robots-tag: noindex` on preview deployments, so `is-crawlable` is the one failing audit; production sends no such
    header (SEO was 100 there in 005B) and is re-measured after promotion.

## Owner approval and final correction (RUVIA-005D)

The owner approved the RUVIA-005C improvements and the verified preview for release, subject to one correction and a
final verification.

- **Correction.** On phones a message from the previous action (for example "added", or "deleted" with Undo) covered
  the bottom sheet's fields and buttons for up to 6 s (005C limitation L1, measured at 320, 390 and 430 px). While a
  dialog or drawer is open the message now sits behind the dialog's backdrop and its timer waits; when the dialog
  closes it is back in front with its full time and Undo. Same look and `role="status"` announcement, no new library;
  desktop unchanged. Files: `Feedback.tsx` (`behindModal`), `WorkspaceUIProvider.tsx`, `migration.css` (one rule).
- **Regression check** `tests/browser/toast-dialogs.spec.ts`: 320 / 390 / 430 px × light / dark, opening a dialog
  straight after saving and after deleting, Undo after the dialog closes, a confirmation opened while a message shows,
  and desktop timing — Chrome (e2e) and WebKit (cross). Without the correction it fails and names the covered fields.
- **Release regression** on a fresh clone of the correction commit (`regression-005d.txt`): npm ci and audit
  0 vulnerabilities; typecheck and lint clean; unit **140 / 140**; reference **9 + 15**; build and extract-css check OK;
  e2e **118 passed** (Chrome); cross-browser **103 passed** (WebKit, iPhone WebKit, Android Chrome emulation). No
  failures, no skips, no retries.

## Production

| | |
|---|---|
| Public repository | https://github.com/sudeepreddygowni/ruvia — `main` fast-forwarded `8fda614..a6fa7bc` (no force-push) |
| Live application | https://ruvia-nu.vercel.app |
| Vercel | existing project `ruvia` (`prj_bllufs3lDAehJ1CJQQ7drQfrEqdd`), existing Git connection, no new domain, no paid feature |
| Verified production deployment | `dpl_8zWUvspvmNTZoohcRMaAEdanvCRi`, target production, READY, built from `a6fa7bc`; aliases `ruvia-nu.vercel.app`, `ruvia-sudeepreddygowni.vercel.app`, `ruvia-git-main-sudeepreddygowni.vercel.app` |
| Bundle | entry `index-DWXocM-D.js`, styles `index-7Tugd2s2.css` — the same files as the release-regression build |

Privacy gate before the push: **RESULT: PASS** (898 objects; personal email, home path and account name 0 in every
object type; one identity, Sudeep with the GitHub noreply address; dates, messages and order identical to the
development history). Public `main` (`8fda614`) and the preview branch (`595daed`) are both ancestors of the release.

### Live production verification (evidence in `evidence/production/`)

Every run against https://ruvia-nu.vercel.app is recorded below, including failures.

- **Access.** `/`, `/app`, `/app/transactions`, `/app/savings`, `/app/insights`, `/app/settings`, `/robots.txt`: 200
  without sign-in (no `www-authenticate`, no redirect); a missing asset 404. No `x-robots-tag` header and no robots
  meta tag: the preview-only noindex is not inherited. `robots.txt` allows all.
- **Independent production checks: 24 / 24** (`prod-indep.txt`).
- **Full browser suite pointed at production** (Chrome; all specs except `strict-mode.spec.ts`, which needs the local
  development server; 116 tests):
  - Run 1, 2 workers (`prod-suite.txt`): 110 passed, 6 failed. Four were network stalls (below). Two (F2 on desktop and
    phone) were a test timing gap: the test read the history straight after `page.reload()`, before the screen's code
    had arrived over the internet; the page itself showed "4 records, newest first" with the right order.
  - Re-run of the affected specs (`prod-suite-rerun.txt`): 25 passed, 3 failed, all network stalls.
  - Run 2, 1 worker (`prod-suite-2.txt`): 113 passed, 3 failed — two the same kind of test timing gap (`openRecord`
    decided between desktop table and phone list before the screen had loaded) and one network stall.
  - Test-only corrections, no application change: F2 waits for the record count after reloading; `openRecord` waits for
    whichever history is shown; the theme-switch test waits for the hero canvas. Re-run (`prod-suite-3.txt`): 12 passed,
    1 network stall, which passed on its own immediately after.
  - **Final run, 1 worker (`prod-suite-final.txt`): 115 passed, 1 failed** — a network stall while the §20 phone run
    reopened the browser (three code files received no response for 18.8 s). Run again on its own
    (`prod-s20.txt`): §20 desktop and phone **2 / 2**.
  - Per area in the final run: sample-data lifecycle **23** (22 + the stalled §20 phone run, passed on re-run), notification
    correction **7 / 7**, F1–F6 **16 / 16**, existing browser data (compat) **6 / 6**, viewports **10 / 10**, axe audit light
    and dark **2 / 2**, landing 14 / 14, keyboard 4 / 4, fonts 1 / 1, Lightfall 11 / 11, workspace 6 / 6,
    workspace data 16 / 16.
- **§20 acceptance on production** (desktop 1440 × 900 and phone 390 × 844): 13 fictional samples → ₹2,450; plus three own
  records → ₹3,250 and "13 fictional sample records and 3 records of your own"; personalised goal becomes the user's;
  refresh; removal from Overview with live counts → exactly the three own records, ₹800, goal "My new cycle" kept;
  browser closed and reopened → identical saved ledger; samples loaded again → 16 records, no duplicates, Load disabled;
  removed again → the same three records and ₹800.
- **Notification correction on production** (`prod-toast.txt`, screenshots `prod-dialog-with-message-*.png`): 320 / 390 /
  430 px, light and dark — no field, button, label or text of the Add or Delete dialog covered; Undo works after the
  dialog closes.
- **Console and network** (`console-network.json`): 48 page loads (6 routes × empty and with samples × desktop and
  phone × light and dark), 676 responses: 0 console errors or warnings, 0 page errors, 0 failed requests, 0 responses
  4xx/5xx, 0 requests to any other host.
- **Lighthouse, medians of 3** (`lighthouse-summary.json`): performance 98 / 100 (landing, mobile / desktop) and
  99 / 100 (workspace); accessibility 100; best practices 100; **SEO 100** on every page. Mobile LCP 2.4 s (landing) and
  1.6 s (workspace); CLS ≤ 0.003; TBT ≤ 11 ms.

### Network stalls seen from the development Mac

Every failure that was not a test timing gap was a stalled transfer: the browser sent a request and received no
response (or no complete body) for 15–21 s. To find out whether the release was involved, the same file was fetched 200
times, 10 at a time, with fresh connections each time:

| Fetched | Over 3 s | Timed out (20 s) |
|---|---|---|
| New production bundle (419 kB), `ruvia-nu.vercel.app` | 15 / 200 | 0 |
| Previous production bundle (005B, `8fda614`) | 13 / 200 | 1 |
| Favicon (3 kB), `ruvia-nu.vercel.app` | 0 / 200 | 0 |
| Similar-size file from another CDN (132 kB) | 0 / 200 | 0 |

The previous, already-verified deployment stalls the same way, connections open in 12–150 ms, and the stall is in the
transfer. This is the path between this connection and Vercel's Mumbai edge, not the application or this release.
Nothing was changed in the network or the Vercel project because of it. A user on that path could see a slow first load
of a screen; the route-loading recovery added in 005C covers a load that fails outright.

### Not covered

Physical phones, the Safari app, Firefox and screen readers were not tested. Phones were emulated in Chrome (and in
Playwright WebKit for the cross-browser regression); axe checks the accessibility rules a machine can check.

### This record

This record and the test-only corrections above follow the published release commit in one documentation-and-test
commit (`ea1ad88` in development history). The complete release regression was run again on it from a fresh clone
(`regression-005d-final.txt`): unit 140 / 140, reference 9 + 15, e2e 118 passed, cross-browser 103 passed, audit 0, no
failures or skips; the build produces the same `index-DWXocM-D.js` and `index-7Tugd2s2.css` as production. Vercel builds every push to `main`, so the current production deployment is built from that newest commit, with
the same application bundle.

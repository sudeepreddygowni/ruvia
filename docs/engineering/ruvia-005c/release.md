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

Approved fast-forward of public `main` from `8fda614`; production built by the existing Git connection of the existing
Vercel project. Verification results are recorded below once the deployment is live.

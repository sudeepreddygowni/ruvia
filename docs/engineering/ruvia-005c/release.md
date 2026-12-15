# RUVIA-005C — Release record (preview and owner gate)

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

## Production

`https://ruvia-nu.vercel.app` unchanged (deployment from public commit `8fda614`) until the owner approves.
After approval: fast-forward `main`, Git-connected production deployment, re-verify production.

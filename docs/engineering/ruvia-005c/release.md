# RUVIA-005C — Release record (preview and owner gate)

Kept in the development repository; published with the approved production update.

## Sanitised release

- Release clone rebuilt from the development repository with `ruvia-004/sanitise-release.sh` (public identity
  Sudeep, GitHub noreply address). Earlier commits keep their public hashes, so the update is a fast-forward of the
  public `main` (checked with `git merge-base --is-ancestor` against `origin/main`); no force-push, no rewritten history.
- Privacy gate (`ruvia-004/verify-release-privacy.sh`): PENDING
- Previous release clone kept in the private archive (`superseded/`).

## Preview

- Branch: PENDING
- Vercel deployment: PENDING
- Verification: PENDING

## Production

`https://ruvia-nu.vercel.app` unchanged (deployment from public commit `8fda614`) until the owner approves.
After approval: fast-forward `main`, Git-connected production deployment, re-verify production.

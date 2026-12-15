# RUVIA-005B — Deployment record

| | |
|---|---|
| Public repository | https://github.com/sudeepreddygowni/ruvia (public; default branch `main`) |
| Live application | https://ruvia-nu.vercel.app |
| Vercel project | `ruvia` (`prj_bllufs3lDAehJ1CJQQ7drQfrEqdd`), Hobby plan, Git-connected to `sudeepreddygowni/ruvia`, production branch `main` |
| Verified production deployment | `dpl_4HU3s5E3eXXxzSF5rXFAUvbQDUUo`, built by Vercel from GitHub commit `0077aab68039a0587f1d6e64f8829abb9764e0c8` on 15 Dec 2026 |
| Other addresses of the same deployment | `ruvia-sudeepreddygowni.vercel.app`, `ruvia-git-main-sudeepreddygowni.vercel.app` |
| Build settings | Vite; `npm ci`; `npm run build`; output `dist`; Node 22.x (`engines` `>=22.12.0`); no environment variables |
| Access | Public: no password protection, no Vercel-login protection, no trusted-IP rule |
| Not enabled | Analytics, Speed Insights, toolbar/feedback, functions, databases, custom domain, paid features |

Current production (RUVIA-005D): `docs/engineering/ruvia-005c/release.md` → Production. This page records 005B.

`0077aab` was the published head when the production checks ran. The documentation commit that records these
results (and adds the live link to the README) was pushed afterwards; Vercel builds every push to `main`, so the
current production deployment is the newest commit on `main`. That commit and its deployment are visible in the
repository (Deployments) and in the Vercel project, and it is a documentation-only change: the application bundle
is the same.

## Verification of the deployment above

- HTTP, no sign-in: `evidence/production/http-checks.txt`
- Independent browser checks, 24 / 24: `evidence/production/independent-checks-production.txt`
- Lighthouse, medians of 3: `evidence/production/lighthouse-summary.json`
- Report and interpretation: `docs/engineering/ruvia-005-release-report.md` §§ 4–6

## Updating the live site

Commit to the development repository, rebuild the sanitised release clone with
`docs/engineering/ruvia-004/sanitise-release.sh` (earlier commits keep their hashes), run
`verify-release-privacy.sh`, then `git push` from the release clone. Vercel deploys `main` automatically. Never push
the development repository.

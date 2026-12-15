# RUVIA-005E · Preview release and verification

**Status: verified preview, waiting for the owner's approval. Production and public `main` are unchanged.**

| | |
|---|---|
| Development commit (report) | `bfb7087` (feature `2ad0ac3`, screenshots `aabd023`) |
| Public branch | `ruvia-005e-preview` at `8d8ded8` (sanitised equivalent of `bfb7087`; fast-forward of public `main` `8c036b4`) |
| Vercel deployment | `dpl_7dJxtvVbN1FeMujmhvvJAfFTw2rr`, READY, target *preview*, region iad1 |
| Preview URL | https://ruvia-9ttmexjke-sudeepreddygowni.vercel.app |
| Branch alias | https://ruvia-git-ruvia-005e-preview-sudeepreddygowni.vercel.app |
| Bundle | `index-CSGmHMrM.js`, `index-CAJ7iYkY.css` (identical to the fresh-clone regression build) |
| Production | https://ruvia-nu.vercel.app still serves the RUVIA-005D bundle (`index-DWXocM-D.js`), built from public `main` `8c036b4` |

## Release steps

1. The previous release clone was archived to `RUVIA-private/superseded/RUVIA-release-8c036b4-published`.
2. A new sanitised clone was made with `ruvia-004/sanitise-release.sh`: 42 commits. Earlier public commits keep their hashes.
3. Privacy gate `verify-release-privacy.sh`: **RESULT: PASS**. It scanned 1,018 objects and found 0 personal email addresses, 0 home paths and 0 account names, with one author identity (the public noreply).
4. `origin/main` is an ancestor of the release head.
5. Only the new branch `ruvia-005e-preview` was pushed: no force-push, no change to `main`, no new repository or Vercel project. The original development repository was not pushed.

## Verification on the preview (15 Dec 2026, from the development Mac)

| Check | Result |
|---|---|
| Full browser suite against the preview URL (`prod-check/remote.config.ts`, 140 tests including the 24 RUVIA-005E tests) | 136 passed on the first run. 4 failed while loading pages (`net::ERR_TIMED_OUT` / `ERR_ABORTED`, plus one test that waited on such a load). On re-run: 3 of 4 passed; the light-theme axe audit hit another load timeout twice and passed on its third run. **All 140 passed.** |
| Console and network audit (48 page loads, 676 responses) | 0 console errors, 0 error responses, 0 requests to other hosts; 1 navigation stall (`/app/savings`, timed out on the first attempt, loaded on the retry) |
| Lighthouse (3 runs each, median) | Performance 98–100; Accessibility 100; Best Practices 100; SEO 66 only because Vercel marks preview deployments `x-robots-tag: noindex` (production sends no such header and scored 100 under RUVIA-005D) |

The load timeouts are the intermittent stalls between this Mac and Vercel's edge recorded under RUVIA-005D
(`ruvia-005c/release.md`): a curl sample of the main script gave 9 responses in 0.2–0.5 s and one in 2.5 s. No
failure was an assertion about RUVIA's behaviour.

Not covered: physical phones, the Safari app, Firefox, and screen readers.

## What happens on approval (not done)

Fast-forward public `main` to `8d8ded8`, or to a later sanitised commit that adds the approval record. Vercel then
builds production from `main`; that build is verified the same way. No production change has been made, the
video has not been recorded, and the competition form has not been submitted.

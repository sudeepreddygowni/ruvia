# RUVIA-005 — Deployment handoff (GitHub + Vercel)

> **Superseded for execution by `docs/engineering/ruvia-005/publish.sh`** (one gated command) and recorded in
> `docs/engineering/ruvia-005-release-report.md`. Owner decisions D1–D6 were taken in RUVIA-005: name `Sudeep`,
> D2–D4 applied, own code all rights reserved, repository/project `ruvia` (else `ruvia-iaib`). Kept as the RUVIA-004 plan.

Prepared during RUVIA-004 (independent release verification). **Nothing in this document has been run.** No push,
publish or deployment happened in RUVIA-004. Each step below needs the owner's explicit RUVIA-005 approval.

Paths use `~` for the owner's home folder. `$NOREPLY` is the GitHub-provided private commit address the owner gave in
the RUVIA-004 authorisation; it is not repeated here.

## 0. Before you start: decisions only the owner can make

| # | Decision | Why it matters | Default if you do nothing |
|---|----------|----------------|---------------------------|
| D1 | **Author name in the public history.** The 19 historical commits carry an author/committer *name* that is a personal account name. The authorisation covered email addresses only, so the trial release keeps the name unchanged. | It will be visible on GitHub beside every commit. | Name kept. Set `NEW_NAME` in step 1 to change it on every commit (dates, order and messages stay the same). |
| D2 | **Manifesto contrast correction** (`docs/engineering/ruvia-004/patches/0002-…patch`). | Approved V2.1 animation changes its starting brightness (0.16 → 0.46); WCAG 1.4.3 large-text contrast goes from 1.41:1 / 1.49:1 to 3.13:1 / 4.37:1. | Not applied; Lighthouse keeps reporting the contrast item. |
| D3 | **HydrateFallback console warning fix** (`patches/0001-…patch`). | Removes a console warning on every full page load. No visible change. | Not applied; warning stays. |
| D4 | **Derived brand files** in `docs/engineering/ruvia-004/proposed-brand/`. | Favicon 91 kB → 7 kB, symbol 81 kB → 17 kB, full logo 149 kB → 67 kB. Needs code and one test expectation changed; masters stay. | Not used. |
| D5 | **Project licence for RUVIA's own code** (none today). | Without one, the public code is "all rights reserved" by default. Any licence must exclude Lightfall (see `THIRD_PARTY_NOTICES.md`). | No licence file. |
| D6 | Repository name and visibility (public), Vercel project name and URL. | Public URLs go into the IAIB submission. | — |

If D2/D3 are approved, apply them to the **original** repository first (step A), then build the release clone from
that commit. Never apply changes only in the release clone: it would drift from the development history.

## A. (Only if D2/D3 approved) apply the reviewed patches in the original repository

```bash
cd ~/Documents/RUVIA
git switch -c ruvia-005-corrections
git am docs/engineering/ruvia-004/patches/0001-*.patch   # HydrateFallback
git am docs/engineering/ruvia-004/patches/0002-*.patch   # manifesto floor (only if D2 approved)
npm ci && npm run typecheck && npm run lint && npm test && npm run build && npm run test:e2e && npm run test:cross
git switch main && git merge --ff-only ruvia-005-corrections
```

The patches carry a placeholder author (`RUVIA-004 verification`). `git am` keeps it; to record them as yours,
use `git am --reset-author` (needs `user.email` set locally to `$NOREPLY` first, see step 1).

## 1. Build the sanitised release clone (the only copy that will ever be pushed)

```bash
cd ~/Documents
NOREPLY='<your GitHub noreply address>' \
NEW_NAME='<only if D1: the public name you want>' \
  zsh RUVIA/docs/engineering/ruvia-004/sanitise-release.sh ~/Documents/RUVIA ~/Documents/RUVIA-release
```

What the script does (on a fresh `--no-local` clone; the original is never touched):
- every author/committer email that is not a GitHub noreply address → `$NOREPLY`; names only if `NEW_NAME` is set;
- in every commit's files, the home-folder path → `<home>` and the account name → `<user>`;
- removes `.claude/`, `RUVIA - Workspace (V2, working app).html` and `ruvia-v2.1-source.zip` from every commit
  (copies with SHA-256 sums are in `~/Documents/RUVIA-private/archive/design-exports/`);
- keeps every commit (no pruning), their order, timestamps, messages and Co-Authored-By trailers;
- deletes the pre-rewrite refs, expires reflogs, garbage-collects, removes the remote, sets `user.email` **locally**.
- does the rewrite in a temporary folder and moves the result to the destination at the end, because `~/Documents`
  on this Mac is synced by iCloud Drive, whose file provider touches new files and makes `filter-branch` refuse.

## 2. Verify the release clone (must print `RESULT: PASS`)

```bash
zsh ~/Documents/RUVIA/docs/engineering/ruvia-004/verify-release-privacy.sh ~/Documents/RUVIA ~/Documents/RUVIA-release
```

It prints counts only. Expected: same commit count as the original; 0 non-noreply emails; dates, messages and order
identical; 0 hits for the personal email, home path or account name in blobs/trees/messages; removed paths in 0
commits; 0 remotes, tags, stashes and `refs/original`; local `user.email` is noreply. If D1 was not changed, it
also reports how many commit objects carry the account name **in the author name** — that line is informational.

## 3. Full regression in the release clone

```bash
cd ~/Documents/RUVIA-release
node -v        # 22.12 or newer (verified on 26.13.1)
npm ci
npm run typecheck && npm run lint && npm test && npm run test:reference
npm run build && node scripts/extract-css.mjs --check
npm run test:e2e && npm run test:cross
npm audit --omit=dev
```

Expected (RUVIA-004 clean-clone baseline): 89 unit, 9 + 15 reference, 88 e2e, 73 cross-browser, 0 skipped,
0 vulnerabilities; entry chunk 413.8 kB / 137.2 kB gzip, no source maps, no chunk-size warning.

## 4. Create the GitHub repository and push (release clone only)

Check first, in GitHub → Settings → Emails: **Keep my email addresses private** and **Block command line pushes
that expose my email** are both on. With the second one on, GitHub itself rejects a push that contains a private
email, which is a useful last guard.

```bash
cd ~/Documents/RUVIA-release
git log --format='%ae %ce' | sort -u          # must show only the noreply address
git config --local --get user.email           # noreply
gh auth status                                # the account that will own the repository
gh repo create <repo-name> --public --source=. --remote=origin \
  --description "RUVIA – educational pocket-money and savings tracker (Ignite AI Buildathon 2026, MoneyWise)"
git push -u origin main
```

Do **not**: push from `~/Documents/RUVIA` (it still contains the personal history), add the original as a remote,
use `--force` later, or let GitHub create a README/licence in the new repository (that would make the first push
non-fast-forward).

After pushing, on github.com: the commit count matches; open a few commits and confirm the noreply address; search
the repository for the old email domain and the account name (expect nothing except, if D1 unchanged, the author
name); confirm the three removed files are absent.

## 5. Vercel

Dashboard route (recommended): **Add New → Project → Import Git Repository** → the new repository, then:

| Setting | Value |
|---------|-------|
| Framework preset | Vite |
| Install command | `npm ci` |
| Build command | `npm run build` |
| Output directory | `dist` |
| Node.js version | 22.x or 24.x (project needs ≥ 22.12) |
| Environment variables | **none** (RUVIA uses none) |
| Production branch | `main` |

`vercel.json` (already committed) rewrites client-side routes such as `/app/transactions` to `index.html`.

CLI alternative (from the release clone only): `vercel link` then `vercel --prod`. The CLI creates `.vercel/`,
which is git-ignored.

## 6. Post-deployment checks (on the real URL)

- `/` and `/app` load over HTTPS; a hard reload on `/app/transactions`, `/app/savings`, `/app/settings` still shows
  the workspace (rewrite works); `/nope` shows the 404 page.
- Static files are served as files, not as the app: `/favicon.png`, `/robots.txt`,
  `/images/workspace-light.1426.webp`, `/fonts/…woff2`, `/brand/ruvia-symbol.png` (the rewrite's exclusion list
  does not name `images/` or `robots.txt`; Vercel serves existing files before rewrites, but confirm it).
- DevTools → Network on `/` and `/app`: only the site's own origin (Vercel may add its own analytics only if you
  turn it on — leave it off); Console: no errors (one HydrateFallback warning unless D3 applied).
- Run the IAIB F1–F6 walkthrough and the ₹4,500 scenario once by hand on the deployed site.
- Real devices (not done in RUVIA-004): an iPhone with Safari and an Android phone with Chrome — the checklist is
  in `docs/engineering/ruvia-004-independent-verification.md` §8 and §10 (VoiceOver / TalkBack).
- Lighthouse on the deployed URL (mobile + desktop), saved as evidence.

## 7. Rollback

- Vercel: **Deployments → previous deployment → Promote to Production** (instant).
- GitHub: Settings → Change visibility → Private, if anything sensitive is found after publishing; then rebuild the
  release clone and create a new repository (rewriting an already-public history does not remove copies others made).

## 8. Submission (owner only)

Submit the GitHub URL and the Vercel URL in the IAIB form yourself; record the demonstration video using the
checklist in the verification report §17. RUVIA-004/005 do not upload or submit anything.

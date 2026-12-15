# RUVIA-005 — Final release report

15 Dec 2026. Owner-approved release phase: approved corrections, sanitised public history, GitHub publication
and Vercel deployment. Evidence: `docs/engineering/ruvia-005/evidence/`.

| | Status |
|---|---|
| Approved corrections (D2, D3, D4, backup restore) | **Applied and verified** |
| Regression (development repository, fresh clone) | **Pass** — 115 unit, 9 + 15 reference, 88 Chrome e2e, 73 cross-browser, 0 skipped, 0 vulnerabilities |
| Sanitised release history (D1 identity) | **Privacy gate PASS**, independent inspection clean |
| Regression in the sanitised release clone | **Pass** (same totals) |
| Public GitHub repository | **Published:** https://github.com/sudeepreddygowni/ruvia (public, verified without sign-in) |
| Vercel production deployment | **Live:** https://ruvia-nu.vercel.app (Hobby, Git-connected to `main`, public) |
| Production verification | **Pass:** 24 / 24 independent checks on the live URL; Lighthouse 98–100 performance, 100 accessibility, best practices and SEO |

Production URL, project, deployment id and the commit each verified deployment was built from are recorded in
`docs/engineering/ruvia-005/deployment.md`, so this report never has to quote its own commit.

## 1. Applied corrections

| Change | Commit subject | Verification |
|---|---|---|
| D3 React Router warning | Router: render nothing while the first route loads… | 0 console messages on every route (was one warning per full load) |
| D2 Manifesto contrast | Landing manifesto: dimmed words start at 0.46 opacity… | 3.13:1 light, 4.37:1 dark (was 1.41 / 1.49); reveal ends at opacity 1; reduced motion unchanged; Lighthouse landing accessibility 97 → 100 |
| D4 Right-sized brand files | Brand: load right-sized copies of the logo and favicon… | Symbol 120×95 (17 kB, was 81 kB); full logo 336×313 (67 kB, was 149 kB); favicon 32 + 64 px and 180 px touch icon (was one 91 kB file). At 2× and 3× density every logo has ≥ 1 file pixel per screen pixel; screenshots in `evidence/screenshots/`. Masters unchanged and still served |
| Backup restore | Backup restore: refuse the whole file if any record or the goal is invalid | 26 new unit cases; e2e: rejected files leave the ledger byte-identical, also after reload; a valid backup with an expired goal restores |
| Test evidence | Playwright: keep each run's failure evidence in its own folder | `test-results/e2e-<time>/`, `test-results/cross-<time>/` |
| Hosting config | `vercel.json` declares framework, `npm ci`, `npm run build`, `dist`; rewrite also excludes `images/`, `robots.txt`, the touch icon | Static routing unchanged for app routes |

Not changed (documented limitations, per the brief): independent percentage rounding, the ASCII hyphen in one
Insights line (protected file), reduced-motion redraws of an identical frame, CSV formula guard (kept as is). No
storage schema or key changed (`ruvia.v1`, `ruvia.theme`). No new features; the design freeze held.

Entry chunk: 413.82 → 415.83 kB (137.20 → 137.80 kB gzip), from the restore checks in the always-loaded storage
module.

## 2. Privacy verification

- Release clone built by `docs/engineering/ruvia-004/sanitise-release.sh` in a temporary folder outside iCloud,
  with `NEW_NAME=Sudeep` and the owner's GitHub noreply address. Only the owner's own identity (matched by email)
  is rewritten; any other identity would be left and fail the gate.
- `verify-release-privacy.sh`: **RESULT: PASS** — same number of commits as the original; dates, messages and order identical; 1 name
  (Sudeep) and 1 email (noreply) across all author/committer fields; 0 objects containing the old email, the home
  path or the account name (any letter case); `.claude/`, the design export and the source ZIP in 0 commits; no
  remotes, tags, stashes or `refs/original`; `user.email` set locally only; global Git configuration untouched.
- Independent inspection of every object in the history: only `noreply@anthropic.com` appears as an email in
  file contents; 0 hits for the account name, its family-name fragment, home paths (macOS, Linux, Windows), GitHub
  or cloud tokens, private keys, secrets or phone numbers; no `.env`, key, editor or tooling files in any commit;
  `Co-Authored-By: Claude Opus 5.5` trailers kept on every commit. Image metadata: only the resized logo files carry metadata
  (EXIF/XMP colour space and pixel dimensions written by `sips`), nothing personal.
- Original repository: unchanged history, never given a remote. Backups: iCloud-synced bundles and mirror in
  `~/Documents/RUVIA-private/backup/`, and a **local-only** copy outside synced folders in `~/RUVIA-local-backup/`
  (bundles of the final development commit, design export, source ZIP, SHA-256 sums, all verified).

## 3. Test results

| Command | Development (fresh clone) | Release clone |
|---|---|---|
| `npm ci` / `npm audit` | 0 vulnerabilities | 0 vulnerabilities |
| typecheck, lint | pass | pass |
| `npm test` | 9 files, **115 passed** | 115 passed |
| `npm run test:reference` | 9 + 15 passed | 9 + 15 passed |
| build, `extract-css --check` | pass | pass |
| `npm run test:e2e` | **88 passed** | 88 passed |
| `npm run test:cross` | **73 passed** | 73 passed |

Independent checks on the corrected build (`docs/engineering/ruvia-004/independent-tests/`): 24 / 24 — the
₹4,500 scenario on desktop and phone sizes, persistence after closing a real Chrome, 10 edge cases, Lightfall
(both themes, one loop, pause, cleanup, WebGL fallback, reduced motion), 111 requests all same-origin with 0
console messages, direct `/app` without Lightfall, keyboard, manifesto contrast, logo sharpness.

## 4. Performance and accessibility

Lighthouse 13.8.0, medians of 3, simulated throttling (mobile: Moto G Power profile, slow 4G).

| Page | Form | Production perf | Local perf | A11y | BP | SEO | Production LCP | CLS | TBT |
|---|---|---|---|---|---|---|---|---|---|
| Landing | mobile | **98** | 95 | 100 | 100 | 100 | 2.44 s | 0 | 54 ms |
| Landing | desktop | **100** | 100 | 100 | 100 | 100 | 0.27 s | 0 | 0 |
| Workspace | mobile | **99** | 99 | 100 | 100 | 100 | 1.63 s | 0.002 | 0 |
| Workspace | desktop | **98** | 100 | 100 | 100 | 100 | 0.38 s | 0 | 0 |

Accessibility, best practices and SEO are 100 on production as well as locally. One of the three mobile workspace
runs flagged `robots-txt`; two direct re-checks passed and the median SEO score is 100 (a one-off fetch failure).
Production evidence: `docs/engineering/ruvia-005/evidence/production/`.

axe (project suite, every screen, light and dark): no violations. This is not a claim of full WCAG conformance.

## 5. Publication and deployment

The first attempt was blocked: GitHub and Vercel timed out from this Mac's network while other sites worked. In
RUVIA-005B the network was open again and the owner re-authorised creation.

1. `publish.sh` re-ran the privacy gate (**PASS**, every object checked), confirmed the GitHub CLI account matches
   the commits' noreply owner, found `ruvia` free, created `sudeepreddygowni/ruvia` **public and empty** (no
   GitHub README or licence), pushed only the sanitised release clone and verified it without sign-in: public,
   same head, same commit count, every author and committer `Sudeep` with the noreply address.
2. The Vercel CLI's saved token had expired, so the Vercel connector was used. Linking first failed because the
   Vercel account had no GitHub login connection; the owner connected GitHub to Vercel and installed the Vercel
   GitHub app for this repository. No project was left behind by the failed attempt.
3. Project `ruvia` was created **linked to the GitHub repository** (production branch `main`, so later pushes
   deploy by themselves), then set to: framework Vite, `npm ci`, `npm run build`, output `dist`, Node 22.x, no
   environment variables, no password or Vercel-login protection, no toolbar, no analytics or other paid
   features. The account is on the Hobby plan.
4. The production deployment was built by Vercel from the GitHub commit (build log: 0 vulnerabilities; the same
   asset file names, so the same bundle, as the locally verified build). `ruvia.vercel.app` was already taken on
   Vercel, so the production address is **https://ruvia-nu.vercel.app**.

Unauthenticated HTTP checks (`evidence/production/http-checks.txt`): every app route, including a refresh on each
deep link, returns the app (200, `text/html`); unknown pages show the app's Not Found screen; a missing asset is a
real 404; logos, favicons and fonts have the right content types; `robots.txt` is served; HTTP redirects to HTTPS
with HSTS.

## 6. Production F1–F6 verification

Run from a fresh clone of the public repository with `BASE_URL=https://ruvia-nu.vercel.app`; every test uses a new
browser context with no stored data (equivalent to a private window); fictional data only. **24 / 24 passed**
(`evidence/production/independent-checks-production.txt`):

- **Scenario, desktop (1440 px) and phone (390 px)**: ₹4,500 pocket money; ₹820 / ₹615 / ₹410 / ₹205 → ₹2,050 spent,
  ₹2,450 balance, 40 / 30 / 20 / 10 %; goal ₹5,000 in 25 days → 49 %, ₹2,550 to go, ₹102 a day; +₹100 → ₹2,350;
  edit to ₹150 → ₹2,300; delete and Undo; search and filters; smart alerts; reload keeps everything. 0 console
  messages on either size.
- **F1–F6**: validation (F1), persistence after fully closing and reopening Chrome (F2), edit and delete (F3),
  search, category, type and date filters (F4), totals, chart and savings maths (F5), rule-based alerts (F6).
- **Edge cases**: paise precision, negative balance, achieved and expired goals, midnight rollover, the 7-day
  boundary, same-date order, a failed storage write.
- **Lightfall**: WebGL2 in both themes, one render loop, pauses off screen, stops and removes its canvas when
  leaving the landing page, static fallback without WebGL, reduced motion.
- **Network**: 111 requests across the landing page and every workspace screen, all same-origin (no third-party
  requests), no duplicate scripts; `/app` loaded directly downloads no landing code.
- **Manifesto contrast** 3.13:1 light, 4.37:1 dark; **logo sharpness** at 2× and 3× density.

The first production run passed 21 of 24. The three failures were test timing, not app faults, found from the
failure snapshots: two read the transaction list before its lazily loaded screen arrived over the network (the
snapshot shows the rows present), and one took the landing page's own `<main><h1>` as proof the workspace had
opened, so it measured while Lightfall was still, correctly, on screen. The tests now wait for a visible row and
for the workspace URL and navigation; no assertion was changed. The second run passed 24 / 24 (the first run's log
is kept as `independent-checks-production-first-run.txt`).

## 7. Known limitations

As in the README: one browser and device; Undo for 6 s; percentages rounded independently; tested in Chrome and
Playwright WebKit with emulated phones only; no screen-reader, Safari-app, Firefox or physical-phone testing yet;
the ₹ sign uses the system font; educational prototype.

## 8. Owner manual checklist (environments not tested)

- **iPhone, Safari** and **Android, Chrome** on the live URL: landing animation; Open RUVIA; add ₹4,500 and the four
  expenses (totals as above); close the browser fully and reopen (records stay); edit, delete, Undo; landscape;
  dark mode; Settings → Download backup.
- **Safari on Mac** and **Firefox**: same steps on a laptop.
- **VoiceOver** (Mac: Cmd+F5; iPhone) and **TalkBack**: page headings, "Skip to content", the Add dialog's name,
  labels and error summary, the save notice and Undo, the balance and chart text, the filter result count.

## 9. Video outline (2–3 minutes) and submission checklist

| Time | Show | Say |
|---|---|---|
| 0:00–0:15 | Landing page, scroll to the manifesto | The problem: pocket money disappears; RUVIA is private, browser-only, no account |
| 0:15–0:40 | **F1** Add ₹4,500 pocket money; try "-5" to show validation; add ₹820, ₹615, ₹410, ₹205 | Validated entries, amounts kept as whole paise |
| 0:40–1:00 | **F5** Overview: ₹4,500 / ₹2,050 / ₹2,450, chart 40/30/20/10 % | Totals and category chart from one ledger |
| 1:00–1:20 | **F5** Savings Studio: goal ₹5,000 in 25 days → 49 %, ₹102/day; move a What-if slider | Daily target = remaining ÷ days, rounded up |
| 1:20–1:35 | **F6** Smart alerts and Insights with the shown calculation | Rule-based alerts on your data, not an AI model |
| 1:35–1:55 | **F3** Edit a record, delete it, Undo; totals update | Every number recalculates at once |
| 1:55–2:10 | **F4** Search and filter by category and date | |
| 2:10–2:25 | **F2** Reload, close and reopen the browser: records stay | Stored only in this browser |
| 2:25–2:45 | Dark mode, phone layout, Capture (CSV), Settings backup | |
| 2:45–3:00 | Disclaimer and AI disclosure | Educational; not a bank; AI tools used are listed in the README |

Submission checklist (owner): public GitHub link opens without sign-in; live link opens without sign-in in a
private window; README shows the live link; video 2–3 minutes covering F1–F6; AI usage disclosed; fictional data
only; form submitted personally.

## 10. Rollback

- Vercel: project `ruvia` → Deployments → a previous deployment → Instant Rollback / Promote to Production; or
  remove the project. Pushing a revert to `main` also redeploys.
- GitHub: Settings → Change visibility → Private. A history already made public cannot be recalled from copies.
- Development history: `~/RUVIA-local-backup/` and `~/Documents/RUVIA-private/backup/` bundles (`git clone <bundle>`).

## 11. AI usage and licences

AI use is disclosed in `README.md` and `docs/compliance/AI-USAGE.md` (ChatGPT, ChatGPT Image Generation, Claude
Design, Claude Code). Licences: RUVIA's own work all rights reserved; Lightfall MIT + Commons Clause with its
licence beside the code; fonts SIL OFL 1.1; libraries under their own licences (`THIRD_PARTY_NOTICES.md`).

# RUVIA-004 — Independent release verification

Verification of RUVIA at commit `aa0bf83` (end of RUVIA-003), 14–15 Dec 2026. Every result below was produced
in this pass, from a fresh clone, unless it says otherwise. Evidence is in `docs/engineering/ruvia-004/`.

| Verdict | Result |
|---------|--------|
| **Engineering verification** | **PASS** — every baseline command reproduced on a clean clone with identical build output; the brief's financial scenario and edge cases pass through visible controls on desktop and phone viewports; no P0, no P1 product defect. Two P3 product defects and one P2 accessibility issue have reviewable patches (not applied). Coverage gaps (real devices, native Safari, Firefox, screen readers) are listed as pending owner checks, not as passes. |
| **Public release** | **NO-GO for the current repository; CONDITIONAL GO for the sanitised release clone.** The original history contains personal information (personal email in all 19 commits, home-folder path and account name in 4 files across 10 commits). The sanitised trial clone passes the privacy scan. Conditions: owner decision on the author **name** (D1), owner approval of RUVIA-005, and the final release clone built from the RUVIA-004 commit passing `verify-release-privacy.sh` and the full regression (§14). |

**Independence disclosure.** This pass was carried out by the same AI tool (Claude Code, Claude Opus 5.5) that wrote
RUVIA-001 to -003. To limit self-confirmation, the scenario and edge-case checks were written afresh
(`docs/engineering/ruvia-004/independent-tests/`), read only what a user sees (visible text, roles, labels), and did
not reuse the project's helpers or selectors. It is still not a human-independent review. Nothing was assigned marks.

Contents: 1 Scope · 2 Clean clone · 3 Baseline · 4 F1–F6 · 5 Financial scenario · 6 Edge cases · 7 Intermittent
failures · 8 Browsers and devices · 9 Visual fidelity · 10 Accessibility · 11 Lightfall · 12 Performance ·
13 Security and data handling · 14 Repository privacy · 15 Licences · 16 Code quality · 17 Submission readiness ·
Findings (P0–P3) · Appendix: how to re-run.

---

## 1. Scope and method

- **In scope:** brief RUVIA-004 §3–§20 and the owner's privacy authorisation (items 1–10).
- **Changed in the original repository:** documents only — this report, `ruvia-005-deployment-handoff.md`,
  `docs/engineering/ruvia-004/` (scripts, patches, evidence, proposed brand files, independent tests), wording in
  `THIRD_PARTY_NOTICES.md` and `docs/compliance/AI-USAGE.md`, three `.gitignore` entries. **No application source,
  test, style or asset file was changed.** Protected files (`ledgerStore.ts`, `operations.ts`, `LedgerProvider.tsx`,
  `useLedger.ts`, `viewModels.ts`, `WorkspaceUIProvider.tsx`) and the `ruvia.v1` / `ruvia.theme` schemas: untouched.
- **Not done (by instruction):** no push, deploy, upload or submission; no global Git configuration change; no
  history rewrite of the original repository; no original asset deleted.
- **Tools:** Node v26.13.1, npm 11.20.0, Vite 8.4.2, Vitest 5.1.2, Playwright 1.66.0 with Google Chrome
  158.0.8127.108 and Playwright WebKit, Lighthouse 13.8.0, macOS (Apple silicon).

## 2. Clean-clone verification (§3)

| Check | Result |
|-------|--------|
| Isolation | `git clone --no-local` of `aa0bf83` into a scratch folder; remote removed; `node_modules` absent before `npm ci` |
| Install | `npm ci`: 215 packages, 0 vulnerabilities. Warning: fsevents install scripts not covered by npm's script allow-list (P3-7) |
| Node version | `engines.node >= 22.12.0`; verified on 26.13.1. No `.nvmrc` (optional) |
| Build inputs tracked | Everything the build reads is tracked: `index.html`, `src/`, `public/` (fonts, brand, images), configs, `scripts/copy-fonts.mjs`, `scripts/extract-css.mjs`, `reference/approved-v2.1/` (reference tests). Nothing was copied from the development folder |
| Machine-specific paths | None in source, configs or scripts. Present only in history (4 evidence files, see §14) |
| Claude Design services | None at runtime. The design export HTML at the repository root loads Google Fonts / jsDelivr if opened, but nothing imports it; it is excluded from the public release |
| Environment variables | None read by the app (`import.meta.env` unused). Test-only optional: `RUVIA_FIREFOX`, `RUVIA_AXE_OUT` (documented in the configs) |
| Build output | Byte-identical chunk names/hashes to RUVIA-003 (`index-Bj9aXMZv.js` etc.) — the build is reproducible |

## 3. Baseline commands (§4)

Clean clone, 14 Dec 2026 21:55 IST. Full log: `ruvia-004/evidence/baseline-summary.txt` and `evidence/logs/`.

| Command | Result |
|---------|--------|
| `npm run typecheck` / `npm run lint` | pass / pass |
| `npm test` | 8 files, **89 passed** |
| `npm run test:reference` | 9 passed + 15 journey steps passed |
| `npm run build` | entry `index` **413.82 kB / 137.20 kB gzip**; LandingPage 40.03 / 13.66; WorkspaceLayout 19.63 / 6.24; workspaceUi 18.73 / 7.48; WorkspaceScreens 44.34 / 10.69; CSS 46.17 / 8.09. No source maps, no chunk-size warning |
| `node scripts/extract-css.mjs --check` | ok |
| `npm run test:e2e` (Chrome) | **88 passed, 0 skipped** |
| `npm run test:cross` (WebKit, iPhone-WebKit, Android-Chrome emulation) | **73 passed, 0 skipped** |
| `npm audit` / `npm audit --omit=dev` | 0 / 0 vulnerabilities |

Brief's expected totals confirmed: landing first load 137.20 + 13.66 = **150.86 kB gzip**; workspace
137.20 + 6.24 + 7.48 + 10.69 = **161.61 kB gzip**. No assertion was removed, no check disabled, no timeout raised.
Three later full Chrome runs: 87/88, 88/88, 88/88 (§7).

## 4. IAIB F1–F6 through visible controls (§5)

Two layers of evidence: the project's own `iaib-f1-f6.spec.ts` (passes in the baseline, Chrome and WebKit), and
this pass's separately written specs, which drive only visible controls and read only visible text.

| Feature | Desktop 1440×900 | Phone 390×844 (Chrome emulation) | Independent evidence |
|---------|------------------|----------------------------------|----------------------|
| F1 Add a validated entry | Pass | Pass | Dialog from the visible "Add transaction" button; 7 invalid inputs rejected with field messages linked by `aria-describedby`, `aria-invalid`, and a `role=alert` summary "Please fix 2 fields below before saving."; nothing saved (`edges` F1) |
| F2 Saved history | Pass | Pass | Newest first; survives reload; survives **closing and reopening a real Chrome with a persistent profile** (`scenario` F2) |
| F3 Edit and delete | Pass | Pass | Edit ₹100 → ₹150 and delete with Undo; totals, chart and goal update at once (§5) |
| F4 Filter or search | Pass | (project suite) | Note search, category search, category filter, Money-in chip, custom range, empty state "Showing 0 of 3 records", invalid range "The start date is after the end date / Swap the From and To dates.", Clear (`edges` F4) |
| F5 Goal and dashboard | Pass | Pass | Received / spent / balance, category legend with ₹ and %, Savings Studio 49 %, ₹2,550, 25 days, ₹102/day |
| F6 Smart alerts | Pass | Pass | Overview alert "Food and snacks represents 40 %" and the daily requirement ₹102; Insights 7-day comparison with its calculation |

"Phone" here is Chrome's device emulation at 390×844, not a physical phone (see §8).

## 5. The financial scenario (§6)

Run through visible controls only, at 1440×900 and 390×844, with the clock fixed at 14 Dec 2026 10:00 so that
"25 days" is reproducible (goal date 8 Jan 2027). Evidence: `evidence/indep-final.txt`,
`evidence/screenshots/desktop-*.png`, `mobile-*.png`.

| Step | Expected (brief) | Observed (desktop and phone) |
|------|------------------|------------------------------|
| ₹4,500 in; out ₹820 / ₹615 / ₹410 / ₹205 | spent ₹2,050, balance ₹2,450, 40/30/20/10 % | ₹4,500 / ₹2,050 / ₹2,450; legend exactly "Food and snacks ₹820 40%", "Entertainment ₹615 30%", "Travel ₹410 20%", "Other expenses ₹205 10%" |
| Goal ₹5,000, 25 days | 49 %, ₹2,550 remaining, ₹102/day | 49 %, ₹2,550, 25 days, ₹102 / day (Studio and Overview alert) |
| + ₹100 food | ₹2,150 / ₹2,350, food ₹920, ₹106/day | ₹2,150 / ₹2,350; food ₹920 (43 %); ₹106 / day |
| Edit to ₹150 | ₹2,200 / ₹2,300, ₹108/day | ₹2,200 / ₹2,300; ₹108 / day; Studio remaining ₹2,700 |
| Delete, then Undo | the edited record returns | ₹150 record back, 6 rows, totals as after the edit |
| Delete, toast expires | original values | ₹2,050 / ₹2,450 / ₹102 / day |
| Reload | persists | 5 rows, same totals |
| NaN / Infinity anywhere | never | none in any visible text at any step |

**Result: matches the brief exactly at every step, on both viewports.**

## 6. Edge cases (§6)

All 10 pass (`independent-tests/edges.indep.ts`, clock installed at 14 Dec 2026 10:00).

| Case | Observed |
|------|----------|
| Validation | Empty → "Enter an amount."; `-5` → minus-sign message; `abc` → "Use numbers only…"; `0` → "Amount must be more than ₹0."; `1.234` → "Use at most two decimal places."; above ₹10,00,000 → range message; `1e3` rejected; future date, missing category and year 1999 rejected |
| Large amounts | 3 × ₹10,00,000 → ₹30,00,000 (Indian grouping), no overflow or exponent |
| Currency precision | ₹0.10 + ₹0.20 − ₹0.01 = **₹0.29** (integer paise, no float drift) |
| Negative balance | "Balance below zero", −₹200; goal progress 0 %, ₹100/day, no NaN |
| Empty ledger / zero expenses | "No spending recorded yet"; percentages and charts render without NaN |
| Goal achieved | 100 % |
| Goal expiring today / expired | "Due today" with ₹4,000; after the clock passes midnight, "The target date has passed" at 20 % **without a reload** |
| Date rollover | 25 days / ₹102 → 24 days / ₹107 at midnight without a reload |
| 7-day boundaries | Insights "LAST 7 DAYS · 8 Dec–14 Dec ₹75", previous ₹100; the "Last 7 days" filter includes today−6 and excludes today−7. The calculation line shows `-25.0%` with an ASCII hyphen while the rest of the app uses "−" (P3-2) |
| Same-date ordering | Newest-created first (C, B, A) |
| Failed storage write | Banner "Your latest changes aren't saved" and toast "…Not saved: this browser refused to store it (storage may be full)…"; data kept in memory; the next successful write saves both records, which survive reload |

## 7. Intermittent failures (§7)

Three distinct one-off failures are known. Their failure artifacts were overwritten by later runs (the Playwright
`test-results/` folder is reused), so none can be traced to a root cause after the fact.

| # | Failure | Seen | Reproduction attempts | Classification |
|---|---------|------|-----------------------|----------------|
| I-1 | F3 (desktop) failed after 6.2 s | RUVIA-003, once | F3 desktop + mobile × 25 targeted repeats (workers 2 and 4): 50/50 pass, 6.3–10.0 s; 3 full suites: pass, max 6.9 s | **Unresolved; probable test synchronisation.** 6.2 s fits a 5 s auto-wait expiring ~1 s in, during the initial adds. Not reproduced |
| I-2 | Landing CDN check: `page.waitForLoadState: Target page, context or browser has been closed` after **439 ms** | RUVIA-003, once | × 25 targeted repeats: 25/25 pass (1.6–3.3 s); 160 stressed landing→workspace loads with 4 parallel workers and crash/close/detach listeners: **0 crashes, 0 unexpected closes** | **Environment (probable), unresolved.** A closed browser at 0.4 s is not something page code can cause; it coincided with other Chrome/servers being started and stopped in the same session. No matching crash report |
| I-3 | Showcase test: `locator.scrollIntoViewIfNeeded: Frame has been detached` after 1.5 s | RUVIA-004 full run 1 of 3 | Runs 2–3 pass; the stress test above includes the same scroll on the same image: 0 errors | **Unresolved; test or browser level, not an app defect on the evidence.** The app never navigates or reloads itself (no `location.*` writes in `src/`); a detached main frame needs a navigation or a closed page |

No app defect was found behind any of them. **Recommendation (P2-2):** keep each run's artifacts
(`--output test-results/<run-id>`), and keep `trace: 'retain-on-failure'`, so the next occurrence can be diagnosed.
Retries were not added, and no timeout was raised.

## 8. Browsers and devices (§8)

| Environment | What it is | Result |
|-------------|-----------|--------|
| Google Chrome 158 (desktop, macOS) | real browser | 88/88 e2e; independent specs 18/19 (the 1 is the HydrateFallback warning, P3-1) |
| Chrome 390×844, 375×812, Android profile | **emulation** in desktop Chrome | pass |
| Playwright WebKit (desktop and iPhone profile) | **the WebKit engine as built by Playwright — not Safari** | 61 + 6 pass |
| Native Safari (macOS) | real browser | **Not verified.** Computer-use access to Safari was not available (macOS Accessibility and Screen Recording permissions not granted); pending owner check |
| Firefox | — | **Not verified.** Playwright's Firefox build exits at launch with "Could not find profile folder." (default profile, isolated HOME, short TMPDIR and headed all fail the same way). No system Firefox installed. Pending |
| Physical iPhone / Android phone | real devices | **Not verified.** Pending owner check |

**Owner device checklist (pending).** On an iPhone (Safari) and an Android phone (Chrome), on the deployed URL:
1. Landing loads; hero animation runs; scrolling is smooth; "Open RUVIA" opens the workspace.
2. Add ₹4,500 in, then the four expenses from §5; totals and chart match §5.
3. Close the browser fully (swipe away), reopen the URL: records still there.
4. Edit and delete a record; Undo from the toast.
5. Rotate to landscape: no sideways scrolling; the add dialog's Save button reachable with the keyboard open.
6. Switch the phone to dark mode: the site follows; text readable.
7. Settings → Download backup works (file appears in Files / Downloads).

## 9. Visual fidelity (§9)

The RUVIA-002 capture script was re-run on the clean clone with the fixed clock, and every regenerated PNG was
compared pixel by pixel with the committed one.

- **RUVIA-002 approved set: 19 of 22 screenshots pixel-identical.** `landing-showcase-light/dark` differ in 7 % of
  pixels, maximum channel difference 88–104: the showcase now loads a WebP copy of the same capture (RUVIA-003); a
  crop shows no visible difference. `mobile-savings-390-full` differs in 0.04 % of pixels, maximum 9 (anti-aliasing).
- The RUVIA-001 set is historical (Phase-1 placeholders and capture sizes); it differs where the app was meant to
  change and is not a fidelity reference.
- The full-page captures show an empty footer logo because the logo is `loading="lazy"` and a full-page screenshot
  does not scroll; scrolled into view it loads (560 px, `/brand/ruvia-full-logo.png`). Not a defect.
- Lightfall hero renders in both themes (`evidence/screenshots/lightfall-light.png`, `lightfall-dark.png`).

**Manifesto contrast (P2-1).** At the start of the scroll reveal every word is at opacity 0.16:
**1.41:1 (light) and 1.49:1 (dark)**. The text is large (≥ 32 px, weight 500), so WCAG 1.4.3 requires 3:1.
Minimum opacity for 3:1 is 0.45 (light) / 0.36 (dark); for 4.5:1, 0.58 / 0.48. Proposed correction
(`ruvia-004/patches/0002-…`, **not applied, needs owner approval** because it changes the approved animation's
starting brightness): floor 0.46 → **3.13:1 light, 4.37:1 dark**, measured in Chrome. Curve, timing and end state
(opacity 1) unchanged; reduced motion unchanged (all words fully visible). Before/after in both themes:
`evidence/screenshots/manifesto-before-after.png`. With the patch: unit 89/89, e2e 88/88.

**Brand assets.** Masters unchanged (SHA-256 recorded). Optional derived files in `ruvia-004/proposed-brand/`
(aspect-preserving `sips` resizes, not redrawn): favicon 320 px 91 kB → 64 px 6.9 kB / 32 px 2.8 kB; Apple touch
icon 180 px 33 kB; symbol 320×254 81 kB → 120×95 17 kB (shown at 40×32); full logo 560×522 149 kB → 336×313
67 kB (shown at most 103×96). Using them needs `Brand.tsx`, `index.html` and one test expectation changed — owner
decision D4.

## 10. Accessibility (§10)

| Check | Result |
|-------|--------|
| axe (project `a11y.spec.ts`, every screen, light and dark) | Reproduced: pass in the baseline e2e run |
| Lighthouse accessibility | landing 97 (manifesto contrast only, P2-1), workspace 100 |
| Skip link | First Tab on `/app` focuses "Skip to content", visible at 12,12 (123×38) with a 2 px solid outline |
| Focus visibility | Buttons show a 2 px solid brand outline |
| Dialog | Opens with focus in Amount; 40 Tab presses stay inside; Escape closes; focus returns to the opener |
| Field errors | Messages tied by `aria-describedby`, `aria-invalid="true"`, summary in `role=alert` |
| Toast Undo by keyboard | Covered by the project suite (`keyboard.spec.ts`), passing; not re-tested separately |
| Charts | Donut and week chart have text alternatives (`role=img` with totals; legend with ₹ and %) |
| Reduced motion | Lightfall draws one still frame and no loop; manifesto fully visible; GSAP reveals off |
| **Screen readers** | **Pending.** VoiceOver and TalkBack could not be driven in this environment |

**Owner screen-reader checklist (pending).** VoiceOver on macOS Safari (Cmd+F5) and iPhone; TalkBack on Android:
1. Landing: headings read in order (H1 "Make every rupee meaningful."); "Open RUVIA" announced as a link.
2. Workspace: "Skip to content" is the first item; landmarks: navigation, main.
3. Add transaction: the dialog is announced with its name; each field label is read; submitting empty reads the
   error summary and the Amount error.
4. After saving: the toast is announced; "Undo" can be reached and activated.
5. Overview: balance, received, spent read with "₹"; the donut reads its text alternative.
6. Transactions: the filter fields have labels; the result count ("Showing n of m records") is announced.
7. Savings Studio: percentage and "₹ per day" are read.
Record pass/fail per item with device, OS and browser versions.

## 11. Lightfall (§11)

Instrumented WebGL2 in Chrome (`independent-tests/lightfall.indep.ts`):

| Check | Observed |
|-------|----------|
| Shader renders, both themes | Real frames in light and dark (screenshots) |
| Intro warp | `uTail` 2.53 → 15.2 over the intro, then steady (197 samples) |
| Cursor | `uMouse.z` 0 → 0.19 when the pointer enters the hero |
| One loop | 61 rAF/s, 14 draw calls per frame (the 14 streak passes), no second loop |
| Theme switch | Same canvas, `uTail` stays 15.2 (no intro replay) |
| Offscreen pause | 0 draws in 0.8 s with the hero scrolled away |
| Route unmount | Leaving the landing page: 0 draws, 0 canvases |
| Strict Mode / rapid route changes | Project tests pass: exactly one canvas and one loop |
| WebGL disabled (`--disable-webgl --disable-webgl2 --disable-3d-apis`) | `data-lightfall="fallback"`, static background, page fully usable, 0 errors |
| Reduced motion | 56 draws at load (one still frame), 0 when idle; pointer moves cause a few redraws (70 over 5 moves) of an **identical** frame, then stop; lens off (`uMouse.z` = 0). Harmless but wasted work (P3-8) |
| Direct `/app` | Loads only the entry, WorkspaceLayout, workspaceUi, WorkspaceScreens chunks; no LandingPage chunk; no WebGL context created |
| Notices | `LICENSE.md` beside the port, source header and `THIRD_PARTY_NOTICES.md` present |

## 12. Performance (§12)

- Bundle: exactly as expected (§3); `dist/` has no `.map` files; no chunk-size warning.
- Code splitting: landing and workspace are separate route chunks; the workspace never downloads Lightfall.
- Lazy assets: showcase WebP (1426 w / 2852 w) and footer logo are `loading="lazy"`.
- Fonts: local `.woff2` subsets only; no Google Fonts or CDN request on any route.
- Duplicate JS: none within a page load (each chunk requested once).
- Console: no errors; one warning per full load (P3-1).
- **Lighthouse 13.8.0** (medians of 3, simulated throttling, local preview; laboratory numbers, not field data):

| Page | Form | Perf | A11y | BP | SEO | LCP | CLS | TBT |
|------|------|------|------|----|-----|-----|-----|-----|
| Landing | mobile | 90 | 97 | 100 | 100 | 3.68 s | 0 | 22 ms |
| Landing | desktop | 100 | 97 | 100 | 100 | 0.20 s | 0 | 0 |
| Workspace | mobile | 99 | 100 | 100 | 100 | 1.68 s | 0.002 | 0 |
| Workspace | desktop | 100 | 100 | 100 | 100 | 0.20 s | 0 | 0 |

These match RUVIA-003's medians within 3 ms LCP / 3 ms TBT. Landing mobile LCP (the hero headline after fonts
and the entry chunk under simulated 4G) is the one "needs improvement" metric; no change proposed under the design
freeze.

## 13. Security and data handling (§13)

- Production network: **111 requests across `/`, `/app` and every workspace screen, all same-origin**; 0 third-party.
- Storage: only `localStorage` keys `ruvia.v1` (ledger) and `ruvia.theme`. No cookies, sessionStorage or IndexedDB.
  No `localStorage.clear()`.
- No `fetch`/XHR, no analytics, no API keys, no environment secrets.
- No `dangerouslySetInnerHTML`, `innerHTML`, `eval` or `new Function` in `src/`; React escapes all user text.
- No `target="_blank"` links without `rel`.
- CSV export neutralises spreadsheet formulas by prefixing `'`; import is parsed locally (FileReader), never executed.
- Backup restore validates shape and types before replacing data, keeps the current data on failure.
- Not present: HTTP security headers (CSP, `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors`) — P3-6.

## 14. Repository privacy (§14 and the owner's authorisation)

**Original repository (scan, counts only — no values printed).** 1 branch, 19 commits, no tags, stashes or remotes.

| Item | Found |
|------|-------|
| Author/committer email | One personal email address on all 19 commits |
| Author/committer name | One name, which is a personal account name (owner decision D1) |
| Home-folder path / account name in file contents | 4 files (RUVIA-001/002 evidence logs) across 10 commits |
| Personal email in file contents | 0 (the word "gmail" appears only as descriptive text in reports) |
| Commit messages | 0 personal values |
| Private development files | `.claude/launch.json` tracked in one historical commit |
| Duplicate design files | `RUVIA - Workspace (V2, working app).html` (790 kB), `ruvia-v2.1-source.zip` (358 kB) |

**Done under the owner's authorisation (items 1–9):**
1. **Recoverable private backup** of the complete original repository: `~/Documents/RUVIA-private/backup/` — a
   `git bundle --all` (verified with `git bundle verify`, SHA-256 in `SHA256SUMS`) and a bare mirror (fsck clean).
2. **Separate release clone** built by `ruvia-004/sanitise-release.sh` (trial; the final one is built after this
   commit, see RUVIA-005 step 1).
3. **Noreply email configured locally** in the release clone only (global configuration untouched).
4. **Emails sanitised** in all author/committer metadata.
5. **Home path and account name** replaced with `<home>` / `<user>` in every historical file; `.claude/` removed
   from every commit.
6. **Design export and source ZIP** moved out of the public history; copies with matching SHA-256 in
   `~/Documents/RUVIA-private/archive/design-exports/`. **The originals are still in the working repository**
   (nothing deleted). `.gitignore` now prevents re-adding them to the release.
7. **Chronology preserved:** no commit dropped (no `--prune-empty`); author/committer timestamps, order and messages
   identical; Co-Authored-By trailers kept.
8. **Re-scan (`verify-release-privacy.sh`) of the trial: RESULT PASS** — 19 → 19 commits; 0 non-noreply emails;
   dates/messages/order identical; 0 hits for the email, home path or account name in blobs, trees or messages;
   removed paths in 0 commits; 0 remotes, tags, stashes, `refs/original`; local `user.email` is noreply.
   Remaining: the author **name** on 19 commits (D1).
9. Full regression in the release clone: run on the final release clone (results in the RUVIA-004 completion
   report, not in this file, because that clone is built from the commit that contains this file).

Item 10 (prepare for publication) = `ruvia-005-deployment-handoff.md`. Nothing was pushed.

## 15. Licences (§15)

Engineering verification, not legal advice.

- **Lightfall:** upstream `LICENSE.md` at commit `c58b18c20c0ef0e22a22b01fec3ae2ff59f5d5e3` (React Bits, 6 Dec 2026)
  is byte-identical (2,060 bytes) to `src/components/backgrounds/lightfall/LICENSE.md`, to
  `reference/…/LIGHTFALL-LICENSE.md` and to the copy inside the ZIP. MIT + Commons Clause.
- **Discussion #1111** ("License question: adapted components in a public open-source repo", 23 Oct 2026): the
  maintainer's accepted answer permits use in a public repository "as long as the components are part of your
  website and not redistributed as a standalone library". RUVIA ships it inside the app only. A later reply by a
  community member advises caution and legal review; `THIRD_PARTY_NOTICES.md` now says so.
- **Fonts** (SIL OFL 1.1, licence texts in `public/fonts/`), **GSAP** (standard licence, no-charge use), React,
  React Router (MIT): notices accurate.
- **RUVIA's own code has no licence file** (owner decision D5). Any future licence must exclude Lightfall.
- Removing the ZIP from the public history does not remove a licence copy that is needed: the shipped and
  `reference/` copies keep theirs.

## 16. Code quality (§16)

Reviewed: money, dates, ledger, validation, storage, backup, CSV, operations, provider, hooks, view-model rounding,
manifesto, counter, overlay, Lightfall component and engine, storage banners, routes.

Sound: integer paise throughout; one ledger store with explicit corrupt / unavailable / failed-write states; undo
restores one record into the current ledger (not a stale snapshot); today's date re-checked every 30 s, so
rollover works without reload; Lightfall's lifecycle (one loop, observers, cleanup) is tight.

Findings (no refactor done): P3-1, P3-2, P3-3, P3-4, P3-5, P3-8 below.

## 17. Submission readiness (§17)

| Item | State |
|------|-------|
| F1–F6 working on desktop and phone viewports | Yes (Chrome, WebKit engine, emulation) |
| Public repository ready | After RUVIA-005 steps 1–3 (sanitised release clone) |
| Live URL | Not deployed (RUVIA-005) |
| AI usage disclosed | `docs/compliance/AI-USAGE.md` (updated for RUVIA-004) |
| Third-party notices | Accurate |
| Real-device and screen-reader checks | Pending owner (§8, §10) |

**Demonstration video checklist** (owner records; nothing uploaded by RUVIA-004):
1. 0:00 Landing in light mode: hero animation, scroll through the manifesto and "How it works".
2. "Open RUVIA" → empty workspace; say "no account, data stays in this browser".
3. F1: add ₹4,500 pocket money; try an invalid amount to show validation.
4. Add the four expenses (₹820 food, ₹615 entertainment, ₹410 travel, ₹205 other).
5. F5: Overview totals ₹4,500 / ₹2,050 / ₹2,450 and the 40/30/20/10 % chart.
6. F5: Savings Studio, goal ₹5,000 → 49 %, ₹102 per day.
7. F6: Smart alerts and Insights with the shown calculation.
8. F3: edit a record, delete it, Undo.
9. F4: search and filter by category and date.
10. F2: close the browser, reopen — the records are still there.
11. Switch to dark mode; show the phone layout (real phone preferred; say so if it is browser emulation).
12. Settings: backup download; mention CSV import (Capture).
13. Close on the disclaimer: educational tool, no bank connection, not financial advice.
Keep it within the hackathon's length limit; use only fictional data.

---

## Findings

Format: reproduction · expected · actual · evidence · proposed resolution.

### P0 — none

### P1

**P1-1 Personal information in the original repository history (release blocker for publication).**
- Reproduction: `git log --format='%ae %an'` in the original; `git grep` the home path across `git rev-list --all`.
- Expected: public history carries only a GitHub noreply address and no machine paths.
- Actual: personal email on 19 commits; home path and account name in 4 files across 10 commits; `.claude/` in
  history; author name is a personal account name.
- Evidence: §14; `ruvia-004/verify-release-privacy.sh` output (counts).
- Resolution: publish only the sanitised release clone (trial PASS); owner decides D1; never push the original.

### P2

**P2-1 Manifesto dimmed words below contrast minimum.** Reproduction: open `/`, scroll until the manifesto's top
is at 85 % of the viewport, measure word colour. Expected ≥ 3:1. Actual 1.41:1 / 1.49:1. Evidence:
`evidence/screenshots/manifesto-before-after.png`, Lighthouse a11y 97. Resolution: patch 0002 (owner approval).

**P2-2 Intermittent e2e failures cannot be diagnosed after the fact.** Reproduction: three one-off failures in
~10 full runs (§7). Expected: a failure leaves its trace. Actual: `test-results/` is overwritten by the next run.
Evidence: `evidence/full-suite-x3-summary.txt`, `flaky-1.txt`. Resolution: per-run `--output` folder in the release
checklist; keep traces; record any recurrence.

**P2-3 Verification coverage gaps.** Native Safari, Firefox, physical phones, VoiceOver and TalkBack were not
tested. Expected by §8/§10. Resolution: owner checklists in §8 and §10 before submission.

### P3

**P3-1 Console warning on every full page load.** Reproduction: open any URL with DevTools open. Expected: clean
console. Actual: "No `HydrateFallback` element provided to render during initial hydration" — `routes.tsx` sets
`hydrateFallbackElement: null`, which React Router treats as missing. Evidence: `evidence/indep-final.txt`.
Resolution: patch 0001 (`HydrateFallback: () => null`); with it, 0 console messages; e2e 88/88.

**P3-2 Minus sign inconsistency in Insights.** Reproduction: §6 7-day case. Expected "−25.0%" (U+2212, as elsewhere).
Actual "-25.0%". Resolution: one-character change in `viewModels.ts` — a protected file, so recommended only.

**P3-3 Backup validation accepts odd but well-typed data.** Duplicate record ids, empty goal names, unbounded goal
target, non-numeric `created` (sort comparator returns NaN, order undefined) and future-dated records are accepted
from a hand-edited backup file. Normal app use cannot create them. Resolution: tighten `validateBackup` in a later
phase, with tests.

**P3-4 Category percentages are rounded independently** and may not total 100 (e.g. three equal categories:
33 + 33 + 33). Common practice; note it in Help or use largest-remainder rounding later.

**P3-5 CSV round-trip keeps the formula-guard apostrophe.** A note starting with `=`, `+`, `-` or `@` is exported
as `'…`; importing that file keeps the apostrophe in the note. Resolution: strip one leading `'` on import when the
next character is a formula trigger.

**P3-6 No HTTP security headers.** Resolution: optional `headers` in `vercel.json` (CSP `default-src 'self'` with
`style-src 'self' 'unsafe-inline'` for React inline styles, `img-src 'self' data: blob:`, `frame-ancestors 'none'`;
`X-Content-Type-Options: nosniff`; `Referrer-Policy: no-referrer`), verified on a preview deployment first.

**P3-7 npm install-script warning** for fsevents (optional macOS dependency). Harmless; optionally allow it in the
npm script allow-list.

**P3-8 Reduced motion: pointer movement still triggers redraws of an identical frame.** Harmless (no motion);
could skip `wake()` when reduced motion is on.

**P3-9 Oversized brand files** (favicon 91 kB). Resolution: D4 derived files.

**P3-10 `vercel.json` rewrite exclusions omit `images/` and `robots.txt`.** Vercel serves existing files before
rewrites, so likely harmless; confirm after deployment (RUVIA-005 §6).

---

## Appendix: how to re-run the independent checks

Copy `docs/engineering/ruvia-004/independent-tests/` into a clone's root as `verify-ruvia004/`, then:

```bash
npm ci && npm run build
cd verify-ruvia004 && npx playwright test -c indep.config.ts
```

It serves the build on port 4273 and uses installed Google Chrome. `crash.indep.ts` is the §7 stress test (about
90 s); `manifesto.indep.ts` reads `MF_TAG=before|after`.

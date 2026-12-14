# RUVIA-003 — RELEASE HARDENING

**Status: PARTIAL** — every automated check passes, and the defects found were fixed with regression tests. It
is not PASS because the brief's release conditions are not all met yet: physical phones, the Safari app, Firefox
and screen readers have not been tested (owner actions, §14), and git history still contains personal metadata,
so the repository is not safe to make public (§8). Nothing was deployed, pushed or published.

Date: 14 Dec 2026. Machine: one Mac (macOS 27.0.1), Node 26.13.1, npm 11.20.0, Google Chrome (system),
Playwright 1.66.0 with WebKit 27.2. Commits: §12. Evidence: `docs/engineering/ruvia-003/evidence/`.

Result labels used below: **Passed** (a check ran and succeeded), **Failed**, **Skipped** (not counted as passed),
**Not available** (could not run on this machine), **Requires owner manual testing**.

---

## 1. Implementation summary

No product features were added; F1–F6 and the visual design are unchanged. Changes by area:

| Area | Change | Files |
|---|---|---|
| Licence | Lightfall notice records the exact upstream commit and the maintainer clarification (discussion #1111), obligations and remaining uncertainty | `THIRD_PARTY_NOTICES.md`, `README.md` |
| Cross-browser | WebKit run, emulated iPhone 15 / Pixel 7 run; Firefox opt-in (does not start here) | `playwright.cross.config.ts`, `tests/browser/compat.spec.ts` |
| Browser fixes | Safari/WebKit does not focus a tapped button, so dialogs could not return focus to their opener: remember the last pressed control | `src/components/ui/Overlay.tsx` |
| | Phone bottom bar: accessible names contain the visible words ("Goals, Savings Studio") — WCAG 2.5.3, also needed by voice control | `src/components/navigation/NavItem.tsx` |
| | Dialogs size to the visible viewport (`dvh`, with `vh` fallback); the on-screen keyboard resizes the layout (`interactive-widget=resizes-content`) | `src/styles/migration.css`, `index.html` |
| Accessibility | Names follow visible text: logo link, category legend, record rows; heading order (Insights findings, empty states h3→h2, approved styles carried over); drawer is a `div role=dialog`; `aria-describedby` only when an error exists; active-filter chips are a labelled group | `WorkspaceLayout.tsx`, `viewModels.ts` (legend name only), `parts.tsx`, `InsightsScreen.tsx`, `TransactionsScreen.tsx`, `Overlay.tsx`, `WorkspaceDialogs.tsx`, `migration.css` |
| | Skip links: added to the workspace; the landing page's existed but stayed invisible when focused. `<main>` is focusable only while focus moves there | `src/components/navigation/SkipLink.tsx`, `migration.css` |
| | Undo toast: after a delete, focus (lost with the removed row) moves to Undo; the message stays while focus is inside it | `src/components/ui/Feedback.tsx` |
| Performance | Landing and workspace are lazy route chunks; build-time preload of the opened route's chunks | `src/app/routes.tsx`, `vite.config.ts`, `src/main.tsx` |
| | Showcase served as WebP (`<picture>`, two sizes, `loading=lazy`); PNG originals kept as fallback | `ProductShowcase.tsx`, `showcaseAssets.ts`, `scripts/optimise-images.mjs`, `public/images/*.webp` |
| | Full logo loads lazily (file unchanged) | `src/components/brand/Brand.tsx` |
| | Production source maps off | `vite.config.ts` |
| | Fonts: U+20B9 removed from the latin-ext `unicode-range` (the fonts have no ₹ glyph; the files were fetched for nothing) | `scripts/copy-fonts.mjs`, `src/styles/fonts.css` |
| | `robots.txt` | `public/robots.txt` |
| Tests | axe audit, keyboard journeys, viewport sweep, compatibility, fonts, Lightfall lifecycle, CSV formula guard, toast focus | `tests/browser/*.spec.ts`, `tests/unit/storage.test.ts`, `tests/unit/ui-primitives.test.tsx` |

Protected financial files: only `viewModels.ts` changed, one line: the category legend's accessible name now
begins with its visible text ("Food and snacks ₹820 40% of spending. Show transactions." instead of
"Food and snacks: ₹820, 40% …"). Amounts, percentages and rounding are unchanged. The V2.1 parity test now maps
the old wording to the new one and still compares every other field exactly; it also checks the new name starts
with the visible text. No storage key, schema or ledger operation changed. `localStorage.clear()` is not used.

Design freeze: every visual change was checked with pixel captures. The accessibility changes were byte-identical
on 20 captures (light/dark × 1440/390 × five screens and the drawer). The font change was byte-identical on 22 of
24 captures; the other two differ on at most 239 pixels by at most 8/255 in the anti-aliasing of native range
sliders, not in any text. The skip link is invisible until focused by keyboard.

## 2. Cross-browser results

| Engine / device | How | Result |
|---|---|---|
| Google Chrome (desktop, macOS) | `npm run test:e2e`, production build | **Passed** — all 88 tests |
| Playwright WebKit 27.2, 1440×900 | `npm run test:cross` (F1–F6, data tools, recovery, compatibility, axe, Lightfall, viewports) | **Passed** — see §10 |
| Emulated iPhone 15 (WebKit, touch, 393×659) | compatibility checks | **Passed** |
| Emulated Pixel 7 (Chrome, touch) | compatibility checks | **Passed** |
| Firefox | Playwright Firefox 162 exits at launch ("Could not find profile folder") with and without sandbox; no Firefox app installed | **Not available** — opt-in via `RUVIA_FIREFOX=1` |
| Safari app (macOS, iOS), physical iPhone / Android | — | **Requires owner manual testing** |

The compatibility checks cover: CSS features the approved styles rely on (`:has`, container queries,
`color-mix`, `svh`/`dvh`, `translate`), smooth scrolling, localStorage, the container-query layout switch, native
date input with `max`, decimal keyboard (`inputmode`), Indian digit grouping typed by keyboard, Enter to submit,
Escape to close, focus return, dialog fit on phone and desktop, real CSV and JSON downloads and a restore round
trip, theme persistence across pages, pointer and touch input, the phone bottom bar and safe-area padding.

Defects found by these runs and fixed (each now covered by a test): focus not returned after closing a dialog in
WebKit; bottom-bar names not matching their labels; and a regression I introduced in `3d427d7` and fixed in
`0017857` — a permanent `tabindex=-1` on `<main>` made WebKit focus `<main>` on taps, so focus returned to `<main>`
instead of the Add button (found by the iPhone run). Playwright WebKit is close to Safari's engine but is not
Safari; emulation is not a device.

## 3. Mobile results

Viewport sweep (`tests/browser/viewports.spec.ts`, Chrome and WebKit): every route plus the landing page, empty
and with sample data, at 320×568, 390×844, 430×932, 768×1024, 1024×768, 1280×720, 1440×900 and 844×390
(landscape): no sideways scrolling, no ₹ amount clipped or off-screen (the checker reads every ₹ text node and
proves on a planted defect that it detects clipping), the last content can scroll clear of the bottom bar, and
dialogs fit. At 320×568 the add/edit/goal journeys pass with a long note, ₹10,00,000 in and ₹9,99,999.99 out
(balance ₹0.01) and the full validation messages.

Fixed: dialogs used `88vh`, which on phones with collapsing browser bars can exceed the visible area; they now use
`dvh` (`vh` fallback). Not verified: real on-screen keyboards, notches and browser chrome on physical phones
(**requires owner manual testing**, §14).

## 4. Accessibility audit results

### 4.1 Automated (axe-core 4.14.1, tags wcag2a/aa, wcag21a/aa, wcag22aa, best-practice)

20 states per theme, light and dark, reduced motion: landing; overview empty and with sample data;
transactions empty, full and filtered; savings studio; insights; settings; add dialog with errors and filled;
detail drawer; edit dialog; delete confirmation; toast with Undo; goal dialog; capture start and import review;
help dialog; corrupt-data recovery. The test fails on any serious/critical finding and on any other finding not
individually accepted; the accepted list is empty. No rule is disabled; only the decorative WebGL canvas
(`aria-hidden`) is excluded.

| | Light | Dark |
|---|---|---|
| Before (commit `3dab539`) | 22 findings: label-content-name-mismatch [serious] (logo link, legend buttons), heading-order [moderate] ×2, aria-allowed-role [minor] (drawer) | same 22 |
| After — Chrome | **0** | **0** |
| After — WebKit | **0** | **0** |

Files: `evidence/axe-before/`, `evidence/axe-after/axe-{light,dark}.json`. After the first fixes, axe also
reported two critical `aria-valid-attr-value` (describedby pointing at a missing error), an
`aria-prohibited-attr` (label on a plain div) and remaining name mismatches on record rows; all fixed.

**Colour contrast where axe cannot decide** ("incomplete": text on button fills, gradients and the Lightfall
canvas). The test measures these from rendered pixels instead (`contrast-measured-*.json`, 105 measurements per
theme): lowest ratio 6.57:1 in light ("Delete all") and 7.76:1 in dark (same in WebKit: `evidence/axe-after-webkit/`), against a requirement of 4.5:1 (3:1 for
large text). Elements under a modal scrim are measured in their own state.

**Open finding (design decision, not changed):** Lighthouse flags the landing manifesto's scroll-driven word
reveal: words not yet revealed are at 16% opacity (contrast 1.48:1 on dark) until the reader scrolls to them; with
reduced motion every word is fully visible, and screen readers get the full text. Raising the dim level would
change the approved animation, so it is left for the owner (§14). Lighthouse accessibility score is 97 on the
landing page for this reason alone and 100 on the workspace.

A clean automated result does **not** prove WCAG 2.2 AA conformance: axe checks a subset of criteria.

### 4.2 Keyboard (`tests/browser/keyboard.spec.ts`, Chrome, 1440 and 390 wide) — Passed

Only Tab, Shift+Tab, Enter, Space, arrows and Escape after load: skip link (visible when focused) to main;
theme switch; Open RUVIA; add a transaction (category radios with arrows, focus trapped in the dialog, focus back
to the opener); navigate; edit; delete with confirmation; Undo reachable with one key; search; category
type-ahead; clear filters; new goal; simulator slider with arrows; capture review import; theme radios in
Settings; Escape on "Delete all" keeps the data and restores focus. Focus is visibly indicated at each step.

### 4.3 Live regions and timing

Toasts use `role="status"`. The Undo message hides after 6 s as in V2.1, but not while keyboard focus is inside
it (WCAG 2.2.1); unit and browser tests cover this.

### 4.4 Screen readers — **Requires owner manual testing (not performed)**

Checklist for VoiceOver (macOS Safari, iOS Safari) and TalkBack (Android Chrome), with sample data loaded:

1. Landing: the first swipe/Tab reaches "Skip to content"; headings list (VO+U) shows one h1 then section h2s;
   the hero background is not announced.
2. Workspace: landmarks — banner, navigation "Main" / "Workspace navigation", main; bottom-bar items announce
   "Goals, Savings Studio" etc.
3. Overview: balance announces "₹2,450"; the legend item announces "Food and snacks ₹820 40% of spending. Show
   transactions."; activating it filters Transactions ("Showing 4 of 13 records").
4. Add transaction: the dialog title is announced; an empty save announces the error under Amount; after saving,
   the status "Money in of ₹… added." is spoken without moving focus.
5. Transactions: a record row announces title, category, date, amount and money in/out; the drawer opens as a
   dialog; Delete asks for confirmation; after deleting, focus is on Undo and "Transaction deleted." is spoken.
6. Savings Studio: the Rupee Path image has a text description; sliders announce their values.
7. Settings: theme radios; "Delete all" confirmation; restore shows the confirmation text.
Record pass/fail per step and device. Do not mark these as passed until performed.

## 5. Performance before and after

Lighthouse 13.8.0, production build served locally, median of 3 runs. Before = commit `3d427d7`, after = final
build. Laboratory measurements on one Mac; **not real-user Core Web Vitals**. Summaries:
`evidence/lighthouse-{before,after}/summary.json` (Lighthouse default: simulated throttling) and
`evidence/lighthouse-devtools-{before,after}/` (applied DevTools throttling); runner: `evidence/lighthouse-run.mjs`.

### 5.1 Lighthouse default (simulated mobile: slow 4G, 4× CPU; desktop preset)

| Page | Perf | A11y | Best pr. | SEO | FCP ms | LCP ms | CLS | TBT ms | Main thread ms |
|---|---|---|---|---|---|---|---|---|---|
| Landing mobile before → after | 86 → **90** | 97 → 97 | 100 → 100 | 92 → **100** | 754 → 753 | 4281 → **3679** | 0 → 0 | 32 → 19 | 866 → 843 |
| Landing desktop | 100 → 100 | 97 → 97 | 100 → 100 | 92 → 100 | 204 → 202 | 204 → 202 | 0 → 0 | 0 → 0 | 198 → 209 |
| Workspace mobile | 100 → 99 | 100 → 100 | 100 → 100 | 92 → 100 | 751 → 1677 | 751 → 1677 | .0023 → .0023 | 0 → 0 | 298 → 295 |
| Workspace desktop | 100 → 100 | 100 → 100 | 100 → 100 | 92 → 100 | 202 → 203 | 202 → 203 | 0 → 0 | 0 → 0 | 78 → 75 |

The workspace mobile FCP rise is a property of the simulation, not of the page: the simulator ignored the
deferred module script before (751 ms for a page that cannot paint before its JavaScript runs) and counts the
preloaded route chunks now. The observed (unthrottled) FCP was 76 ms before and 81 ms after, and with real
throttling (§5.2) it is unchanged. SEO 92 → 100 is the added `robots.txt` (the SPA previously answered
`/robots.txt` with HTML).

### 5.2 Applied DevTools throttling (closer to a real slow phone)

| Page | Perf | FCP ms | LCP ms | TBT ms | Main thread ms |
|---|---|---|---|---|---|
| Landing mobile before → after | 91 → 92 | 2493 → 2419 | 2861 → 2820 | 17 → 31 | 684 → 663 |
| Landing desktop | 100 → 100 | 86 → 101 | 86 → 101 | 0 → 0 | 367 → 383 |
| Workspace mobile | 95 → 95 | 2408 → 2412 | 2408 → 2412 | 0 → 0 | 226 → 255 |
| Workspace desktop | 100 → 100 | 74 → 81 | 74 → 81 | 0 → 0 | 65 → 74 |

Timing changes here are within run-to-run noise. The clear gain is bytes (§5.3), which matters most on slow and
metered connections.

### 5.3 Transfer (landing page / workspace, mobile, kB)

| | JS | Images | Fonts | CSS | Total |
|---|---|---|---|---|---|
| Landing before → after | 165.3 → 146.5 | 553.4 → **144.0** | 132.9 → **97.5** | 8.2 → 8.3 | 950 → **487** |
| Workspace before → after | 165.3 → 157.8 | 79.2 → 79.2 | 79.2 → 69.9 | 8.2 → 8.3 | 422 → 406 |

Remaining large items: the nav logo `ruvia-symbol.png` (79 kB for a 40×32 display; also the whole workspace image
weight) and `favicon.png` (89 kB). Smaller derived copies would save about 150 kB but alter the supplied logo
files, so this is an owner decision (§14). Lighthouse's "unused JavaScript" remains (React, Router and GSAP are
shared by both pages).

### 5.4 Fonts and the ₹ sign

Verified in Chrome (`tests/browser/fonts.spec.ts`, DevTools font report): digits and text use the bundled Hanken
Grotesk and JetBrains Mono; **neither family has a ₹ glyph in any subset**, so ₹ is drawn by the system font
(SF on macOS) — as it always was in V2.1. Subsets: latin + latin-ext only, self-hosted, `font-display: swap`,
two weights preloaded. Typography was not changed.

## 6. Bundle size before and after (`npm run build`)

| | Before (`9428e53`) | After |
|---|---|---|
| JavaScript | one file, 531.30 kB (170.19 kB gzip), >500 kB warning | entry 413.82 kB (137.20 kB gzip: React, router, GSAP, theme, ledger); landing chunk 40.03 kB (13.66 kB gzip, incl. Lightfall); workspace: layout 19.63 kB (6.24), shared 18.73 kB (7.48), screens 44.34 kB (10.69); no warning |
| JS loaded by the landing page (gzip) | 170.19 kB | 150.86 kB (−11%) |
| JS loaded by the workspace (gzip) | 170.19 kB | 161.61 kB (−5%) |
| Source maps | 2,420.98 kB `.map` published with the site | none in production (dev unaffected) |
| CSS | 45.40 kB (7.96 kB gzip) | 46.17 kB (8.09 kB gzip; skip-link and heading rules added) |
| Showcase image (per theme) | PNG 336 kB, 2852×1840 | WebP 66 kB (1426 w) or 152–166 kB (2852 w), loaded lazily; PNG fallback kept |

Chunking: the workspace does not download or start Lightfall (tested); there are no sub-kilobyte chunks (two tiny
shared components are kept in the entry on purpose). GSAP was not removed.

## 7. Lightfall licence resolution

Lightfall (React Bits, © 2026 David Haz) is **MIT + Commons Clause**, not plain MIT. RUVIA's copy is adapted from
upstream commit `c58b18c` (6 Dec 2026). In discussion #1111 (23 Oct 2026, a question from another project about a
public website repository), the maintainer answered — marked as the accepted answer — that this is permitted under
their licence as long as the components are part of the website and not redistributed as a standalone library.
RUVIA relies on that by analogy: Lightfall stays a component of this website. Obligations recorded in
`THIRD_PARTY_NOTICES.md`: never publish it as a package or standalone library; keep its `LICENSE.md` and header;
any project licence must exclude `src/components/backgrounds/lightfall/` and the reference copies. Remaining
uncertainty: the clarification is a forum answer, and "redistribute" is not defined. This is an engineering
reading, not legal advice. Lightfall was not replaced or modified in RUVIA-003.

## 8. Repository privacy status

**Not safe to make public yet.** Scan results (values redacted here):

| Item | Finding |
|---|---|
| Current tree | No personal email, home-folder path or account name in any tracked file; no `.env`, keys or tokens; evidence files have paths redacted |
| Commit metadata | All 17 commits: author and committer = the developer's personal Gmail address |
| History content | 10 of 17 commits contain the developer's home-folder path in old evidence logs (`ruvia-001-baseline.md`, `ruvia-001/evidence/baseline-run1-env-failure.txt`, `ruvia-002/evidence/baseline-phase1.txt`, `regression-final.txt`) |
| Tooling | `.claude/launch.json` in commit `703fb45` (dev-server ports only); now ignored |
| Branches, tags, stashes, remotes | `main` only; none; none; no remote |
| Images | No text metadata in any tracked PNG; `favicon.png` has a 68-byte EXIF block (orientation/resolution only) |
| `RUVIA - Workspace (V2, working app).html` (790 kB) | Claude Design export; bundles the design-preview runtime (`__bundler`); loads Google Fonts and jsDelivr; no personal data |
| `ruvia-v2.1-source.zip` (358 kB) | Duplicate of `reference/approved-v2.1/`; includes Lightfall; no personal data |
| Lighthouse JSON with local paths | Generated in RUVIA-003, never committed (only path-free summaries are) |

**Recommendation — public repository:** `src/`, `public/`, `tests/`, `scripts/`, `docs/` (evidence redacted),
`reference/approved-v2.1/` (with its Lightfall licence), configs, `README.md`, `THIRD_PARTY_NOTICES.md`.
**Private archive (owner keeps, not published):** the root HTML export (design-runtime code, not needed to build),
`ruvia-v2.1-source.zip` (duplicate), the three root logo files if they duplicate `public/brand/` (owner to
confirm), and the full pre-sanitisation history. Nothing was deleted.

**Sanitisation plan** (not carried out: needs the owner's written approval and their real GitHub noreply
address; history was not rewritten and global git config was not touched):
1. Owner creates a private backup: `git bundle create ../ruvia-private-backup.bundle --all`, stored offline.
2. Owner provides their GitHub noreply address (Settings → Emails); set it repository-locally only:
   `git config user.email "<noreply>"`.
3. On a **fresh clone**, with `git filter-repo` installed: `--mailmap` mapping the personal address to the
   noreply address, and `--replace-text` replacing the home-folder path with `<home>`; optionally
   `--invert-paths --path ".claude/" --path "RUVIA - Workspace (V2, working app).html" --path ruvia-v2.1-source.zip`.
4. Re-scan the rewritten history (the commands used here: `git log --format='%ae %ce' | sort -u`, `git grep` over
   `git rev-list --all` for the path and the address) and run the full regression.
5. Owner reviews and approves; only then create the public repository from the rewritten clone.

### 8.1 Security review

| Check | Result |
|---|---|
| External data transfer, analytics, trackers | None: no `fetch`/XHR/beacon/WebSocket in `src`; Chrome test confirms no request leaves the origin |
| Embedded secrets | None found (source scan; no API keys exist) |
| Unsafe HTML | No `dangerouslySetInnerHTML`, `innerHTML`, `eval` or `new Function` in `src`; notes render as text (browser test plants markup in a note) |
| CSV import | 1 MB limit, type/format/amount/date validation with per-row errors (existing tests) |
| CSV export | Cells starting with = + − @ tab or CR are prefixed with `'`; quotes and line breaks quoted — new unit test plus browser test |
| Backup restore | Schema validation, confirmation before replacing data (existing tests) |
| Storage failure / corruption | Unreadable data is kept, offered as a download, and never overwritten without confirmation; `localStorage.clear()` never used (existing tests, axe state "storage recovery") |
| Unsupported files | Rejected with a message (browser test chooses a PNG image instead of a CSV) |
| `npm audit` | 0 vulnerabilities (all dependencies and production-only); no dependency upgrades were made |

## 9. Financial regression results

| Check | Result |
|---|---|
| IAIB F1–F6 (desktop and phone), Chrome | **Passed** |
| IAIB F1–F6 (desktop), WebKit | **Passed** |
| Original V2.1 tests (`npm run test:reference`) | **Passed** — 9 engine + 15 journey |
| Unit: engine, parity with V2.1, financial scenarios, ledger store, storage | **Passed** |
| Sample data | ₹2,450 balance, ₹4,500 in, ₹2,050 out; Food 40% / Entertainment 30% / Travel 20% / Other 10%; goal 49%, ₹2,550 left, 25 days, ₹102/day — asserted by tests |
| Storage keys and schemas, integer paise | Unchanged |

## 10. Unit and browser test counts (final run, `evidence/regression-final.txt`)

| Suite | Passed | Failed | Skipped |
|---|---|---|---|
| Vitest (`npm test`, 8 files) | 89 | 0 | 0 |
| V2.1 reference | 9 + 15 | 0 | 0 |
| Playwright Chrome (`npm run test:e2e`) | 88 | 0 | 0 |
| Playwright cross (`npm run test:cross`: WebKit 61, iPhone 6, Android 6) | 73 | 0 | 0 |

Baseline at the start of RUVIA-003: Vitest 87, Playwright Chrome 59. Flakiness observed (reported, not hidden):
- Chrome: in 2 of 6 full runs one test failed once (F3 edit/delete; landing "no CDN request" with "Target page,
  context or browser has been closed"); both passed on re-run and in isolation; cause not found. The last 3 full
  runs, including this one, were clean.
- WebKit, first final regression: two timing races in the tests, both fixed and re-run clean: (1) reading CSS before
  the lazily loaded landing route had rendered; (2) typing into the goal dialog during its 30 ms initial-focus
  delay (1 in 8 repeats) — the text went to the focused Close button. A person cannot type within 30 ms of a
  dialog opening; tests now wait for focus to settle. Similar render waits were added where lazy routes made
  `goto` return before the screen rendered (keyboard, viewport, a11y specs).

## 11. Production build status

`npm run build` (tsc + Vite): **Passed** (exit 0). No chunk-size warning, no source maps, static output in `dist/` (any
static host with an SPA rewrite; `vercel.json` unchanged). Not deployed.

## 12. Git commit hashes (local `main`, not pushed)

| Commit | Content |
|---|---|
| `42b69e7` | Lightfall clarification; baseline evidence |
| `e7eede3` | Cross-browser runs and two fixes |
| `3dab539` | Viewport sweep; dialog height follows the visible viewport |
| `934083a` | Accessibility audit and fixes |
| `3d427d7` | Keyboard journeys, skip links, Undo reachable by keyboard |
| `0017857` | Code splitting, WebP, lazy logo, no source maps, font subset fix, Lightfall lifecycle tests |
| final commit (hash in the delivery message; `git log -1`) | Reports, documentation, final regression and axe evidence, test timing waits |

## 13. Remaining limitations

- Real devices, the Safari app, Firefox and screen readers untested (§2, §4.4).
- Manifesto dim words below contrast minimum while animating (§4.1, owner decision).
- ₹ uses the system font (fonts lack the glyph); acceptable visually on tested systems, unverified on Android.
- Logo and favicon files are large for their display size (§5.3, owner decision).
- Lighthouse figures are laboratory values from one machine.
- Occasional unexplained single-test failures in full Chrome runs (§10).
- Git history contains personal metadata (§8).
- Hidden-tab pausing of Lightfall is tested by simulating `document.hidden`; headless browsers cannot background a
  tab.

## 14. Owner actions

1. **Manual testing** on a Mac (Safari and Chrome) and a phone (iPhone Safari and/or Android Chrome):
   - Open `/`. Theme toggles light/dark; reload keeps it. Hero background animates (or is still with Reduce
     Motion on). Scroll: manifesto words light up; product image is sharp.
   - Open RUVIA → Settings → Load sample data. Expect on Overview: **balance ₹2,450**, money received **₹4,500**,
     money spent **₹2,050**; categories Food and snacks 40%, Entertainment 30%, Travel 20%, Other expenses 10%;
     goal "Wireless headphones" **49%**. Savings Studio: target ₹5,000, saved ₹2,450, left **₹2,550**,
     **25 days**, **₹102 / day** (dates are relative to the day you load the sample, so check on that day).
   - Add ₹100 Food and snacks "Samosa" → balance ₹2,350, spent ₹2,150. Edit it to ₹150 → ₹2,300 / ₹2,200.
     Delete it → Undo → it comes back. Reload: all still there.
   - Phone: rotate to landscape; open Add transaction and type an amount (keyboard must not hide the field or the
     Save button); bottom bar not under the home indicator.
   - Settings: Download backup, Delete all, Restore from the backup (confirmation shown) → data back. Export CSV
     opens in a spreadsheet with notes as text.
2. **Screen readers:** run §4.4 with VoiceOver and/or TalkBack.
3. **Decide:** manifesto dim level (§4.1); smaller derived logo/favicon files (§5.3); what goes to the private
   archive (§8).
4. **Privacy:** provide your GitHub noreply address and written approval for the history rewrite (§8), or keep
   the repository private.
5. **Firefox:** run `RUVIA_FIREFOX=1 npm run test:cross` on a machine where Playwright Firefox starts, or test
   Firefox manually.

## 15. Independent release-verification handoff

`docs/engineering/ruvia-004-handoff.md`: clean-clone steps, every command with its expected result, manual
checks, the privacy blocker, questions to answer and the protected files.

# RUVIA-004 — Independent release-verification handoff

For the person (or agent) who independently checks RUVIA after RUVIA-003, before any public release or
deployment. Read `docs/engineering/ruvia-003-report.md` first. Your job is to **confirm or refute** its claims
from a clean checkout, not to add features. The V2.1 design freeze, the IAIB feature freeze and the protected
financial files (listed in §6) still apply.

Nothing has been deployed or pushed. The repository is **not yet safe to make public** (§4).

## 1. Start from a clean copy

    git clone <the private repository or a local bundle> ruvia-verify && cd ruvia-verify
    git log --oneline | head -12          # RUVIA-003 commits listed in the report, §12
    npm ci                                # exact lockfile; Node 22.12+ (developed on 26.13.1)
    npx playwright install webkit         # Chrome must already be installed; WebKit is a Playwright download
    node scripts/copy-fonts.mjs           # optional: should leave src/styles/fonts.css unchanged (git diff empty)

## 2. Re-run every automated check

| Command | Expect (RUVIA-003 result on the development Mac) |
|---|---|
| `npm run typecheck` | exit 0 |
| `npm run lint` | exit 0, no warnings |
| `npm test` | 8 files, 89 tests passed |
| `npm run test:reference` | 9 engine tests + 15 journey checks passed (the untouched V2.1 tests) |
| `npm run build` | exit 0, no chunk-size warning, **no `.map` files** in `dist/assets` |
| `node scripts/extract-css.mjs --check` | ok: generated CSS still equals the approved V2.1 CSS |
| `npm run test:e2e` | 88 passed, 0 skipped (Chrome: F1–F6, data tools, recovery, a11y, keyboard, fonts, viewports, Lightfall, Strict Mode) |
| `npm run test:cross` | 73 passed (WebKit desktop 61; iPhone 15 and Pixel 7 emulation, 6 compatibility checks each) |
| `npm audit` | 0 vulnerabilities |

Also check for skipped tests: a Lightfall test skips itself if the browser has no WebGL2. A skip is **not** a pass;
record it as "not verified on this machine".

Known instability: during RUVIA-003, 2 of 6 full Chrome runs had one unrelated test fail once (F3 edit/delete;
the landing "no CDN request" test with "Target page, context or browser has been closed"), each passing on
re-run and in isolation, and the next full runs were clean. No cause was found. Please record whether you see it,
with the test name and error.

## 3. Things to verify by hand (not covered by automation)

1. **Real devices and browsers.** Playwright WebKit is not the Safari app; emulation is not a phone. Use the
   owner checklist in the report (§14) on: Safari (macOS), Safari (iPhone), Chrome (Android), Firefox (desktop;
   Playwright's Firefox would not start on the development Mac).
2. **Screen readers.** Not tested in RUVIA-003. Use the checklist in report §4.4 with VoiceOver (macOS and iOS)
   and TalkBack (Android). Automated axe results do not prove WCAG conformance.
3. **Lighthouse.** Re-run with `docs/engineering/ruvia-003/evidence/lighthouse-run.mjs` (instructions at the top of
   the file) and compare with `lighthouse-*/summary.json`. Expect scores in the same range, not identical numbers.
4. **Visual design.** Compare `/` and `/app/*` in light and dark with the approved V2.1 screenshots in
   `docs/engineering/ruvia-002/screenshots/`. RUVIA-003 changed no intended visuals. Check: the skip link (press
   Tab once on `/` and `/app`), the showcase image sharpness on a high-density screen, and the ₹ sign (drawn by the
   system font: it always was, see report §5.4).

## 4. Before the repository may become public (blocking)

The working tree contains no personal data, but **git history does**:

- every commit's author and committer email is a personal address;
- 10 of 17 commits contain the developer's home-folder path inside old evidence logs (RUVIA-001/002 baseline and
  regression files), since redacted in the current tree;
- commit `703fb45` contains `.claude/launch.json` (development-server settings only; no secrets);
- the repository root holds the original design export `RUVIA - Workspace (V2, working app).html` (bundles the
  design-preview runtime) and `ruvia-v2.1-source.zip` (duplicates `reference/approved-v2.1/`, includes Lightfall).

Verify the sanitisation plan in report §8 is complete, then — **only with the owner's written approval and their
real GitHub noreply address** — it is carried out on a fresh clone, re-scanned, and the old history kept only in a
private backup. Do not rewrite history in the working repository, do not guess the noreply address, and do not
change global git config.

## 5. Questions to answer in your report

- Did every command in §2 pass from a clean clone? Any skipped, flaky or failing tests (names, errors)?
- Do the bundle sizes in report §6 match your build (`npm run build` output)?
- Do any requests leave the origin (`landing.spec.ts` checks this in Chrome)? Any console errors?
- Is the Lightfall notice in `THIRD_PARTY_NOTICES.md` accurate against the upstream licence and discussion #1111?
  (Engineering reading only; not legal advice.)
- Which owner actions in report §14 are still open?

## 6. Protected files (do not change while verifying)

`src/lib/ledger/ledgerStore.ts`, `src/lib/ledger/operations.ts`, `src/app/LedgerProvider.tsx`,
`src/hooks/useLedger.ts`, `src/features/workspace/viewModels.ts`, `src/features/workspace/WorkspaceUIProvider.tsx`,
the storage keys `ruvia.v1` / `ruvia.theme` and their schemas, `reference/approved-v2.1/`, the generated
`src/styles/landing.css` and `workspace.css`.

RUVIA-003 touched one protected file, minimally: `viewModels.ts` (the category legend's accessible name now starts
with its visible text, WCAG 2.5.3); the parity test documents the difference (report §1).

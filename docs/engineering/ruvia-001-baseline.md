# RUVIA-001 — Baseline test record

Date: 13 Dec 2026 · Machine: macOS (Apple M2), Node.js v26.13.1, npm 11.20.0

## What was run

The untouched V2.1 test files, from the extracted archive at `reference/approved-v2.1/ruvia-v2-source/`:

    node tests/finance-engine.test.js
    node tests/journey.test.js

## Result

| Suite | Expected | Result |
|---|---|---|
| `finance-engine.test.js` | 9 tests | **9 passed** (exit 0) |
| `journey.test.js` | 15 checks | **15 passed** (exit 0) |

Raw output: [`ruvia-001/evidence/baseline-run2.txt`](ruvia-001/evidence/baseline-run2.txt).

## First run failed: environment, not application

The first attempt failed before any assertion ran (raw output: [`ruvia-001/evidence/baseline-run1-env-failure.txt`](ruvia-001/evidence/baseline-run1-env-failure.txt)):

    ReferenceError: require is not defined in ES module scope
    This file is being treated as an ES module because it has a '.js' file extension and
    '<home>/package.json' contains "type": "module".

Cause: an unrelated `package.json` in the home folder declares `"type": "module"`. Node.js looks upwards for the
nearest `package.json`, so it treated the prototype's CommonJS test files as ES modules.

Fix, without touching the reference files or the home folder: `reference/approved-v2.1/package.json` with
`"type": "commonjs"`, placed beside (not inside) the extracted archive. No assertion was changed or removed.

## What these checks are, and are not

- The engine tests call the pure functions in `src/finance-engine.js` directly. They are real unit tests.
- The journey "test" loads the logic class from the built `canvas/Workspace.dc.html` into Node with a **stubbed
  `DCLogic` runtime and an in-memory `localStorage`**, calls its event handlers and reads `renderVals()`. It checks
  the prototype's page logic, not rendering, CSS, real browser storage or user interaction. It is **not** a
  real-browser end-to-end test.
- The journey script takes about 9 s because the prototype's toast timers (6 s / 9 s `setTimeout`) keep the Node
  process alive after the last check. That is expected.

## Other baseline checks

- `canvas/Main.dc.html` and `canvas/Workspace.dc.html` are byte-identical to a fresh `python3 build.py` run on a
  copy of `src/` (the canvas files are reproducible from the sources).
- These suites keep running in the migrated project: `npm run test:reference`, and inside `npm test`
  (`tests/unit/reference-suites.test.ts`).

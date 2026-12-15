# RUVIA-004 evidence

- `baseline-summary.txt`: clean-clone baseline (commit aa0bf83), every command with exit code and duration.
- `logs/N.txt`: full output of baseline command N, with machine paths replaced by `<clone>`, `<home>`, `<tmp>`:
  1. `npm ci`
  2. `npm run typecheck`
  3. `npm run lint`
  4. `npm test`
  5. `npm run test:reference`
  6. `npm run build`
  7. `node scripts/extract-css.mjs --check`
  8. `npm run test:e2e`
  9. `npm run test:cross`
  10. `npm audit`
  11. `npm audit --omit=dev`
- `full-suite-x3-summary.txt`: three further full Chrome e2e runs (§7).
- `flaky-1.txt`: targeted repeats of the two RUVIA-003 intermittent tests (§7).
- `e2e-with-patches.txt`: full Chrome e2e with both proposed patches applied (88 passed).
- `indep-final.txt`: the independent specs against the unpatched build (18 passed; the 1 failure is the HydrateFallback console warning, P3-1).
- `lighthouse/summary.json`: Lighthouse 13.8.0 medians of 3 runs.
- `screenshots/`: scenario (desktop and phone), Lightfall (light, dark, WebGL disabled), manifesto before/after.

# RUVIA V2.1 source (IAIB Screening Edition)

Student-first pocket money and savings tracker for the MoneyWise problem statement, Ignite AI Buildathon 2026.

## Layout
- `src/finance-engine.js`: all money maths (integer paise), validation, filters, weekly comparison, CSV parsing, backup validation. No DOM.
- `src/workspace-logic.js`, `src/workspace.template.html`: the workspace (Overview, Transactions, Savings Studio, Insights, Capture, Settings).
- `src/landing-logic.js`, `src/landing.template.html`: the landing page, including the Rupee Path canvas.
- `src/lightfall.js`: React Bits Lightfall (c58b18c) with shaders and render loop unchanged; React wrapper replaced by LF.mount(container, canvas, opts). Licence: `src/LIGHTFALL-LICENSE.md` (MIT + Commons Clause: use inside this website, don't redistribute the component on its own).
- `canvas/`: the built design-runtime files currently published on the RUVIA canvas.
- `assets/`: cropped RUVIA symbol and full logo (supplied by the participant).

## Test
    node tests/finance-engine.test.js   # 9 unit tests
    node tests/journey.test.js          # 15-step user journey through the real page logic

## Rebuild after editing src/
    python3 build.py

## Notes
- The `.dc.html` files need the Claude design runtime. See the Handoff board on the canvas for the React + TypeScript + Vite migration map.
- `/_blob/...` URLs point to assets uploaded to the canvas (GSAP 3.15.1, logos). Replace with local files when migrating.
- Not built: receipt OCR, deployment, GitHub repository.

## Attribution
GSAP 3.15.1 (GreenSock standard licence) · Hanken Grotesk and JetBrains Mono (SIL OFL 1.1) · Lightfall: React Bits (reactbits.dev), © 2026 David Haz · patterns adapted from Client Feedback Reconciler · code generated with Claude (Anthropic) under the participant's direction.

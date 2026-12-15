# AI usage record

IAIB asks participants to disclose AI assistance. The tools and uses below were **confirmed by the project owner**
in the RUVIA-002 brief (14 Dec 2026). No tool use is invented here and none is left out.

| Tool | What it was used for | Evidence in the repository |
|---|---|---|
| **ChatGPT** (OpenAI) | Product research, requirements, architecture planning and the engineering prompts (briefs) for each phase | Owner-confirmed. The briefs themselves are not stored in the repository |
| **ChatGPT Image Generation** (OpenAI) | Generating the RUVIA logo (symbol and full logo) | Owner-confirmed. Files: `public/brand/ruvia-symbol.png`, `public/brand/ruvia-full-logo.png`, `public/favicon.png` (cropped for V2.1, otherwise unmodified), and their resized copies used by the app since RUVIA-005 (resampled only, not regenerated) |
| **Claude Design** (Anthropic) | Visual direction, prototypes and the initial V2.1 source (landing page, workspace, finance engine, Lightfall port, reference tests) | `reference/approved-v2.1/`, whose README and Settings "About" text say the code was generated with Claude under the participant's direction |
| **Claude Code** (Anthropic, model Claude Opus 5.5) | The standalone implementation: the RUVIA-001 migration to React + TypeScript + Vite, the RUVIA-002 financial workspace (ledger store, view models, screens, dialogs, CSV capture, Settings tools), and RUVIA-003 release hardening (cross-browser and viewport tests, accessibility audit and fixes, keyboard tests, code splitting and image/font optimisation, Lightfall lifecycle tests, Lighthouse measurements, privacy and security review), the RUVIA-005 release (approved corrections, stricter backup restore, README, sanitised public history, deployment), and the RUVIA-004 verification pass (clean-clone reproduction, separately written scenario and edge-case tests, two proposed corrective patches not applied to the app, repository privacy sanitisation scripts). RUVIA-004 was carried out by the same AI tool that wrote the code, so it is a re-verification, not a human-independent review; engineering fixes, unit and browser tests, screenshots and these documents | Git commits carry `Co-Authored-By: Claude Opus 5.5`; `docs/engineering/ruvia-001-report.md`, `ruvia-002-report.md`, `ruvia-003-report.md`, `ruvia-004-independent-verification.md`, `ruvia-005-release-report.md` |

## Responsibility

The owner directs the work, sets the requirements, reviews changes and must be able to explain the implementation
independently. `docs/engineering/ruvia-002-report.md` §15 explains in plain language how the ledger, amounts,
storage, balances and alerts work, for this purpose.

## What AI does not do in the product

- The RUVIA website calls no AI service. There are no API keys, and no user data leaves the browser.
- Insights and smart alerts are fixed calculations over the saved records, shown with their working. No AI model
  produces them, and the product gives no financial advice.

## Evidence integrity

- Screenshots in `docs/engineering/` and the landing showcase images in `public/images/` are Playwright captures
  of the running production build with fictional sample data. None was generated or edited by an image tool.
- Automated audit tools used in RUVIA-003 are not AI: axe-core (accessibility rules) and Lighthouse (laboratory
  performance measurement). Their results are stored as produced, in `docs/engineering/ruvia-003/evidence/`.
- Test results in `docs/engineering/*/evidence/` are the command output. The only edit is a privacy redaction
  of absolute machine paths, noted at the top of each affected file.

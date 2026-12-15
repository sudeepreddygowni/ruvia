# Third-party notices

RUVIA is an educational project for the Ignite AI Buildathon 2026 (MoneyWise track). This file lists the
third-party software, fonts and adapted code that RUVIA includes or is built with. Versions are those pinned in
`package-lock.json`; see "Development tools" for packages added in RUVIA-003.

## Licensing status at a glance

| Part | Status |
|---|---|
| RUVIA's own application code, documents, screenshots and logo | © 2026 the RUVIA project owner, **all rights reserved**. The repository is public so judges and readers can review it; no open-source licence (MIT, Apache, GPL or other) is granted for RUVIA's own work. |
| Lightfall (`src/components/backgrounds/lightfall/`, `reference/approved-v2.1/ruvia-v2-source/src/lightfall.js`) | Third-party: **MIT + Commons Clause**, © 2026 David Haz (React Bits). Its licence file stays beside the code. It is part of this website only and must not be redistributed as a standalone library or sold. |
| Everything else listed below | Under each component's own licence. |

## Shipped in the website

| Component | Version | Licence | Use |
|---|---|---|---|
| React, React DOM | 19.3.1 | MIT, © Meta Platforms, Inc. and affiliates | UI |
| scheduler | 0.28.0 | MIT, © Meta Platforms, Inc. and affiliates | React dependency |
| React Router (+ `@remix-run/route-pattern`, `cookie-es`) | 8.5.4 | MIT, © Remix Software Inc. / Shopify | Client-side routes |
| GSAP | 3.15.1 | GreenSock "Standard 'no charge'" licence, https://gsap.com/standard-license | Hero entrance, dialog and toast transitions |
| Lightfall (React Bits) | `c58b18c`, 6 Dec 2026 | **MIT + Commons Clause License Condition v1.0**, © 2026 David Haz | Hero background (see below) |
| Hanken Grotesk | via @fontsource/hanken-grotesk 5.3.1 | SIL Open Font License 1.1, © 2021 The Hanken Grotesk Project Authors | Interface typeface |
| JetBrains Mono | via @fontsource/jetbrains-mono 5.3.1 | SIL Open Font License 1.1, © 2020 The JetBrains Mono Project Authors | Labels and numbers |

### Lightfall

| Item | Detail |
|---|---|
| Component | **Lightfall** (React Bits background), upstream default export `Lightfall` |
| Upstream file | `src/content/Backgrounds/Lightfall/Lightfall.jsx` in github.com/DavidHDev/react-bits |
| Upstream commit | `c58b18c` (6 Dec 2026). Licence at that commit: github.com/DavidHDev/react-bits/blob/c58b18c/LICENSE.md |
| Copyright | © 2026 David Haz |
| Licence | **MIT + Commons Clause License Condition v1.0**, not plain MIT. Full text kept with the code: `src/components/backgrounds/lightfall/LICENSE.md` |
| RUVIA files | `src/components/backgrounds/lightfall/lightfall-engine.js` (adapted engine), `Lightfall.tsx` (React lifecycle wrapper), `LICENSE.md` |
| Adaptation | Shaders, render pipeline, bloom, intro warp, pointer handling and lifecycle are carried over unchanged. The upstream React wrapper was replaced in V2.1 by `LF.mount(container, canvas, options, onRestored)` → `{ update, destroy }`. RUVIA-001 added `export { LF }`. Settings (colours, speed, density) are RUVIA's own, per theme. |
| Credit | The landing page footer credits Lightfall, React Bits and David Haz |

**What the licence allows and forbids.** At `c58b18c` the grant covers using, copying, modifying, merging,
publishing and distributing the software "as part of an application, website, or product". The Commons Clause adds
a condition: you must "not sell, sublicense, or redistribute the components themselves", "whether alone, in a
bundle, or as a ported version". Copyright and licence notices must be kept.

**Maintainer clarification (RUVIA-003, read 14 Dec 2026).** The question is discussion #1111 in the React Bits
repository: "License question: adapted components in a public open-source repo (docs website only)", opened
23 Oct 2026. The same day, maintainer David Haz (DavidHDev) answered, and the answer is marked as the accepted
answer: "Yes, this is permitted under our license, as long as the components are part of your website and not
redistributed as a standalone library." The question concerned another project's documentation website. RUVIA
relies on it by analogy: Lightfall is part of the RUVIA website and is not offered on its own.

**RUVIA's obligations.**
- Keep Lightfall inside the RUVIA application. Never publish it as a separate package, library, template or
  component collection, and never sell it.
- Keep `LICENSE.md` and the source header with every copy.
- Do not put the whole repository under a blanket permissive licence that would appear to cover Lightfall. If the
  owner adds a project licence (for example MIT for RUVIA's own code), it must exclude
  `src/components/backgrounds/lightfall/` and the reference copies, and point to this notice.

**Copies in the repository.** Besides the shipped copy, the port also appears in:
- `reference/approved-v2.1/ruvia-v2-source/src/lightfall.js`, with `LIGHTFALL-LICENSE.md` beside it
- `ruvia-v2.1-source.zip` (development repository only), which contains the same reference source and its licence

Both are part of RUVIA's own design source, not a component package. The ZIP duplicates `reference/`. With the
owner's authorisation (RUVIA-004), the ZIP and the design export `RUVIA - Workspace (V2, working app).html` are kept
in the owner's private archive and are not part of the public release repository, so there the only copies are the
shipped one and the `reference/` one, each with its licence.

**Remaining uncertainty.** The clarification is a maintainer's forum answer about a similar case, not a licence
amendment, and the licence does not define "redistribute". A later reply in the same discussion, from a community
member rather than the maintainer, also advises caution and legal review. This is engineering research, not legal
advice. If the
owner needs certainty for a commercial or high-stakes release, ask the maintainer about RUVIA specifically or get
legal advice.

### Fonts

The `.woff2` files in `public/fonts/` are the latin and latin-ext subsets copied unchanged from the Fontsource
packages (which republish the Google Fonts files) by `scripts/copy-fonts.mjs`. Licence texts:
`public/fonts/OFL-HankenGrotesk.txt`, `public/fonts/OFL-JetBrainsMono.txt`. The fonts are not sold on their own.

### GSAP

GSAP is used under GreenSock's standard no-charge licence (free use, including commercial, subject to its terms;
see the URL above). It is installed from npm; nothing is loaded from a CDN.

## Workspace captures

`public/images/workspace-light.png` and `public/images/workspace-dark.png` (landing "Your money, at a glance"
showcase) are genuine browser captures of the RUVIA workspace made in RUVIA-002 by
`tests/browser/ruvia-002.capture.ts`, showing only the built-in fictional sample data. They contain the RUVIA logo
(see below) and the two OFL fonts as rendered by the browser. No generated or stock imagery is used.

## Brand assets

`public/brand/ruvia-symbol.png`, `public/brand/ruvia-full-logo.png` and `public/favicon.png` (the symbol on a
transparent square canvas) are the RUVIA logo supplied by the participant. They were cropped for V2.1 and are
otherwise unmodified (no recolouring, distortion or regeneration). All rights remain with the participant.
Since RUVIA-005 the app loads proportional downscales of these masters (`public/brand/ruvia-symbol-120.png`,
`public/brand/ruvia-full-logo-336.png`, `public/favicon-32.png`, `public/favicon-64.png`,
`public/apple-touch-icon.png`), made with macOS `sips` resampling only; the masters are kept unchanged.

## Adapted interface patterns

Interface patterns are adapted from the participant's own earlier project, **Client Feedback Reconciler**:
the bottom-to-top button fill (`.btn`), field styling (`.fld`), the stepped "how it works" flow
(`.flow` / `.fs` / `.win`), the manifesto scroll reveal and the capture work area (`.ws`). The V2.1 fix for outline
buttons losing their hover fill (CSS `background` shorthand resetting `background-size`) is preserved.

## Development tools (not shipped)

Vite 8.4.2 (MIT), @vitejs/plugin-react 6.3.1 (MIT), TypeScript 6.0.3 (Apache-2.0), Vitest 5.1.2 (MIT),
jsdom 31.3.0 (MIT), @playwright/test 1.66.0 (Apache-2.0), ESLint 10.17.0 (MIT), @eslint/js 10.0.1 (MIT),
typescript-eslint 8.75.0 (MIT), eslint-plugin-react-hooks 7.1.1 (MIT), eslint-plugin-react-refresh 0.5.8 (MIT),
globals 17.15.0 (MIT), @types/react, @types/react-dom, @types/node (MIT).

Added in RUVIA-003: @axe-core/playwright 4.14.1 (MPL-2.0) and its engine axe-core 4.14.1 (MPL-2.0,
© Deque Systems, Inc.), used only by `tests/browser/a11y.spec.ts`. They are unmodified npm packages, are not
bundled into the website and are not redistributed by RUVIA. The Playwright WebKit and Firefox browser builds
used by `npm run test:cross` are downloaded by Playwright into the local cache and are not part of the repository.

Licence summary of the whole lockfile (241 package entries after RUVIA-003, development tools included; the
earlier figure "213" did not match its own per-licence counts, which add up to 239), read from
`package-lock.json`: MIT 179, Apache-2.0 20, MPL-2.0 14, ISC 11, BSD-2-Clause 7, BSD-3-Clause 3,
BlueOak-1.0.0 3, OFL-1.1 2, CC-BY-4.0 1, GSAP standard licence 1. The MPL-2.0 and CC-BY-4.0 packages are
development-only dependencies of the build and test tools and are not part of the website bundle.
`npm install` reported 0 known vulnerabilities.

No dependency collects data or calls an external service. The built site makes no requests outside its own origin
(checked by `tests/browser/landing.spec.ts`).

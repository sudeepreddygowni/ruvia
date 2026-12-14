# Third-party notices

RUVIA is an educational project for the Ignite AI Buildathon 2026 (MoneyWise track). This file lists the
third-party software, fonts and adapted code that RUVIA includes or is built with. Versions are those pinned in
`package-lock.json` at the end of RUVIA-002 (no dependency was added or changed in RUVIA-002).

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

- Source: github.com/DavidHDev/react-bits, `src/content/Backgrounds/Lightfall/Lightfall.jsx` @ `c58b18c`
  (https://reactbits.dev/backgrounds/lightfall).
- Adapted code: `src/components/backgrounds/lightfall/lightfall-engine.js`. Shaders, render pipeline and lifecycle
  are unchanged from the upstream component; the React wrapper was replaced by `LF.mount()` during prototyping
  (V2.1), and RUVIA-001 added one line (`export { LF }`). The React integration is
  `src/components/backgrounds/lightfall/Lightfall.tsx`.
- Full licence text: `src/components/backgrounds/lightfall/LICENSE.md` (kept with the code, as the licence requires).
- The licence allows use **as part of an application, website or product**, and forbids selling, sublicensing or
  redistributing the component itself, alone or as a ported version. RUVIA uses it only inside this website and
  must not publish the port as a separate package. **Before the repository is made public (Phase 6), confirm
  that publishing the website's source, which contains the ported file, is compatible with the Commons Clause.**
- The footer credits Lightfall, React Bits and David Haz on the page.

#### Licence review (RUVIA-002, 14 Dec 2026)

This is an engineering reading of the licence text, not legal advice, and it gives no legal certainty.

- The local `LICENSE.md` was compared with the upstream file
  (`raw.githubusercontent.com/DavidHDev/react-bits/main/LICENSE.md`, fetched 14 Dec 2026). Title, copyright line,
  grant sentence and the Commons Clause wording match. The upstream README describes it as
  "MIT + Commons Clause … free for personal and commercial use".
- **It is not an unrestricted MIT licence.** The grant to use, copy, modify, merge, publish and distribute is
  limited to doing so "as part of an application, website, or product", and the Commons Clause forbids selling,
  sublicensing or redistributing the components themselves, "alone, in a bundle, or as a ported version".
- RUVIA's use (one background inside the RUVIA website, not sold, not offered as a component, notice kept with the
  code and credited on the page) falls inside the permitted use as written.
- **Open question for the owner:** neither the licence, the README nor reactbits.dev says whether committing the
  ported component source to a *public* repository is "redistributing the component". The text does not define
  "redistribute". Options before the repository is made public: (a) ask the licensor (David Haz, via the React Bits
  repository) for confirmation; (b) get a legal review; or (c) keep the repository private. Replacing the renderer
  is not proposed: it is part of the approved design and needs the owner's approval.
- The notices were not removed or shortened.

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

Licence summary of the whole lockfile (213 packages, development tools included), read from
`package-lock.json`: MIT 179, Apache-2.0 20, MPL-2.0 12, ISC 11, BSD-2-Clause 7, BSD-3-Clause 3,
BlueOak-1.0.0 3, OFL-1.1 2, CC-BY-4.0 1, GSAP standard licence 1. The MPL-2.0 and CC-BY-4.0 packages are
development-only dependencies of the build and test tools and are not part of the website bundle.
`npm install` reported 0 known vulnerabilities.

No dependency collects data or calls an external service. The built site makes no requests outside its own origin
(checked by `tests/browser/landing.spec.ts`).

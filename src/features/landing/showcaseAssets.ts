/**
 * Theme-specific workspace captures for the landing product showcase (1426×920 CSS px, stored at 2× for sharp
 * display: 2852×1840).
 *
 * These are genuine captures of the RUVIA-002 workspace (production build) with the fictional sample ledger,
 * made by tests/browser/ruvia-002.capture.ts (`npm run screenshots`). Re-run that script after visual changes to
 * the Overview so the landing page keeps showing the real product. A generated or mocked dashboard image must
 * never be used here.
 */
export const WORKSPACE_CAPTURES = {
  dark: '/images/workspace-dark.png',
  light: '/images/workspace-light.png',
} as const;

/**
 * RUVIA-003: WebP copies of the same captures made by `npm run images` (scripts/optimise-images.mjs, quality 0.9,
 * about 45 dB PSNR against the PNG): full size and half size (1426×920, one CSS pixel per image pixel at the largest
 * layout). Browsers pick one with `sizes`; the PNG above stays as the fallback.
 */
export const WORKSPACE_CAPTURES_WEBP = {
  dark: '/images/workspace-dark.1426.webp 1426w, /images/workspace-dark.webp 2852w',
  light: '/images/workspace-light.1426.webp 1426w, /images/workspace-light.webp 2852w',
} as const;

/** Rendered width of the showcase: .wrap is at most 1240px with clamp(20px, 3vw, 40px) side padding. */
export const SHOWCASE_SIZES = '(min-width: 1334px) 1160px, (min-width: 667px) 94vw, calc(100vw - 40px)';

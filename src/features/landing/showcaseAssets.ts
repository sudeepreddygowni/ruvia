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

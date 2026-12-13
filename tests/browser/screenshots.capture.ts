// Visual evidence for RUVIA-001 (run with `npm run screenshots`). Writes genuine browser captures of the
// production build to docs/engineering/ruvia-001/screenshots/.
//
// Procedural background and timing:
// - "*-full.png" are full-page captures with prefers-reduced-motion: reduce. Lightfall then draws one static,
//   fully present frame (no intro, no motion) and the scroll-driven sections show their finished state, so the
//   captures are repeatable between runs.
// - "*-hero-motion.png" are normal-motion viewport captures taken 4 s after load (intro finished). The streak
//   positions differ between runs by nature.
import { test, type Page } from '@playwright/test';
import { disableWebGL2 } from './helpers';

const OUT = 'docs/engineering/ruvia-001/screenshots/';
const VIEWPORTS = [
  { width: 1440, height: 900 }, { width: 1280, height: 800 }, { width: 768, height: 1024 }, { width: 390, height: 844 }, { width: 320, height: 568 },
];
const THEMES = ['dark', 'light'] as const;

async function setTheme(page: Page, theme: 'dark' | 'light') {
  await page.addInitScript((t) => { try { if (!sessionStorage.getItem('shot')) { localStorage.setItem('ruvia.theme', t); sessionStorage.setItem('shot', '1'); } } catch { /* ignore */ } }, theme);
}
async function settle(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(600);
}

for (const theme of THEMES) {
  for (const vp of VIEWPORTS) {
    test(`landing full page ${vp.width}x${vp.height} ${theme}`, async ({ page }) => {
      await page.setViewportSize(vp);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await setTheme(page, theme);
      await page.goto('/');
      await settle(page);
      await page.screenshot({ path: `${OUT}landing-${vp.width}x${vp.height}-${theme}-full.png`, fullPage: true });
    });
  }
  for (const vp of [VIEWPORTS[0], VIEWPORTS[3]]) {
    test(`landing hero with motion ${vp.width}x${vp.height} ${theme}`, async ({ page }) => {
      await page.setViewportSize(vp);
      await setTheme(page, theme);
      await page.goto('/');
      await settle(page);
      await page.waitForTimeout(3400);
      await page.screenshot({ path: `${OUT}landing-${vp.width}x${vp.height}-${theme}-hero-motion.png` });
    });
    test(`workspace ${vp.width}x${vp.height} ${theme}`, async ({ page }) => {
      await page.setViewportSize(vp);
      await setTheme(page, theme);
      await page.goto('/app');
      await settle(page);
      await page.screenshot({ path: `${OUT}workspace-overview-${vp.width}x${vp.height}-${theme}.png`, fullPage: true });
      await page.goto('/app/settings');
      await settle(page);
      await page.screenshot({ path: `${OUT}workspace-settings-${vp.width}x${vp.height}-${theme}.png`, fullPage: true });
    });
  }
}

test('landing hero without WebGL2 (fallback) 1440x900 dark', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0]);
  await disableWebGL2(page);
  await setTheme(page, 'dark');
  await page.goto('/');
  await settle(page);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${OUT}landing-1440x900-dark-hero-no-webgl2.png` });
});

test('workspace 1280x800 light, wide sidebar', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await setTheme(page, 'light');
  await page.goto('/app/savings');
  await settle(page);
  await page.screenshot({ path: `${OUT}workspace-savings-1280x800-light.png` });
});

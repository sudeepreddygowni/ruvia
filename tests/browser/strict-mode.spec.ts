// React Strict Mode (development build) mounts, unmounts and remounts effects. Lightfall must end with
// exactly one render loop, and the GSAP intro must finish with the content fully visible.
import { expect, test } from '@playwright/test';
import { drawsPerFrame, instrumentWebGL, webglRenderer } from './helpers';

test.use({ baseURL: 'http://localhost:5174' });

test('dev server (Strict Mode): one Lightfall loop and a completed intro', async ({ page }) => {
  await instrumentWebGL(page);
  await page.goto('/');
  test.skip((await webglRenderer(page)) === 'no WebGL2', 'No WebGL2');
  await expect(page.locator('.hero-lf')).toHaveAttribute('data-lightfall', 'webgl2');
  await page.waitForTimeout(3500);
  const m = await drawsPerFrame(page);
  expect(m.perFrame).toBeGreaterThan(10);
  expect(m.perFrame).toBeLessThan(18);
  // Strict Mode mounted twice on the same canvas; the first instance was destroyed.
  expect(await page.evaluate(() => (window as unknown as { __gl2: number }).__gl2)).toBe(2);
  for (const sel of ['.top', '.hero .sub', '.hero .act']) {
    expect(await page.locator(sel).evaluate((el) => getComputedStyle(el).opacity), sel).toBe('1');
  }
});

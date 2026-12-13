// Lightfall in a real browser: real WebGL2, one render loop, in-place theme updates, pause off screen,
// clean-up on route change. Runs against the production build.
import { expect, test } from '@playwright/test';
import { drawsPerFrame, instrumentWebGL, webglRenderer } from './helpers';

test.beforeEach(async ({ page }) => { await instrumentWebGL(page); });

test('renders with real WebGL2 and exactly one render loop', async ({ page }, info) => {
  await page.goto('/');
  const renderer = await webglRenderer(page);
  info.annotations.push({ type: 'webgl-renderer', description: renderer });
  test.skip(renderer === 'no WebGL2', 'This browser has no WebGL2; Lightfall itself cannot be verified here.');
  await expect(page.locator('.hero-lf')).toHaveAttribute('data-lightfall', 'webgl2');
  const canvasSize = await page.locator('.hero-lf canvas').evaluate((c: HTMLCanvasElement) => [c.width, c.height]);
  expect(canvasSize[0]).toBeGreaterThan(1000); // 1440 CSS px × dpr 1.5 cap
  await page.waitForTimeout(3000); // let the 2.6 s intro finish
  const m = await drawsPerFrame(page);
  info.annotations.push({ type: 'draws-per-frame', description: m.perFrame.toFixed(2) });
  expect(m.frames).toBeGreaterThan(10);
  expect(m.perFrame).toBeGreaterThan(10);
  expect(m.perFrame).toBeLessThan(18); // 14 per Lightfall frame: one loop, not two
  expect(await page.evaluate(() => (window as unknown as { __gl2: number }).__gl2)).toBe(1);

  // The canvas contributes visible pixels: a capture with it hidden differs from one with it shown.
  const hero = page.locator('.hero-lf');
  const withCanvas = await hero.screenshot();
  await hero.locator('canvas').evaluate((c) => { c.style.visibility = 'hidden'; });
  const without = await hero.screenshot();
  expect(withCanvas.equals(without)).toBe(false);
});

test('theme switch updates the same renderer without remounting', async ({ page }) => {
  await page.goto('/');
  test.skip((await webglRenderer(page)) === 'no WebGL2', 'No WebGL2');
  await page.evaluate(() => { (window as unknown as { __c: Element }).__c = document.querySelector('.hero-lf canvas')!; });
  for (let i = 0; i < 3; i++) await page.locator('.top .ib').first().click();
  expect(await page.evaluate(() => (window as unknown as { __c: Element }).__c === document.querySelector('.hero-lf canvas'))).toBe(true);
  expect(await page.evaluate(() => (window as unknown as { __gl2: number }).__gl2)).toBe(1);
  await page.waitForTimeout(500);
  const m = await drawsPerFrame(page);
  expect(m.perFrame).toBeGreaterThan(10);
  expect(m.perFrame).toBeLessThan(18);
});

test('pauses when the hero is off screen and resumes when it returns', async ({ page }) => {
  await page.goto('/');
  test.skip((await webglRenderer(page)) === 'no WebGL2', 'No WebGL2');
  await page.waitForTimeout(1500);
  await page.locator('#faq').scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  expect((await drawsPerFrame(page, 1000)).draws).toBe(0);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(400);
  expect((await drawsPerFrame(page, 1000)).perFrame).toBeGreaterThan(10);
});

test('route change stops the loop and frees the canvas; returning mounts one fresh renderer', async ({ page }) => {
  await page.goto('/');
  test.skip((await webglRenderer(page)) === 'no WebGL2', 'No WebGL2');
  await page.waitForTimeout(800);
  await page.getByRole('link', { name: 'Open RUVIA' }).first().click();
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.locator('canvas')).toHaveCount(0);
  expect((await drawsPerFrame(page, 1000)).draws).toBe(0);
  await page.goBack();
  await expect(page.locator('.hero-lf')).toHaveAttribute('data-lightfall', 'webgl2');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(3000);
  const m = await drawsPerFrame(page);
  expect(m.perFrame).toBeGreaterThan(10);
  expect(m.perFrame).toBeLessThan(18);
});

test('canvas never blocks pointer input or text selection', async ({ page }) => {
  await page.goto('/');
  expect(await page.locator('.hero-lf').evaluate((el) => getComputedStyle(el).pointerEvents)).toBe('none');
  const hit = await page.evaluate(() => {
    const h1 = document.querySelector('.hero h1')!.getBoundingClientRect();
    return document.elementFromPoint(h1.left + 20, h1.top + h1.height / 2)?.closest('h1') !== null;
  });
  expect(hit).toBe(true);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => document.activeElement?.closest('.top, .rx') !== null)).toBe(true);
});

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
  await expect(page.locator('.hero-lf canvas')).toHaveCount(1); // RUVIA-005D: the hero has started (slower over the internet)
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

// ---- RUVIA-003 lifecycle checks -------------------------------------------------------------------------

test('rapid route changes leave exactly one canvas and one render loop', async ({ page }) => {
  await page.goto('/');
  test.skip((await webglRenderer(page)) === 'no WebGL2', 'No WebGL2');
  for (let i = 0; i < 6; i++) {
    await page.getByRole('link', { name: 'Open RUVIA' }).first().click();
    await expect(page).toHaveURL(/\/app$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
  }
  await expect(page.locator('.hero-lf')).toHaveAttribute('data-lightfall', 'webgl2');
  await expect(page.locator('canvas')).toHaveCount(1);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(3000);
  const m = await drawsPerFrame(page);
  expect(m.perFrame).toBeGreaterThan(10);
  expect(m.perFrame).toBeLessThan(18);
});

test('resize: the canvas follows the hero size and keeps one loop', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  test.skip((await webglRenderer(page)) === 'no WebGL2', 'No WebGL2');
  const size = () => page.locator('.hero-lf').evaluate((box) => {
    const c = box.querySelector('canvas')!;
    return { css: [box.clientWidth, box.clientHeight], px: [c.width, c.height], ratio: c.width / box.clientWidth };
  });
  const a = await size();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  const b = await size();
  expect(b.css[0]).toBe(390);
  expect(b.px[0]).toBe(Math.round(390 * b.ratio));
  expect(b.px[1]).toBe(Math.round(b.css[1] * b.ratio));
  expect(b.px[0]).toBeLessThan(a.px[0]);
  await page.setViewportSize({ width: 844, height: 390 }); // landscape
  await page.waitForTimeout(300);
  expect((await size()).css[0]).toBe(844);
  await page.waitForTimeout(800);
  const m = await drawsPerFrame(page);
  expect(m.perFrame).toBeGreaterThan(10);
  expect(m.perFrame).toBeLessThan(18);
});

test('WebGL context loss stops drawing without errors; restore brings back one loop on the same canvas', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  test.skip((await webglRenderer(page)) === 'no WebGL2', 'No WebGL2');
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    const c = document.querySelector<HTMLCanvasElement>('.hero-lf canvas')!;
    const ext = c.getContext('webgl2')!.getExtension('WEBGL_lose_context')!;
    (window as unknown as { __lose: WEBGL_lose_context; __c: Element }).__lose = ext;
    (window as unknown as { __c: Element }).__c = c;
    ext.loseContext();
  });
  await page.waitForTimeout(300);
  expect((await drawsPerFrame(page, 800)).perFrame).toBeLessThan(18); // never two loops
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible(); // the page itself is unaffected
  await page.evaluate(() => (window as unknown as { __lose: WEBGL_lose_context }).__lose.restoreContext());
  await expect(page.locator('.hero-lf')).toHaveAttribute('data-lightfall', 'webgl2');
  await page.waitForTimeout(3000);
  expect(await page.evaluate(() => (window as unknown as { __c: Element }).__c === document.querySelector('.hero-lf canvas'))).toBe(true);
  await expect(page.locator('canvas')).toHaveCount(1);
  const m = await drawsPerFrame(page);
  expect(m.perFrame).toBeGreaterThan(10);
  expect(m.perFrame).toBeLessThan(18);
  expect(errors).toEqual([]);
});

test('hidden tab: no drawing while document.hidden, resumes when visible (simulated visibilitychange)', async ({ page }) => {
  await page.goto('/');
  test.skip((await webglRenderer(page)) === 'no WebGL2', 'No WebGL2');
  await page.waitForTimeout(1500);
  // Headless Chrome cannot background a tab, so this overrides document.hidden and fires the real event.
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(200);
  expect((await drawsPerFrame(page, 800)).draws).toBe(0);
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(300);
  expect((await drawsPerFrame(page)).perFrame).toBeGreaterThan(10);
});

test('reduced motion: Lightfall draws a still frame and runs no animation loop', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  test.skip((await webglRenderer(page)) === 'no WebGL2', 'No WebGL2');
  await expect(page.locator('.hero-lf')).toHaveAttribute('data-lightfall', 'webgl2');
  await page.waitForTimeout(800);
  expect(await page.evaluate(() => (window as unknown as { __draws: number }).__draws)).toBeGreaterThan(0); // a frame was drawn
  expect((await drawsPerFrame(page, 1000)).draws).toBe(0); // but nothing keeps redrawing
});

test('opening the workspace directly never downloads the landing chunk or starts WebGL', async ({ page }) => {
  const scripts: string[] = [];
  page.on('request', (r) => { if (r.resourceType() === 'script') scripts.push(new URL(r.url()).pathname); });
  await page.goto('/app/transactions');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Transactions');
  await page.goto('/app');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your overview');
  await page.waitForLoadState('networkidle');
  expect(scripts.some((s) => /WorkspaceScreens-/.test(s))).toBe(true); // the workspace chunk did load (lazy route)
  expect(scripts.filter((s) => /LandingPage-/.test(s))).toEqual([]);
  expect(await page.evaluate(() => (window as unknown as { __gl2: number }).__gl2)).toBe(0);
  await expect(page.locator('canvas')).toHaveCount(0);
});

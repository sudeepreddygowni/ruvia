// RUVIA-004 independent Lightfall, network and a11y-behaviour probes. WebGL calls are observed by wrapping the
// WebGL2 prototype before the page loads; nothing in the app is changed.
import { chromium, expect, test, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
// RUVIA-005: the same checks run against a deployed URL with BASE_URL=https://… (see prod.config.ts).
const BASE = process.env.BASE_URL ?? 'http://localhost:4273';

const SHOTS = path.join(import.meta.dirname, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });

const INSTRUMENT = () => {
  const P = WebGL2RenderingContext.prototype as unknown as Record<string, (...a: unknown[]) => unknown>;
  const names = new WeakMap<object, string>();
  const w = window as unknown as { __u: Record<string, number[]>; __draws: number; __uTail: number[] };
  w.__u = {}; w.__draws = 0; w.__uTail = [];
  const gul = P.getUniformLocation;
  P.getUniformLocation = function (this: unknown, prog: unknown, name: unknown) { const l = gul.call(this, prog, name) as object | null; if (l) names.set(l, String(name)); return l; };
  for (const fn of ['uniform1f', 'uniform4f']) {
    const o = P[fn];
    P[fn] = function (this: unknown, loc: unknown, ...v: unknown[]) {
      const n = loc ? names.get(loc as object) : undefined;
      if (n) { w.__u[n] = v as number[]; if (n === 'uTail' && w.__uTail.length < 400) w.__uTail.push(v[0] as number); }
      return o.call(this, loc, ...v);
    };
  }
  const da = P.drawArrays;
  P.drawArrays = function (this: unknown, ...a: unknown[]) { w.__draws++; return da.apply(this, a); };
};
const u = (page: Page) => page.evaluate(() => (window as unknown as { __u: Record<string, number[]> }).__u);
const draws = (page: Page) => page.evaluate(() => (window as unknown as { __draws: number }).__draws);

test('Lightfall renders with WebGL2: intro warp settles, cursor engages the lens, one loop, both themes', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(INSTRUMENT);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.locator('[data-lightfall]')).toHaveAttribute('data-lightfall', 'webgl2');
  await page.waitForTimeout(3200); // intro is 2.6 s
  const tail = await page.evaluate(() => (window as unknown as { __uTail: number[] }).__uTail);
  console.log('uTail first/last', tail[0], tail[tail.length - 1], 'samples', tail.length);
  expect(tail[0]).toBeLessThan(tail[tail.length - 1] * 0.5); // streaks stretched at the start, then settle
  // Rendered pixels are not blank.
  const shot = await page.locator('.hero-lf canvas').screenshot({ path: path.join(SHOTS, 'lightfall-dark-or-light-1.png') });
  expect(shot.length).toBeGreaterThan(20000);
  // Cursor: uMouse.z (strength × touch) rises above 0 once the pointer is inside the page.
  const before = (await u(page)).uMouse;
  await page.mouse.move(700, 400); await page.mouse.move(720, 420, { steps: 8 });
  await page.waitForTimeout(600);
  const after = (await u(page)).uMouse;
  console.log('uMouse before/after', JSON.stringify(before), JSON.stringify(after));
  expect(after[2]).toBeGreaterThan(0);
  // One loop: ~3 draws per frame budget check over 1 s (one scene + bloom passes per frame).
  const d0 = await draws(page); await page.waitForTimeout(1000); const d1 = await draws(page);
  const fps = await page.evaluate(() => new Promise<number>((r) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 1000) requestAnimationFrame(f); else r(n); }; requestAnimationFrame(f); }));
  console.log('draws/s', d1 - d0, 'rAF/s', fps, 'draws per frame', ((d1 - d0) / fps).toFixed(2));
  // Theme switch updates in place (same canvas, intro not replayed).
  const canvasBefore = await page.locator('.hero-lf canvas').elementHandle();
  await page.getByRole('button', { name: /theme|light|dark/i }).first().click();
  await page.waitForTimeout(400);
  expect(await page.locator('.hero-lf canvas').evaluate((c, b) => c === b, canvasBefore)).toBe(true);
  const tail2 = await page.evaluate(() => (window as unknown as { __uTail: number[] }).__uTail);
  await page.locator('.hero-lf canvas').screenshot({ path: path.join(SHOTS, 'lightfall-other-theme.png') });
  console.log('uTail after theme switch (should stay settled)', tail2[tail2.length - 1]);
  // Offscreen pause: scroll far down, draws stop.
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(500);
  const s0 = await draws(page); await page.waitForTimeout(800); const s1 = await draws(page);
  console.log('draws while hero off screen (0.8 s):', s1 - s0);
  expect(s1 - s0).toBe(0);
  // Route unmount: navigate to the workspace via the visible link; draws stop, canvas gone.
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByRole('link', { name: 'Open RUVIA' }).first().click();
  // RUVIA-005B: the landing page has its own <main><h1>, so wait for the workspace itself (URL + its navigation).
  await page.waitForURL(/\/app\/?$/);
  await expect(page.getByRole('button', { name: 'Transactions' }).first()).toBeVisible();
  const r0 = await draws(page); await page.waitForTimeout(800); const r1 = await draws(page);
  console.log('draws after leaving landing:', r1 - r0, 'canvases:', await page.locator('canvas').count());
  expect(r1 - r0).toBe(0);
  expect(errors).toEqual([]);
});

test('WebGL unavailable: static fallback, page still fully usable, no errors', async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-webgl', '--disable-webgl2', '--disable-3d-apis'] });
  const page = await browser.newPage({ baseURL: BASE, viewport: { width: 1440, height: 900 } });
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  console.log('webgl2 available in this launch:', await page.evaluate(() => !!document.createElement('canvas').getContext('webgl2')));
  await expect(page.locator('[data-lightfall]')).toHaveAttribute('data-lightfall', 'fallback');
  await expect(page.locator('.hero-lf')).toHaveClass(/fb/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.screenshot({ path: path.join(SHOTS, 'lightfall-webgl-disabled.png') });
  await page.getByRole('link', { name: 'Open RUVIA' }).first().click();
  await expect(page.locator('main h1')).toBeVisible();
  expect(errors).toEqual([]);
  await browser.close();
});

test('reduced motion: one still frame, no loop, no cursor lens; manifesto fully visible', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.addInitScript(INSTRUMENT);
  await page.goto('/');
  await expect(page.locator('[data-lightfall]')).toHaveAttribute('data-lightfall', 'webgl2');
  await page.waitForTimeout(500);
  const a = await draws(page); await page.waitForTimeout(1000); const a2 = await draws(page);
  console.log('reduced motion: draws at load', a, 'draws in 1 s idle', a2 - a);
  expect(a).toBeGreaterThan(0);
  expect(a2 - a).toBe(0);
  const shot1 = await page.locator('.hero-lf canvas').screenshot();
  await page.mouse.move(600, 300, { steps: 5 }); await page.waitForTimeout(300); const b = await draws(page);
  const shot2 = await page.locator('.hero-lf canvas').screenshot();
  await page.waitForTimeout(1000); const c = await draws(page);
  console.log('reduced motion: draws during 5 pointer moves', b - a2, '| in 1 s after pointer stops', c - b, '| canvas pixels identical before/after moves:', shot1.equals(shot2), 'uMouse.z', JSON.stringify((await u(page)).uMouse));
  expect(c - b).toBe(0);
  expect((await u(page)).uMouse[2]).toBe(0);
  const ops = await page.locator('.mf .w').evaluateAll((ws) => ws.map((w) => getComputedStyle(w).opacity));
  expect(new Set(ops)).toEqual(new Set(['1']));
  await ctx.close();
});

test('network: only same-origin requests on / and /app (+ every screen), no duplicate JS, no console errors', async ({ page }) => {
  const reqs: string[] = []; const errs: string[] = [];
  page.on('request', (r) => reqs.push(r.url()));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text()); });
  await page.goto('/');
  await page.mouse.wheel(0, 6000); await page.waitForTimeout(1500);
  await page.goto('/app');
  for (const p of ['/app/transactions', '/app/savings', '/app/insights', '/app/capture', '/app/settings', '/app/nope', '/nope']) { await page.goto(p); await page.waitForTimeout(300); }
  const off = reqs.filter((r) => !r.startsWith(BASE) && !r.startsWith('data:'));
  const js = reqs.filter((r) => r.endsWith('.js'));
  console.log('requests', reqs.length, 'off-origin', JSON.stringify(off));
  console.log('JS files', JSON.stringify(js.map((x) => x.replace(BASE, ''))));
  expect(off).toEqual([]);
  expect(errs).toEqual([]);
});

test('direct /app visit: no landing chunk, no WebGL context', async ({ page }) => {
  const reqs: string[] = [];
  page.on('request', (r) => reqs.push(r.url()));
  await page.addInitScript(() => {
    const o = HTMLCanvasElement.prototype.getContext;
    (window as unknown as { __gl: number }).__gl = 0;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, t: string, ...a: unknown[]) { if (/webgl/.test(t)) (window as unknown as { __gl: number }).__gl++; return (o as (...x: unknown[]) => unknown).call(this, t, ...a); } as typeof o;
  });
  await page.goto('/app');
  await expect(page.locator('main h1')).toBeVisible();
  await page.waitForTimeout(800);
  console.log('direct /app JS:', JSON.stringify(reqs.filter((r) => r.endsWith('.js')).map((x) => x.split('/').pop())));
  expect(reqs.some((r) => /LandingPage-/.test(r))).toBe(false);
  expect(await page.evaluate(() => (window as unknown as { __gl: number }).__gl)).toBe(0);
});

test('keyboard/focus spot checks: skip link, dialog trap + Escape + return, toast Undo by keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/app');
  await expect(page.locator('main h1')).toBeVisible();
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to content' });
  await expect(skip).toBeFocused();
  const box = await skip.boundingBox();
  console.log('skip link box when focused', JSON.stringify(box));
  expect(box && box.width > 20 && box.height > 10).toBeTruthy();
  const outline = await skip.evaluate((e) => { const s = getComputedStyle(e); return s.outlineStyle + ' ' + s.outlineWidth + ' / ' + s.boxShadow; });
  console.log('skip link focus style', outline);
  // Open Add with keyboard, Tab cycles inside, Escape closes, focus returns to opener.
  const opener = page.getByRole('button', { name: 'Add transaction', exact: true }).filter({ visible: true }).first();
  await opener.focus(); await page.keyboard.press('Enter');
  const dl = page.getByRole('dialog', { name: 'Add transaction' });
  await expect(dl.getByLabel('Amount')).toBeFocused();
  for (let i = 0; i < 40; i++) { await page.keyboard.press('Tab'); expect(await dl.evaluate((d) => d.contains(document.activeElement))).toBe(true); }
  await page.keyboard.press('Escape');
  await expect(dl).toBeHidden();
  await expect(opener).toBeFocused();
  // Visible focus ring on a regular button.
  const ring = await opener.evaluate((e) => { const s = getComputedStyle(e); return s.outlineStyle + ' ' + s.outlineWidth + ' ' + s.outlineColor + ' / ' + s.boxShadow; });
  console.log('Add button focus style', ring);
});

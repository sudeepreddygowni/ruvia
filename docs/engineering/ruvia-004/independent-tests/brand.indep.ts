// RUVIA-005: right-sized logo files load and stay sharp at 2x and 3x pixel density (desktop and phone).
import { test, expect } from '@playwright/test';
import path from 'node:path';
for (const [name, vp, dpr] of [['desktop-2x', { width: 1440, height: 900 }, 2], ['phone-3x', { width: 390, height: 844 }, 3]] as const) {
  test(`logo and icons ${name}`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: dpr });
    const page = await ctx.newPage();
    await page.goto('/');
    const nav = page.locator('.top .logo img');
    await expect.poll(() => nav.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth)).toBeGreaterThan(0);
    const r = await nav.evaluate((i: HTMLImageElement) => ({ src: new URL(i.currentSrc).pathname, natural: [i.naturalWidth, i.naturalHeight], css: [i.width, i.height], dpr: devicePixelRatio }));
    console.log(name, 'nav', JSON.stringify(r), 'file px per device px', (r.natural[0] / (r.css[0] * r.dpr)).toFixed(2));
    expect(r.natural[0]).toBeGreaterThanOrEqual(r.css[0] * r.dpr);
    await page.locator('.top .logo').screenshot({ path: path.join(import.meta.dirname, 'shots', `nav-logo-${name}.png`) });
    const foot = page.locator('.foot .plate img');
    await foot.scrollIntoViewIfNeeded();
    await expect.poll(() => foot.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth)).toBeGreaterThan(0);
    const f = await foot.evaluate((i: HTMLImageElement) => ({ src: new URL(i.currentSrc).pathname, natural: [i.naturalWidth, i.naturalHeight], css: [i.width, i.height] }));
    console.log(name, 'footer', JSON.stringify(f));
    expect(f.natural[0]).toBeGreaterThanOrEqual(f.css[0] * dpr);
    await page.locator('.foot .plate').screenshot({ path: path.join(import.meta.dirname, 'shots', `footer-logo-${name}.png`) });
    await page.goto('/app/settings');
    const set = page.locator('.plate img').first();
    await expect.poll(() => set.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth)).toBeGreaterThan(0);
    const s = await set.evaluate((i: HTMLImageElement) => ({ natural: i.naturalWidth, css: i.width }));
    console.log(name, 'settings logo', JSON.stringify(s));
    expect(s.natural).toBeGreaterThanOrEqual(s.css * dpr);
    await ctx.close();
  });
}

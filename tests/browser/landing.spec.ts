// RUVIA-001 browser checks 1–3, 7–15 (landing, themes, interactions, mobile, reduced motion, no WebGL2).
import { expect, test } from '@playwright/test';
import { disableWebGL2, horizontalOverflow } from './helpers';

test.describe('landing page', () => {
  test('1–2. loads with the approved headline and no console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/');
    await expect(page).toHaveTitle('RUVIA: Make every rupee meaningful');
    const h1 = page.getByRole('heading', { level: 1 });
    await expect(h1).toHaveText('Make every rupee meaningful.');
    await expect(h1).toBeVisible();
    await expect(page.getByText('Track your money. Understand your spending. Reach your goals.')).toBeVisible();
    await expect(page.getByText('No account required.')).toBeVisible();
    await page.waitForTimeout(500);
    expect(errors).toEqual([]);
  });

  test('3. the actual RUVIA logo files load (symbol in the nav, full logo in the footer)', async ({ page }) => {
    await page.goto('/');
    await page.locator('.foot .plate img').scrollIntoViewIfNeeded(); // RUVIA-003: the footer logo loads lazily
    const sizes = await page.evaluate(async () => {
      const imgs = [document.querySelector<HTMLImageElement>('.top .logo img')!, document.querySelector<HTMLImageElement>('.foot .plate img')!];
      await Promise.all(imgs.map((i) => (i.complete ? null : new Promise((r) => { i.onload = r; i.onerror = r; }))));
      return imgs.map((i) => ({ src: new URL(i.src).pathname, w: i.naturalWidth, h: i.naturalHeight }));
    });
    // RUVIA-005: proportional downscales of the masters, sized for 3× screens (owner-approved D4).
    expect(sizes).toEqual([{ src: '/brand/ruvia-symbol-120.png', w: 120, h: 95 }, { src: '/brand/ruvia-full-logo-336.png', w: 336, h: 313 }]);
    const icons = await page.evaluate(() => Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"], link[rel="apple-touch-icon"]')).map((l) => new URL(l.href).pathname));
    expect(icons).toEqual(['/favicon-32.png', '/favicon-64.png', '/apple-touch-icon.png']);
    for (const path of [...icons, '/favicon.png', '/brand/ruvia-symbol.png', '/brand/ruvia-full-logo.png']) { // masters still served
      const res = await page.request.get(path);
      expect(res.status(), path).toBe(200);
      expect(res.headers()['content-type'], path).toBe('image/png');
    }
  });

  test('no production request depends on the design runtime or a CDN', async ({ page }) => {
    const urls: string[] = [];
    page.on('request', (r) => urls.push(r.url()));
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.goto('/app');
    await page.waitForLoadState('networkidle');
    expect(urls.filter((u) => !u.startsWith('http://localhost:4173/'))).toEqual([]);
    expect(urls.filter((u) => /_blob|support\.js|\.dc\.html|googleapis|gstatic/.test(u))).toEqual([]);
    const fontReqs = urls.filter((u) => u.includes('/fonts/'));
    expect(fontReqs.length).toBeGreaterThan(0);
  });

  test('7–9. light and dark themes switch in place and persist after refresh', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/');
    const root = page.locator('.rx');
    await expect(root).toHaveClass('rx dark'); // system preference with nothing saved
    expect(await page.evaluate(() => localStorage.getItem('ruvia.theme'))).toBeNull();

    await page.getByRole('button', { name: 'Switch to light theme' }).click();
    await expect(root).toHaveClass('rx');
    await expect(page.locator('html')).not.toHaveClass(/dark/);
    expect(await page.evaluate(() => localStorage.getItem('ruvia.theme'))).toBe('light');
    // .rx animates background-color over .35s (approved CSS), so poll for the settled value.
    await expect.poll(() => page.evaluate(() => getComputedStyle(document.querySelector('.rx')!).backgroundColor)).toBe('rgb(255, 255, 255)');

    await page.reload();
    await expect(page.locator('.rx')).toHaveClass('rx');
    await page.getByRole('button', { name: 'Switch to dark theme' }).click();
    await expect(page.locator('.rx')).toHaveClass('rx dark');
    await expect.poll(() => page.evaluate(() => getComputedStyle(document.querySelector('.rx')!).backgroundColor)).toBe('rgb(10, 10, 12)');
    await page.reload();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await expect(page.locator('.rx')).toHaveClass('rx dark');
  });

  test('theme chosen in the workspace applies to the landing page', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/app/settings');
    await page.getByRole('radio', { name: 'Dark' }).check();
    await expect(page.locator('.rv')).toHaveClass('rv dark');
    await page.goto('/');
    await expect(page.locator('.rx')).toHaveClass('rx dark');
    await page.goto('/app/settings');
    await page.getByRole('radio', { name: 'System' }).check();
    await expect(page.locator('.rv')).toHaveClass('rv');
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(page.locator('.rv')).toHaveClass('rv dark'); // follows the OS while "System" is selected
  });

  test('10. Record / Understand / Save demo arithmetic', async ({ page }) => {
    await page.goto('/#how');
    const panel = page.locator('#how-panel');
    await page.getByRole('tab', { name: /Record\./ }).click();
    const sum = panel.locator('.sum b');
    await expect(sum).toHaveText(['₹190', '₹500', '₹310']);
    await panel.getByRole('button', { name: /Pocket money/ }).click();
    await expect(sum).toHaveText(['₹690', '₹1,000', '₹310']);
    for (let i = 0; i < 3; i++) await panel.getByRole('button', { name: /Bus fare/ }).click();
    await expect(sum).toHaveText(['₹510', '₹1,000', '₹490']);
    await expect(panel.locator('.ent > div')).toHaveCount(7);
    await expect(panel.getByText('2 earlier entries not listed, still counted')).toBeVisible();

    await page.getByRole('tab', { name: /Understand\./ }).click();
    await expect(panel.locator('.calc')).toHaveText('Travel: ₹240 ÷ ₹490 × 100 = 49%');
    await page.getByRole('tab', { name: /Save\./ }).click();
    await expect(panel.locator('.big')).toHaveText('51%');
    await expect(panel.locator('.calc')).toHaveText('(₹1,000 − ₹510) ÷ 20 days = ₹25 a day, rounded up');
    await expect(panel.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '51');

    await page.getByRole('tab', { name: /Record\./ }).click();
    await panel.getByRole('button', { name: 'Reset' }).click();
    await expect(sum).toHaveText(['₹190', '₹500', '₹310']);
    // The demo never writes to the saved ledger.
    expect(await page.evaluate(() => localStorage.getItem('ruvia.v1'))).toBeNull();
  });

  test('11. savings sliders update the displayed values', async ({ page }) => {
    await page.goto('/');
    const out = page.locator('.sv .out');
    await expect(out.locator('.big')).toHaveText('₹102');
    await page.locator('#sv-c').fill('3000');
    await expect(page.locator('output[for="sv-c"]')).toHaveText('₹3,000');
    await expect(out.locator('.big')).toHaveText('₹80');
    await page.locator('#sv-d').fill('7');
    await expect(page.locator('output[for="sv-d"]')).toHaveText('7 days');
    await expect(out.locator('.calc')).toHaveText('(₹5,000 − ₹3,000) ÷ 7 days = ₹286, rounded up');
    await page.locator('#sv-t').fill('3000');
    await expect(out.locator('.big')).toHaveText('Done');
  });

  test('12. FAQ expands and collapses', async ({ page }) => {
    await page.goto('/#faq');
    const item = page.locator('details', { hasText: 'Is RUVIA a bank?' });
    await expect(item).not.toHaveAttribute('open');
    await expect(item.locator('.a')).toBeHidden();
    await item.locator('summary').click();
    await expect(item).toHaveAttribute('open', '');
    await expect(item.locator('.a')).toBeVisible();
    await item.locator('summary').click();
    await expect(item).not.toHaveAttribute('open');
  });

  for (const vp of [{ width: 390, height: 844 }, { width: 320, height: 568 }, { width: 768, height: 1024 }]) {
    test(`13. no horizontal overflow at ${vp.width}×${vp.height}`, async ({ page }) => {
      await page.setViewportSize(vp);
      for (const path of ['/', '/app', '/app/transactions', '/app/settings', '/nowhere']) {
        await page.goto(path);
        await page.waitForTimeout(300);
        expect(await horizontalOverflow(page), path).toBeLessThanOrEqual(0);
      }
      if (vp.width < 761) {
        await page.goto('/');
        await page.getByRole('button', { name: 'Menu' }).click();
        await expect(page.locator('#mm')).toBeVisible();
        await page.locator('#mm').getByRole('link', { name: 'Open RUVIA' }).click();
        await expect(page).toHaveURL(/\/app$/);
        await expect(page.locator('.bnav')).toBeVisible();
        await expect(page.locator('.rv-side')).toBeHidden();
      }
    });
  }

  test('14. reduced motion: no intro animation, content fully visible and usable', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => [document.querySelector('.hero .sub')!.getAttribute('style'), document.querySelector('.top')!.getAttribute('style')])).toEqual([null, null]);
    const opacities = await page.evaluate(() => [...document.querySelectorAll('.mf .w')].map((w) => getComputedStyle(w).opacity));
    expect(new Set(opacities)).toEqual(new Set(['1']));
    await expect(page.locator('.wk .tot b')).toHaveText('₹1,130');
    await expect(page.locator('.flow')).not.toHaveClass(/auto/);
    await page.locator('#how').scrollIntoViewIfNeeded();
    await page.getByRole('tab', { name: /Save\./ }).click();
    await expect(page.locator('#how-panel .big')).toHaveText('19%');
    await page.getByRole('link', { name: 'Open RUVIA' }).first().click();
    await expect(page.getByRole('heading', { level: 1, name: 'Your overview' })).toBeVisible();
  });

  test('15. without WebGL2 the static fallback shows and the page stays usable', async ({ page }) => {
    await disableWebGL2(page);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/');
    const lf = page.locator('.hero-lf');
    await expect(lf).toHaveAttribute('data-lightfall', 'fallback');
    await expect(lf).toHaveClass('hero-lf fb');
    await expect(lf.locator('canvas')).toBeHidden();
    expect(await lf.evaluate((el) => getComputedStyle(el).backgroundImage)).toContain('radial-gradient');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.getByRole('link', { name: 'Open RUVIA' }).first().click();
    await expect(page).toHaveURL(/\/app$/);
    expect(errors).toEqual([]);
  });
});

// RUVIA-002: the product showcase shows the real workspace capture for the current theme (was a development
// placeholder in Phase 1). The images are genuine captures from tests/browser/ruvia-002.capture.ts.
test('product showcase shows the real workspace capture for each theme', async ({ page }) => {
  for (const theme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: theme });
    await page.goto('/#product');
    const img = page.locator('#product figure img');
    await expect(img).toHaveAttribute('src', `/images/workspace-${theme}.png`); // the original capture stays as the fallback
    // RUVIA-003: the browser loads a WebP copy of the same capture, full or half size depending on the screen.
    await expect(page.locator('#product picture source')).toHaveAttribute('srcset', `/images/workspace-${theme}.1426.webp 1426w, /images/workspace-${theme}.webp 2852w`);
    await expect(img).toHaveAttribute('loading', 'lazy');
    await img.scrollIntoViewIfNeeded();
    // Pixel size of the file itself (naturalWidth is divided by the srcset density, so it reports CSS pixels).
    const got = await img.evaluate(async (i: HTMLImageElement) => {
      await i.decode();
      const bmp = await createImageBitmap(await (await fetch(i.currentSrc)).blob());
      return { src: new URL(i.currentSrc).pathname, size: [bmp.width, bmp.height] };
    });
    expect(got.src).toMatch(new RegExp(`^/images/workspace-${theme}(\\.1426)?\\.webp$`));
    expect(got.size).toEqual(got.src.includes('.1426.') ? [1426, 920] : [2852, 1840]);
    await expect(img).toHaveAttribute('alt', /available balance ₹2,450, money received ₹4,500, money spent ₹2,050.*49%/);
    await expect(page.locator('#product')).not.toContainText(/PLACEHOLDER/i);
  }
});

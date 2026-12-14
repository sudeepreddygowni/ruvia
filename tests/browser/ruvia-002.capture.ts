// RUVIA-002 visual evidence and landing showcase captures (run with `npm run screenshots`).
// Genuine browser captures of the production build. Data: the fictional sample ledger loaded with the
// workspace's own "Load sample data" button. "Today" is fixed at 14 Dec 2026 so dates and day counts repeat.
// prefers-reduced-motion is on, so counters and charts show their final values without waiting on animation.
//
// Outputs
// - public/images/workspace-{light,dark}.png: the landing "Your money, at a glance" showcase (1426×920 CSS px,
//   captured at 2× for sharp display, so 2852×1840 image pixels).
// - docs/engineering/ruvia-002/screenshots/*.png: the §26 evidence set.
import { expect, test, type Page } from '@playwright/test';
import { addButton, day, fillTx } from './iaib.helpers';

const OUT = 'docs/engineering/ruvia-002/screenshots/';

async function open(page: Page, path: string, theme: 'light' | 'dark') {
  await page.clock.install({ time: new Date(2026, 11, 14, 10, 0, 0) });
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: theme });
  await page.addInitScript((t) => { try { if (!sessionStorage.getItem('shot')) { localStorage.setItem('ruvia.theme', t); sessionStorage.setItem('shot', '1'); } } catch { /* ignore */ } }, theme);
  await page.goto(path);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}
async function sample(page: Page) {
  await page.goto('/app/settings');
  await page.getByRole('button', { name: 'Load', exact: true }).click();
  await expect(page.getByText('13 sample records loaded.')).toBeVisible();
}
async function settle(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForLoadState('networkidle');
  await page.locator('.toast').evaluateAll((els) => els.forEach((e) => e.remove())); // transient confirmation
  await page.waitForTimeout(400);
}
async function shot(page: Page, name: string, fullPage = false) {
  await settle(page);
  await page.screenshot({ path: OUT + name + '.png', fullPage });
}

for (const theme of ['light', 'dark'] as const) {
  test(`landing showcase capture ${theme}`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 1426, height: 920 }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    await open(page, '/app', theme);
    await sample(page);
    await page.goto('/app');
    await expect(page.getByTestId('balance').locator('.sr-only')).toHaveText('₹2,450');
    await settle(page);
    await page.screenshot({ path: `public/images/workspace-${theme}.png` });
    await ctx.close();
  });

  test(`overview ${theme}`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page, '/app', theme);
    await sample(page);
    await page.goto('/app');
    await shot(page, `overview-1440-${theme}`, true);
  });
}

test('desktop screens, dialogs and states (light)', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, '/app', 'light');
  await shot(page, 'empty-ledger-overview-1440');
  await page.goto('/app/transactions');
  await shot(page, 'empty-ledger-transactions-1440');

  // Validation errors: submitted with nothing filled in, then an invalid amount.
  await page.goto('/app');
  await addButton(page).click();
  const dlg = page.getByRole('dialog', { name: 'Add transaction' });
  await dlg.getByLabel('Amount').fill('-50');
  await dlg.getByRole('button', { name: 'Save transaction' }).click();
  await shot(page, 'validation-errors-1440');
  await fillTx(dlg, { type: 'expense', amount: '100', category: 'Food and snacks', note: 'Samosa and chai' });
  await shot(page, 'add-dialog-1440');
  await dlg.getByRole('button', { name: 'Close' }).click();

  await sample(page);
  await page.goto('/app/transactions');
  await shot(page, 'transactions-1440', true);
  await page.locator('table.t').getByRole('button', { name: 'Pizza night share', exact: true }).click();
  await shot(page, 'detail-drawer-1440');
  await page.getByRole('dialog', { name: 'Transaction' }).getByRole('button', { name: 'Edit' }).click();
  await shot(page, 'edit-dialog-1440');
  await page.keyboard.press('Escape');

  await page.getByRole('searchbox', { name: 'Search' }).fill('pocket');
  await page.getByRole('button', { name: 'Money in', exact: true }).click();
  await page.getByLabel('Date', { exact: true }).selectOption('custom');
  await page.getByLabel('From', { exact: true }).fill(day(-30));
  await page.getByLabel('To', { exact: true }).fill(day(0));
  await shot(page, 'active-filters-1440', true);

  for (const [path, name] of [['/app/savings', 'savings'], ['/app/insights', 'insights'], ['/app/settings', 'settings']]) {
    await page.goto(path);
    await shot(page, `${name}-1440`, true);
  }
  await page.goto('/app/capture');
  await page.getByRole('button', { name: 'Load the sample statement' }).click();
  await shot(page, 'capture-1440', true);
});

test('phone screens (390×844, light)', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, '/app', 'light');
  await sample(page);
  await page.goto('/app');
  await shot(page, 'mobile-overview-390');
  await shot(page, 'mobile-overview-390-full', true);
  await addButton(page).click();
  await fillTx(page.getByRole('dialog', { name: 'Add transaction' }), { type: 'expense', amount: '100', category: 'Food and snacks', note: 'Samosa and chai' });
  await shot(page, 'mobile-add-form-390');
  await page.keyboard.press('Escape');
  await page.goto('/app/transactions');
  await shot(page, 'mobile-transactions-390');
  await page.goto('/app/savings');
  await shot(page, 'mobile-savings-390');
  await shot(page, 'mobile-savings-390-full', true);
});

test('landing showcase with the real captures', async ({ page }) => {
  for (const theme of ['light', 'dark'] as const) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: theme });
    await page.goto('/#product');
    const fig = page.locator('#product');
    await fig.scrollIntoViewIfNeeded();
    await expect(fig.locator('img')).toHaveAttribute('src', `/images/workspace-${theme}.png`);
    await fig.locator('img').evaluate((i: HTMLImageElement) => i.decode());
    await settle(page);
    await fig.screenshot({ path: `${OUT}landing-showcase-${theme}.png` });
  }
});

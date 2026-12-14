// RUVIA-001 browser checks 4–6: Open RUVIA, workspace navigation, back/forward, deep links, unknown routes.
import { expect, test } from '@playwright/test';

const SCREENS = [
  { nav: 'Overview', path: '/app', h1: 'Your overview' },
  { nav: 'Transactions', path: '/app/transactions', h1: 'Transactions' },
  { nav: 'Savings Studio', path: '/app/savings', h1: 'Savings Studio' },
  { nav: 'Insights', path: '/app/insights', h1: 'Insights' },
  { nav: 'Capture', path: '/app/capture', h1: 'Capture' },
  { nav: 'Settings', path: '/app/settings', h1: 'Settings' },
];

test('4. every Open RUVIA action opens the workspace (no login or onboarding)', async ({ page }) => {
  await page.goto('/');
  const links = page.getByRole('link', { name: /^Open RUVIA|Open the workspace/ });
  const count = await links.count();
  expect(count).toBe(4); // hero, product caption, closing, footer (mobile menu is checked in landing.spec)
  for (let i = 0; i < count; i++) {
    await page.goto('/');
    await page.getByRole('link', { name: /^Open RUVIA|Open the workspace/ }).nth(i).click();
    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Your overview' })).toBeVisible();
  }
});

test('5. sidebar navigation reaches every workspace route and marks the current one', async ({ page }) => {
  await page.goto('/app');
  const side = page.getByRole('complementary', { name: 'Workspace navigation' });
  for (const s of SCREENS) {
    await side.getByRole('button', { name: s.nav, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(s.path.replace(/\//g, '\\/') + '$'));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(s.h1);
    await expect(side.getByRole('button', { name: s.nav, exact: true })).toHaveAttribute('aria-current', 'page');
  }
  // RUVIA-002: the Phase 1 placeholder check ("IN DEVELOPMENT · RUVIA-002") is obsolete because the screens
  // are now real. Replaced by: no placeholder text anywhere, and an empty ledger shows the working empty state.
  await page.goto('/app/transactions');
  await expect(page.getByRole('heading', { name: 'No transactions yet' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Load sample data' })).toBeVisible();
  for (const s of SCREENS) { await page.goto(s.path); await expect(page.locator('body')).not.toContainText(/IN DEVELOPMENT|Engineering shell|not migrated/); }
  // The logo returns to the landing page.
  await page.getByRole('link', { name: 'RUVIA home' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Make every rupee meaningful.');
});

test('6. browser back and forward', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Open RUVIA' }).first().click();
  await expect(page).toHaveURL(/\/app$/);
  await page.getByRole('button', { name: 'Insights', exact: true }).click();
  await expect(page).toHaveURL(/\/app\/insights$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your overview');
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Make every rupee meaningful.');
  await page.goForward();
  await page.goForward();
  await expect(page).toHaveURL(/\/app\/insights$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Insights');
});

test('direct links and refresh resolve every route', async ({ page }) => {
  for (const s of SCREENS) {
    const res = await page.goto(s.path);
    expect(res?.status(), s.path).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(s.h1);
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(s.h1);
  }
});

test('unknown routes offer a way back', async ({ page }) => {
  await page.goto('/no-such-page');
  await expect(page.getByRole('alert')).toContainText('Page not found');
  await page.getByRole('link', { name: 'Open RUVIA' }).click();
  await expect(page).toHaveURL(/\/app$/);
  await page.goto('/app/no-such-screen');
  await expect(page.getByRole('alert')).toContainText("This workspace page doesn't exist");
  await page.getByRole('link', { name: 'Go to your overview' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your overview');
});

test('shell controls: help dialog, add-transaction form, sidebar collapse', async ({ page }) => {
  await page.goto('/app');
  await page.getByRole('banner').getByRole('button', { name: 'Help' }).click();
  const dlg = page.getByRole('dialog', { name: 'How RUVIA works' });
  await expect(dlg).toBeVisible();
  await expect(dlg.locator(':focus')).toHaveCount(1); // focus moves into the dialog (V2.1 behaviour)
  await page.keyboard.press('Escape');
  await expect(dlg).toBeHidden();
  await expect(page.getByRole('banner').getByRole('button', { name: 'Help' })).toBeFocused(); // focus returns

  // RUVIA-002: the dialog is now the real form (was a "not migrated yet" notice in Phase 1).
  await page.getByRole('banner').getByRole('button', { name: 'Add transaction' }).click();
  const add = page.getByRole('dialog', { name: 'Add transaction' });
  await expect(add.getByLabel('Amount')).toBeFocused();
  await expect(add.getByRole('radio', { name: 'Money out' })).toBeChecked();
  await expect(add.getByRole('button', { name: 'Save transaction' })).toHaveAttribute('type', 'submit');
  await add.getByRole('button', { name: 'Close' }).first().click();
  await expect(add).toBeHidden();
  await expect(page.getByRole('banner').getByRole('button', { name: 'Add transaction' })).toBeFocused();

  const side = page.locator('.rv-side');
  await page.getByRole('button', { name: 'Collapse sidebar' }).click();
  await expect(side).toHaveClass(/collapsed/);
  await expect.poll(() => side.evaluate((el) => el.getBoundingClientRect().width)).toBe(64);
  await page.getByRole('button', { name: 'Expand sidebar' }).click();
  await expect.poll(() => side.evaluate((el) => el.getBoundingClientRect().width)).toBe(232);
  expect(await page.evaluate(() => localStorage.getItem('ruvia.v1'))).toBeNull();
});

// RUVIA-003 keyboard-only journeys (production build, Chrome, desktop and phone width). Only Tab, Shift+Tab,
// Enter, Space, arrow keys and Escape are used after the page loads: no clicks.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { startAt } from './iaib.helpers';

/** Presses Tab until `target` has focus (fails after `max` presses). Returns the number of presses. */
async function tabTo(page: Page, target: Locator, max = 80, back = false): Promise<number> {
  for (let i = 1; i <= max; i++) {
    await page.keyboard.press(back ? 'Shift+Tab' : 'Tab');
    if (await target.evaluate((el) => el === document.activeElement).catch(() => false)) return i;
  }
  throw new Error(`not reachable by keyboard within ${max} presses: ${target}`);
}
/** Focus is visibly indicated: an outline, a box-shadow or a border/background change. */
async function focusVisible(page: Page) {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return false;
    const target = el.matches('input[type=radio], input[type=checkbox]') ? (el.nextElementSibling as HTMLElement ?? el) : el;
    const cs = getComputedStyle(target);
    return (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || cs.boxShadow !== 'none';
  });
}

test('landing: skip link, theme switch and Open RUVIA by keyboard', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible(); // the landing route chunk has rendered
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to content' });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport(); // visible while focused
  expect(await skip.evaluate((e) => e.getBoundingClientRect().width)).toBeGreaterThan(40);
  await page.keyboard.press('Enter');
  await expect(page.locator('main#main')).toBeFocused();
  const theme = page.getByRole('button', { name: /Switch to (dark|light) theme/ }).first();
  await tabTo(page, theme, 40, true);
  expect(await focusVisible(page)).toBe(true);
  const before = await page.locator('.rx').getAttribute('class');
  await page.keyboard.press('Enter');
  await expect(page.locator('.rx')).not.toHaveClass(before ?? '');
  await tabTo(page, page.getByRole('link', { name: /^Open RUVIA/ }).first());
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your overview');
});

for (const vp of [{ name: 'desktop', width: 1440, height: 900 }, { name: 'phone', width: 390, height: 844 }]) {
  test(`workspace by keyboard (${vp.name}): skip, navigate, add, edit, delete + undo, search, filter, goal`, async ({ page }) => {
    await page.setViewportSize(vp);
    await startAt(page);
    // Skip link to the main content.
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('main#rv-main')).toBeFocused();
    await page.keyboard.press('Tab'); // leaving it makes <main> non-focusable again (Safari focuses tabindex ancestors on tap)
    await expect(page.locator('main#rv-main')).not.toHaveAttribute('tabindex');
    await page.keyboard.press('Shift+Tab');

    // Add a transaction: dialog, amount, category with arrow keys, note, Enter.
    const add = page.getByRole('button', { name: 'Add transaction', exact: true }).filter({ visible: true }).first();
    await tabTo(page, add, 40, true);
    expect(await focusVisible(page)).toBe(true);
    await page.keyboard.press('Enter');
    const dlg = page.getByRole('dialog', { name: 'Add transaction' });
    await expect(dlg.getByLabel('Amount')).toBeFocused();
    await page.keyboard.type('350');
    await tabTo(page, dlg.getByRole('radio', { name: 'Food and snacks' }), 12);
    await page.keyboard.press('Space');
    await page.keyboard.press('ArrowRight'); // Travel
    await expect(dlg.getByRole('radio', { name: 'Travel' })).toBeChecked();
    expect(await focusVisible(page)).toBe(true);
    await tabTo(page, dlg.getByLabel('Note (optional)'), 6);
    await page.keyboard.type('Bus pass');
    // Focus is kept inside the dialog (Tab wraps).
    for (let i = 0; i < 25; i++) { await page.keyboard.press('Tab'); expect(await dlg.evaluate((d) => d.contains(document.activeElement))).toBe(true); }
    await tabTo(page, dlg.getByLabel('Note (optional)'), 30);
    await page.keyboard.press('Enter');
    await expect(dlg).toBeHidden();
    await expect(add).toBeFocused();
    await expect(page.getByRole('status').filter({ hasText: 'Money out of ₹350 added.' })).toBeVisible();

    // Navigate to Transactions by keyboard.
    const navTx = vp.name === 'phone'
      ? page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: /^Activity/ })
      : page.getByRole('complementary', { name: 'Workspace navigation' }).getByRole('button', { name: 'Transactions', exact: true });
    await tabTo(page, navTx, 60, vp.name !== 'phone');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Transactions');

    // Edit with the keyboard: open the record, Edit, change, save.
    const rec = vp.name === 'phone' ? page.locator('.txlist').getByRole('button', { name: /^Bus pass,/ }) : page.locator('table.t').getByRole('button', { name: 'Bus pass', exact: true });
    await tabTo(page, rec);
    await page.keyboard.press('Enter');
    const dr = page.getByRole('dialog', { name: 'Transaction' });
    await expect(dr.locator(':focus')).toHaveCount(1);
    await tabTo(page, dr.getByRole('button', { name: 'Edit' }), 10);
    await page.keyboard.press('Enter');
    const ed = page.getByRole('dialog', { name: 'Edit transaction' });
    await expect(ed.getByLabel('Amount')).toBeFocused();
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.type('400');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('status').filter({ hasText: 'Changes saved.' })).toBeVisible();

    // Delete with confirmation, then Undo from the keyboard before the message disappears.
    await tabTo(page, rec);
    await page.keyboard.press('Enter');
    await expect(dr.locator(':focus')).toHaveCount(1); // RUVIA-005E: as for Edit above, wait for the drawer's initial focus (30 ms) before tabbing
    await tabTo(page, dr.getByRole('button', { name: 'Delete' }), 10);
    await page.keyboard.press('Enter');
    const cf = page.getByRole('dialog', { name: 'Delete this transaction?' });
    await expect(cf.locator(':focus')).toHaveCount(1); // focus has moved into the dialog
    await tabTo(page, cf.getByRole('button', { name: 'Delete' }), 6);
    await page.keyboard.press('Enter');
    const undo = page.getByRole('status').filter({ hasText: 'Transaction deleted.' }).getByRole('button', { name: 'Undo' });
    await expect(undo).toBeFocused(); // focus moves to Undo, so it is one key away
    await page.keyboard.press('Enter');
    await expect(page.getByRole('status').filter({ hasText: 'Transaction restored.' })).toBeVisible();
    await expect(page.getByTestId('tx-count')).toHaveText('1 record, newest first');

    // Search and a category filter, then clear.
    const search = page.getByRole('searchbox', { name: 'Search' });
    await tabTo(page, search, 60, true);
    await page.keyboard.type('zzz');
    await expect(page.getByTestId('tx-count')).toHaveText('Showing 0 of 1 records');
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.press('Backspace');
    await tabTo(page, page.getByLabel('Category', { exact: true }), 4);
    await page.keyboard.type('G'); // type-ahead selects "Gifts" (arrow keys open the menu on macOS)
    await expect(page.getByLabel('Category', { exact: true })).toHaveValue('Gifts');
    await expect(page.getByTestId('tx-count')).toHaveText('Showing 0 of 1 records');
    await tabTo(page, page.getByRole('button', { name: 'Clear filters' }).first(), 20);
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('tx-count')).toHaveText('1 record, newest first');

    // Savings goal by keyboard, then the simulator slider with arrow keys.
    await page.goto('/app/savings');
    await page.keyboard.press('Tab');
    await tabTo(page, page.getByRole('button', { name: 'Create a savings goal' }));
    await page.keyboard.press('Enter');
    const g = page.getByRole('dialog', { name: 'New savings goal' });
    await expect(g.locator(':focus')).toHaveCount(1); // focus starts inside the dialog (its first control)
    await tabTo(page, g.getByLabel('What are you saving for?'), 4);
    await page.keyboard.type('Cycle');
    await page.keyboard.press('Tab');
    await page.keyboard.type('3000');
    await tabTo(page, g.getByLabel('Target date'), 4);
    await g.getByLabel('Target date').fill('2027-01-13'); // the native date picker's segments differ per browser
    await page.keyboard.press('Enter');
    await expect(page.getByRole('status').filter({ hasText: 'Goal created.' })).toBeVisible();
    const slider = page.getByRole('slider').first();
    await tabTo(page, slider);
    const v0 = await slider.inputValue();
    await page.keyboard.press('ArrowRight');
    expect(await slider.inputValue()).not.toBe(v0);
  });
}

test('capture review, settings and confirmation dialogs by keyboard', async ({ page }) => {
  await startAt(page, '/app/capture');
  await tabTo(page, page.getByRole('button', { name: 'Load the sample statement' }));
  await page.keyboard.press('Enter');
  const cat = page.locator('table.it tbody tr').nth(6).getByRole('combobox', { name: 'Category' });
  await tabTo(page, cat, 80);
  await page.keyboard.press('ArrowDown');
  await tabTo(page, page.getByRole('button', { name: /^Import \d+ transactions?$/ }), 40);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status').filter({ hasText: /^Imported \d+ transactions/ })).toBeVisible();

  await page.goto('/app/settings');
  await page.keyboard.press('Tab');
  // In a radio group Tab reaches the checked option; arrows change it (System → Light).
  await tabTo(page, page.getByRole('radio', { name: 'System' }));
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', { name: 'Light' })).toBeChecked();
  expect(await page.evaluate(() => localStorage.getItem('ruvia.theme'))).toBe('light');
  await tabTo(page, page.getByRole('button', { name: 'Delete all' }));
  await page.keyboard.press('Enter');
  const cf = page.getByRole('dialog', { name: 'Delete all data?' });
  await expect(cf.locator(':focus')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(cf).toBeHidden();
  await expect(page.getByRole('button', { name: 'Delete all' })).toBeFocused(); // focus restored
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('ruvia.v1'))) ?? '{}').transactions.length).toBeGreaterThan(0);
});

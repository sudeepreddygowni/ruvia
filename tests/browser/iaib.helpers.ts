// Helpers for the IAIB F1–F6 browser suites. Everything goes through visible controls (buttons, fields,
// radios) the way a person would use them; storage is only read, never written, by these helpers.
import { expect, type Locator, type Page } from '@playwright/test';

/** Local calendar date used by every F1–F6 test (the page clock is installed at 10:00 on this day). */
export const TODAY = '2026-12-14';
export function day(offset: number): string {
  const [y, m, d] = TODAY.split('-').map(Number);
  const dt = new Date(y, m - 1, d + offset);
  return dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0');
}

export const VIEWPORTS = [
  { name: 'desktop', viewport: { width: 1440, height: 900 } },
  { name: 'mobile', viewport: { width: 390, height: 844 } },
] as const;

/** Fixes "today" while letting time run (counters, toasts and timers behave normally). */
export async function startAt(page: Page, path = '/app') {
  await page.clock.install({ time: new Date(2026, 11, 14, 10, 0, 0) });
  await page.goto(path);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

/** The visible "Add transaction" control: header button on desktop, bottom-bar button on a phone. */
export function addButton(page: Page): Locator {
  return page.getByRole('button', { name: 'Add transaction', exact: true }).filter({ visible: true }).first();
}

export interface TxInput { type: 'income' | 'expense'; amount: string; category?: string; date?: string; note?: string }

/** Fills the transaction form in an open dialog (does not submit). */
export async function fillTx(dlg: Locator, t: TxInput) {
  await dlg.getByRole('radio', { name: t.type === 'income' ? 'Money in' : 'Money out' }).check();
  await dlg.getByLabel('Amount').fill(t.amount);
  if (t.category) await dlg.getByRole('radio', { name: t.category, exact: true }).check();
  if (t.date !== undefined) await dlg.getByLabel('Date').fill(t.date);
  if (t.note !== undefined) await dlg.getByLabel('Note (optional)').fill(t.note);
}

/** F1 through the UI: open the dialog, fill it, save, wait for the confirmation toast. */
export async function addTx(page: Page, t: TxInput) {
  await addButton(page).click();
  const dlg = page.getByRole('dialog', { name: 'Add transaction' });
  await expect(dlg.getByLabel('Amount')).toBeFocused();
  await fillTx(dlg, t);
  await dlg.getByRole('button', { name: 'Save transaction' }).click();
  await expect(dlg).toBeHidden();
  await expect(page.getByRole('status').filter({ hasText: 'added.' })).toBeVisible();
}

/** Scenario A from the brief: ₹4,500 in; ₹820 food, ₹615 entertainment, ₹410 travel, ₹205 other out. */
export async function addScenarioA(page: Page) {
  await addTx(page, { type: 'income', amount: '4500', category: 'Pocket money', date: day(-20), note: 'Monthly pocket money' });
  await addTx(page, { type: 'expense', amount: '820', category: 'Food and snacks', date: day(-15), note: 'Canteen lunches' });
  await addTx(page, { type: 'expense', amount: '615', category: 'Entertainment', date: day(-10), note: 'Movie with friends' });
  await addTx(page, { type: 'expense', amount: '410', category: 'Travel', date: day(-5), note: 'Bus pass' });
  await addTx(page, { type: 'expense', amount: '205', category: 'Other expenses', date: day(-2), note: 'Phone cover' });
}

/** Navigates with the visible navigation (sidebar on desktop, bottom bar or header on a phone). */
export async function goTo(page: Page, name: 'Overview' | 'Transactions' | 'Savings Studio' | 'Insights' | 'Settings' | 'Capture') {
  const mobile = (page.viewportSize()?.width ?? 1440) <= 760;
  if (mobile && (name === 'Settings')) { await page.goto('/app/settings'); return; }
  if (mobile && name === 'Capture') { await page.getByRole('button', { name: 'Import a CSV' }).click(); return; }
  if (mobile) await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name }).click();
  else await page.getByRole('complementary', { name: 'Workspace navigation' }).getByRole('button', { name, exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText({ Overview: 'Your overview', Transactions: 'Transactions', 'Savings Studio': 'Savings Studio', Insights: 'Insights', Settings: 'Settings', Capture: 'Capture' }[name]);
}

/** Final values of the three Overview figures (screen-reader text, so no wait for the count-up animation). */
export async function figures(page: Page) {
  const read = (id: string) => page.getByTestId(id).locator('.sr-only').textContent();
  return { balance: await read('balance'), income: await read('income'), expense: await read('expense') };
}

/** Category legend on Overview: [name, amount, share]. */
export async function legend(page: Page) {
  return page.locator('.legend li button').evaluateAll((els) => els.map((b) => Array.from(b.querySelectorAll('span')).slice(1).map((s) => s.textContent)));
}

/** Descriptions of the visible history rows, top to bottom (table on desktop, list on a phone). */
export async function historyTitles(page: Page): Promise<string[]> {
  const table = page.locator('table.t tbody tr td .desc'); // RUVIA-005E: the first column is now a checkbox
  if (await table.first().isVisible().catch(() => false)) return table.allTextContents();
  // RUVIA-005C: phone rows now show the SAMPLE tag inside the title element (the table keeps it outside .desc).
  // Read the title alone, as on desktop; sample-lifecycle.spec.ts checks that the tag is shown.
  return page.locator('.txlist .row .d').evaluateAll((els) => els.map((e) => Array.from(e.childNodes)
    .filter((n) => !(n instanceof Element && n.classList.contains('smp'))).map((n) => n.textContent).join('').replace(/\u200B/g, '')));
}

/** Opens a record's detail drawer from the visible history. */
export async function openRecord(page: Page, title: string) {
  // RUVIA-005D: wait for whichever history is shown (table on desktop, list on a phone) instead of deciding at once;
  // over the internet the screen may still be loading right after a navigation.
  const table = page.locator('table.t').getByRole('button', { name: title, exact: true });
  const row = page.locator('.txlist').getByRole('button', { name: new RegExp('^' + title + ',') });
  await table.or(row).filter({ visible: true }).first().click();
  const dr = page.getByRole('dialog', { name: 'Transaction' });
  await expect(dr).toBeVisible();
  return dr;
}

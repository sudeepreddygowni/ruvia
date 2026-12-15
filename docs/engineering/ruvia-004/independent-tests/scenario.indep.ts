// RUVIA-004 independent scenarios. Written by the verifier, not taken from the project's suites: values are read
// from the *visible* page text (innerText), never from screen-reader-only text, test ids or localStorage
// (localStorage is only read to check persistence). Today is the real system date unless a test installs a clock.
import { chromium, expect, test, type Locator, type Page } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
// RUVIA-005: the same checks run against a deployed URL with BASE_URL=https://… (see prod.config.ts).
const BASE = process.env.BASE_URL ?? 'http://localhost:4273';

const SHOTS = path.join(import.meta.dirname, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });

function iso(d: Date) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function dayFrom(base: Date, n: number) { const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + n); return iso(d); }

async function visible(page: Page) { return (await page.locator('main').innerText()).replace(/\s+/g, ' '); }
async function noBadNumbers(page: Page, where: string) {
  const t = await page.locator('body').innerText();
  expect(t, where + ': NaN/Infinity/undefined on screen').not.toMatch(/NaN|Infinity|undefined|null%/);
}
function addBtn(page: Page) { return page.getByRole('button', { name: 'Add transaction', exact: true }).filter({ visible: true }).first(); }
async function nav(page: Page, name: string) {
  const w = page.viewportSize()!.width;
  if (name === 'Settings') { await page.goto('/app/settings'); return; }
  if (w <= 760) {
    const map: Record<string, string> = { Overview: 'Overview', Transactions: 'Activity, Transactions', 'Savings Studio': 'Goals, Savings Studio', Insights: 'Insights' };
    await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: map[name] }).click();
  } else await page.getByRole('complementary', { name: 'Workspace navigation' }).getByRole('button', { name, exact: true }).click();
  const h1: Record<string, string> = { Overview: 'Your overview', Transactions: 'Transactions', 'Savings Studio': 'Savings Studio', Insights: 'Insights' };
  await expect(page.locator('main h1')).toHaveText(h1[name]);
}
async function add(page: Page, type: 'in' | 'out', amount: string, category: string, date: string, note: string) {
  await addBtn(page).click();
  const d = page.getByRole('dialog', { name: 'Add transaction' });
  await expect(d.getByLabel('Amount')).toBeFocused();
  await d.getByRole('radio', { name: type === 'in' ? 'Money in' : 'Money out' }).check();
  await d.getByLabel('Amount').pressSequentially(amount);
  await d.getByRole('radio', { name: category, exact: true }).check();
  await d.getByLabel('Date').fill(date);
  await d.getByLabel('Note (optional)').pressSequentially(note);
  await d.getByRole('button', { name: 'Save transaction' }).click();
  await expect(d).toBeHidden();
}
async function openRecord(page: Page, note: string): Promise<Locator> {
  await nav(page, 'Transactions');
  await page.locator('main').getByText(note, { exact: true }).filter({ visible: true }).first().click();
  const dr = page.getByRole('dialog').filter({ hasText: note });
  await expect(dr).toBeVisible();
  return dr;
}
async function expectOverview(page: Page, o: { inc: string; exp: string; bal: string }) {
  await nav(page, 'Overview');
  const main = page.locator('main');
  for (const v of [o.inc, o.exp, o.bal]) await expect(main).toContainText(v, { timeout: 4000 });
}

for (const vp of [{ name: 'desktop', w: 1440, h: 900 }, { name: 'mobile', w: 390, h: 844 }]) {
  test(`brief §6 scenario through visible controls — ${vp.name}`, async ({ page }) => {
    await page.setViewportSize({ width: vp.w, height: vp.h });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); });
    const known = /No `HydrateFallback` element provided/; // recorded separately as finding
    const now = new Date();
    await page.goto('/app');
    await expect(page.locator('main h1')).toBeVisible();
    await noBadNumbers(page, 'empty ledger');
    expect(await visible(page)).toContain('₹0');

    await add(page, 'in', '4500', 'Pocket money', dayFrom(now, -20), 'V4 pocket money');
    await add(page, 'out', '820', 'Food and snacks', dayFrom(now, -15), 'V4 food');
    await add(page, 'out', '615', 'Entertainment', dayFrom(now, -10), 'V4 movie');
    await add(page, 'out', '410', 'Travel', dayFrom(now, -5), 'V4 bus');
    await add(page, 'out', '205', 'Other expenses', dayFrom(now, -2), 'V4 cover');
    await expectOverview(page, { inc: '₹4,500', exp: '₹2,050', bal: '₹2,450' });
    const legend = await page.locator('.legend li').allInnerTexts();
    expect(legend.map((s) => s.replace(/\s+/g, ' ').trim())).toEqual([
      'Food and snacks ₹820 40%', 'Entertainment ₹615 30%', 'Travel ₹410 20%', 'Other expenses ₹205 10%']);

    // Goal ₹5,000, 25 calendar days from today.
    await nav(page, 'Savings Studio');
    await page.getByRole('button', { name: 'Create a savings goal' }).click();
    const g = page.getByRole('dialog', { name: 'New savings goal' });
    await expect(g.locator(':focus')).toHaveCount(1);
    await g.getByLabel('What are you saving for?').fill('V4 headphones');
    await g.getByLabel('Target amount (₹)').fill('5000');
    await g.getByLabel('Target date').fill(dayFrom(now, 25));
    await g.getByRole('button', { name: 'Save goal' }).click();
    await expect(g).toBeHidden();
    const studio = page.locator('main');
    await expect(studio).toContainText('49%');
    await expect(studio).toContainText('₹2,550');
    await expect(studio).toContainText('₹102');
    await expect(studio).toContainText('25 days');
    await page.screenshot({ path: path.join(SHOTS, `${vp.name}-1-studio-49pct.png`), fullPage: false });
    await nav(page, 'Overview');
    let ov = await visible(page);
    expect(ov).toMatch(/Food and snacks represents? 40%/);
    expect(ov).toContain('₹102');

    // + ₹100 food → ₹2,150 / ₹2,350 / food ₹920 / ₹106 a day.
    await add(page, 'out', '100', 'Food and snacks', dayFrom(now, 0), 'V4 samosa');
    await expectOverview(page, { inc: '₹4,500', exp: '₹2,150', bal: '₹2,350' });
    expect((await page.locator('.legend li').first().innerText()).replace(/\s+/g, ' ')).toBe('Food and snacks ₹920 43%');
    ov = await visible(page);
    expect(ov).toContain('₹106');
    await page.screenshot({ path: path.join(SHOTS, `${vp.name}-2-after-add-100.png`) });

    // Edit to ₹150 → ₹2,200 / ₹2,300 / ₹108 a day.
    let dr = await openRecord(page, 'V4 samosa');
    await dr.getByRole('button', { name: 'Edit' }).click();
    const ed = page.getByRole('dialog', { name: 'Edit transaction' });
    await expect(ed.locator(':focus')).toHaveCount(1);
    await expect(ed.getByLabel('Amount')).toHaveValue('100');
    await ed.getByLabel('Amount').fill('150');
    await ed.getByRole('button', { name: 'Save changes' }).click();
    await expect(ed).toBeHidden();
    await expectOverview(page, { inc: '₹4,500', exp: '₹2,200', bal: '₹2,300' });
    expect(await visible(page)).toContain('₹108');
    await nav(page, 'Savings Studio');
    await expect(page.locator('main')).toContainText('₹108');
    await expect(page.locator('main')).toContainText('₹2,700');

    // Delete → original values; Undo → the edited ₹150 record returns, others intact.
    dr = await openRecord(page, 'V4 samosa');
    await dr.getByRole('button', { name: 'Delete' }).click();
    const cf = page.getByRole('dialog').filter({ hasText: /delete/i }).last();
    await cf.getByRole('button', { name: /^Delete/ }).click();
    const toast = page.getByRole('status').filter({ hasText: 'deleted' });
    await expect(toast).toBeVisible();
    const tx = await visible(page);
    expect(tx).not.toContain('V4 samosa');
    await toast.getByRole('button', { name: 'Undo' }).click();
    await expect(page.locator('.txlist .row, table.t tbody tr').filter({ visible: true }).filter({ hasText: 'V4 samosa' })).toContainText('₹150');
    await expect(page.locator('.txlist .row, table.t tbody tr').filter({ visible: true })).toHaveCount(6);
    await expectOverview(page, { inc: '₹4,500', exp: '₹2,200', bal: '₹2,300' });
    // Delete again and let the toast expire: values back to the original ledger.
    dr = await openRecord(page, 'V4 samosa');
    await dr.getByRole('button', { name: 'Delete' }).click();
    await page.getByRole('dialog').filter({ hasText: /delete/i }).last().getByRole('button', { name: /^Delete/ }).click();
    await page.waitForTimeout(7000);
    await expect(page.getByRole('button', { name: 'Undo' })).toHaveCount(0);
    await expectOverview(page, { inc: '₹4,500', exp: '₹2,050', bal: '₹2,450' });
    await nav(page, 'Savings Studio');
    await expect(page.locator('main')).toContainText('₹102');

    // F2: newest first, refresh persistence.
    await nav(page, 'Transactions');
    const notes = await page.locator('.txlist .row, table.t tbody tr').filter({ visible: true }).allInnerTexts();
    expect(notes.map((n) => (n.match(/V4 \w+/) || [''])[0])).toEqual(['V4 cover', 'V4 bus', 'V4 movie', 'V4 food', 'V4 pocket']);
    await page.reload();
    await expect(page.locator('.txlist .row, table.t tbody tr').filter({ visible: true })).toHaveCount(5);
    await noBadNumbers(page, 'after reload');
    console.log('CONSOLE', vp.name, JSON.stringify(errors));
    expect(errors.filter((e) => !known.test(e)), 'console errors/warnings').toEqual([]);
  });
}

test('F2 persistence after closing and reopening a real (persistent-profile) Chrome', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ruvia4-profile-'));
  let ctx = await chromium.launchPersistentContext(dir, { channel: 'chrome', baseURL: BASE });
  let page = ctx.pages()[0] || await ctx.newPage();
  await page.goto('/app');
  await add(page, 'out', '12.34', 'Food and snacks', iso(new Date()), 'V4 persist check');
  await ctx.close();
  ctx = await chromium.launchPersistentContext(dir, { channel: 'chrome', baseURL: BASE });
  page = ctx.pages()[0] || await ctx.newPage();
  await page.goto('/app/transactions');
  await expect(page.locator('.txlist .row, table.t tbody tr').filter({ visible: true }).filter({ hasText: 'V4 persist check' })).toContainText('₹12.34');
  await ctx.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

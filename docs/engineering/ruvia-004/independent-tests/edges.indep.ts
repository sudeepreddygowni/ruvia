// RUVIA-004 independent edge cases (brief §6). Visible text only. A fixed clock is installed where dates matter.
import { expect, test, type Page } from '@playwright/test';

const T0 = new Date(2026, 11, 14, 10, 0, 0); // 14 Dec 2026 10:00 local
function d(n: number, base = T0) { const x = new Date(base.getFullYear(), base.getMonth(), base.getDate() + n); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); }
async function main(page: Page) { return (await page.locator('main').innerText()).replace(/\s+/g, ' '); }
async function clean(page: Page, where: string) { expect(await page.locator('body').innerText(), where).not.toMatch(/NaN|Infinity|undefined/); }
const addBtn = (p: Page) => p.getByRole('button', { name: 'Add transaction', exact: true }).filter({ visible: true }).first();
async function add(page: Page, type: 'in' | 'out', amount: string, cat: string, date: string, note: string) {
  await addBtn(page).click();
  const dl = page.getByRole('dialog', { name: 'Add transaction' });
  await expect(dl.getByLabel('Amount')).toBeFocused();
  await dl.getByRole('radio', { name: type === 'in' ? 'Money in' : 'Money out' }).check();
  await dl.getByLabel('Amount').fill(amount);
  await dl.getByRole('radio', { name: cat, exact: true }).check();
  await dl.getByLabel('Date').fill(date);
  await dl.getByLabel('Note (optional)').fill(note);
  await dl.getByRole('button', { name: 'Save transaction' }).click();
  await expect(dl).toBeHidden();
}
async function goal(page: Page, amount: string, date: string) {
  await page.goto('/app/savings');
  const existing = page.getByRole('button', { name: 'Create a savings goal' });
  await existing.click();
  const g = page.getByRole('dialog', { name: 'New savings goal' });
  await expect(g.locator(':focus')).toHaveCount(1);
  await g.getByLabel('What are you saving for?').fill('Edge goal');
  await g.getByLabel('Target amount (₹)').fill(amount);
  await g.getByLabel('Target date').fill(date);
  await g.getByRole('button', { name: 'Save goal' }).click();
  await expect(g).toBeHidden();
}
async function start(page: Page, at = T0) {
  await page.clock.install({ time: at });
  await page.goto('/app');
  await expect(page.locator('main h1')).toBeVisible();
}

test('F1 validation: invalid values are rejected with announced messages and nothing is saved', async ({ page }) => {
  await start(page);
  await addBtn(page).click();
  const dl = page.getByRole('dialog', { name: 'Add transaction' });
  const amt = dl.getByLabel('Amount');
  const cases: [string, RegExp][] = [
    ['', /Enter an amount/], ['-5', /must be positive/], ['abc', /numbers only/], ['0', /more than ₹0/],
    ['1.234', /two decimal/], ['1000000.01', /beyond the supported range/], ['1e3', /numbers only/],
  ];
  const seen: Record<string, string> = {};
  for (const [v, re] of cases) {
    await amt.fill(v);
    await dl.getByRole('button', { name: 'Save transaction' }).click();
    await expect(dl).toBeVisible();
    await expect(amt).toHaveAttribute('aria-invalid', 'true');
    const desc = await amt.getAttribute('aria-describedby');
    const msg = desc ? (await page.locator('#' + desc.split(' ')[0]).innerText()) : '';
    seen[v || '(empty)'] = msg;
    expect(msg, 'amount ' + v).toMatch(re);
  }
  // Live announcement: is the error text in a live region / alert?
  const live = await page.evaluate(() => Array.from(document.querySelectorAll('[role="alert"], [aria-live]')).map((e) => (e.getAttribute('role') || '') + '|' + (e.getAttribute('aria-live') || '') + '|' + (e.textContent || '').slice(0, 60)));
  console.log('LIVE REGIONS after invalid save:', JSON.stringify(live));
  console.log('AMOUNT MESSAGES:', JSON.stringify(seen));
  await amt.fill('10');
  await dl.getByRole('radio', { name: 'Money out' }).check();
  await dl.getByLabel('Date').fill(d(1));
  await dl.getByRole('button', { name: 'Save transaction' }).click();
  const dateMsgs = await dl.locator('[id$="-err"]').allInnerTexts();
  console.log('MESSAGES (future date, no category):', JSON.stringify(dateMsgs));
  expect(dateMsgs.join(' ')).toMatch(/future/);
  expect(dateMsgs.join(' ')).toMatch(/category/i);
  await dl.getByLabel('Date').fill('1999-12-31');
  await dl.getByRole('button', { name: 'Save transaction' }).click();
  expect((await dl.locator('[id$="-err"]').allInnerTexts()).join(' ')).toMatch(/2000/);
  await dl.getByRole('button', { name: 'Close' }).click();
  await page.goto('/app/transactions');
  expect(await page.locator('.txlist .row, table.t tbody tr').filter({ visible: true }).count()).toBe(0);
  // Largest valid amount is accepted.
  await add(page, 'in', '1000000', 'Gifts', d(0), 'max');
  await add(page, 'in', '1000000', 'Gifts', d(0), 'max2');
  await add(page, 'in', '1000000', 'Gifts', d(0), 'max3');
  await page.goto('/app');
  await expect(page.locator('main')).toContainText('₹30,00,000');
  await clean(page, 'large');
});

test('currency precision: ₹0.10 + ₹0.20 − ₹0.01 = ₹0.29 exactly', async ({ page }) => {
  await start(page);
  await add(page, 'in', '0.10', 'Gifts', d(0), 'p1');
  await add(page, 'in', '0.20', 'Gifts', d(0), 'p2');
  await page.goto('/app');
  await expect(page.locator('main')).toContainText('₹0.30');
  await add(page, 'out', '0.01', 'Food and snacks', d(0), 'p3');
  await page.goto('/app');
  await expect(page.locator('main')).toContainText('₹0.29');
  await clean(page, 'precision');
});

test('negative balance and a goal: progress counts from ₹0, no NaN', async ({ page }) => {
  await start(page);
  await add(page, 'in', '100', 'Gifts', d(-3), 'n1');
  await add(page, 'out', '300', 'Travel', d(-1), 'n2');
  await goal(page, '1000', d(10));
  const t = await main(page);
  console.log('NEGATIVE studio:', t.slice(0, 600));
  expect(t).toMatch(/Balance below zero/);
  expect(t).toContain('−₹200');
  expect(t).toContain('0%');
  expect(t).toContain('₹100'); // ₹1,000 / 10 days
  await page.goto('/app');
  expect(await main(page)).toContain('−₹200');
  await clean(page, 'negative');
});

test('zero expenses, goal achieved', async ({ page }) => {
  await start(page);
  await add(page, 'in', '6000', 'Pocket money', d(-1), 'z1');
  await page.goto('/app');
  await clean(page, 'zero expenses');
  const ov = await main(page);
  console.log('ZERO-EXPENSE overview:', ov.slice(0, 500));
  await goal(page, '5000', d(20));
  const t = await main(page);
  expect(t).toMatch(/Goal reached/);
  expect(t).toContain('100%');
  await clean(page, 'achieved');
});

test('goal due today, then expired after the clock passes the date (no reload)', async ({ page }) => {
  await start(page, new Date(2026, 11, 14, 23, 59, 0));
  await add(page, 'in', '1000', 'Pocket money', d(-1), 'e1');
  await goal(page, '5000', d(0));
  let t = await main(page);
  expect(t).toMatch(/Due today/);
  expect(t).toContain('₹4,000');
  await page.clock.fastForward('02:00'); // past midnight; the app re-checks the date every 30 s
  await expect(page.locator('main')).toContainText('The target date has passed', { timeout: 5000 });
  t = await main(page);
  expect(t).toContain('20%');
  await clean(page, 'expired');
});

test('date rollover: days left and ₹/day move on at midnight without reload', async ({ page }) => {
  await start(page, new Date(2026, 11, 14, 23, 59, 30));
  await add(page, 'in', '2450', 'Pocket money', d(-1), 'r1');
  await goal(page, '5000', d(25)); // 25 days → ₹102/day
  await expect(page.locator('main')).toContainText('25 days');
  await expect(page.locator('main')).toContainText('₹102');
  await page.clock.fastForward('01:00');
  await expect(page.locator('main')).toContainText('24 days', { timeout: 5000 });
  await expect(page.locator('main')).toContainText('₹107'); // ceil(2550/24) = 106.25 → ₹107
  await clean(page, 'rollover');
});

test('seven-day boundary: today−6 counts, today−7 does not (Insights and the Last 7 days filter)', async ({ page }) => {
  await start(page);
  await add(page, 'in', '1000', 'Pocket money', d(-20), 'w0');
  await add(page, 'out', '70', 'Food and snacks', d(-6), 'w-in6');
  await add(page, 'out', '100', 'Travel', d(-7), 'w-out7');
  await add(page, 'out', '5', 'Travel', d(0), 'w-today');
  await page.goto('/app/insights');
  const t = await main(page);
  console.log('INSIGHTS week text:', (t.match(/[^.]*last 7 days[^.]*\./i) || [''])[0], '|', (t.match(/\(₹[^)]*\)[^=]*= [-\d.]+%/) || [''])[0]);
  expect(t).toContain('₹75');
  await page.goto('/app/transactions');
  const range = page.getByLabel(/date|period|range/i).first();
  console.log('RANGE control:', await range.evaluate((e) => e.outerHTML.slice(0, 200)));
  await range.selectOption({ label: 'Last 7 days' });
  const rows = await page.locator('.txlist .row, table.t tbody tr').filter({ visible: true }).allInnerTexts();
  const notes = rows.map((r) => (r.match(/w-[\w]+/) || [''])[0]);
  expect(notes.sort()).toEqual(['w-in6', 'w-today']);
});

test('same-date ordering: newest-created first', async ({ page }) => {
  await start(page);
  for (const n of ['same-A', 'same-B', 'same-C']) await add(page, 'out', '1', 'Food and snacks', d(-2), n);
  await page.goto('/app/transactions');
  // RUVIA-005B: wait for the lazily loaded list before reading it (instant on localhost, not over the network).
  await expect(page.locator('.txlist .row, table.t tbody tr').filter({ visible: true }).first()).toBeVisible();
  const rows = await page.locator('.txlist .row, table.t tbody tr').filter({ visible: true }).allInnerTexts();
  expect(rows.map((r) => (r.match(/same-\w/) || [''])[0])).toEqual(['same-C', 'same-B', 'same-A']);
});

test('failed storage write: visible warning, data kept in memory, next change saves both', async ({ page }) => {
  await start(page);
  await add(page, 'in', '50', 'Gifts', d(0), 'ok-before');
  await page.evaluate(() => {
    const orig = Storage.prototype.setItem;
    (window as unknown as { __restore: () => void }).__restore = () => { Storage.prototype.setItem = orig; };
    Storage.prototype.setItem = function () { throw new DOMException('full', 'QuotaExceededError'); };
  });
  await add(page, 'out', '7', 'Food and snacks', d(0), 'while-full');
  await expect(page.getByText('Your latest changes aren\'t saved')).toBeVisible();
  const toastText = await page.getByRole('status').filter({ hasText: 'Not saved' }).first().innerText();
  console.log('FAILED-WRITE toast:', toastText.replace(/\s+/g, ' '));
  await page.evaluate(() => (window as unknown as { __restore: () => void }).__restore());
  await add(page, 'out', '3', 'Food and snacks', d(0), 'after-fix');
  await expect(page.getByText('Your latest changes aren\'t saved')).toHaveCount(0);
  await page.reload();
  await page.goto('/app/transactions');
  // RUVIA-005B: wait for the lazily loaded list before reading it (instant on localhost, not over the network).
  await expect(page.locator('.txlist .row, table.t tbody tr').filter({ visible: true }).first()).toBeVisible();
  const rows = (await page.locator('.txlist .row, table.t tbody tr').filter({ visible: true }).allInnerTexts()).join(' ');
  expect(rows).toContain('while-full');
  expect(rows).toContain('after-fix');
});

test('F4 filters: note search, category search, category filter, type, empty result, clear', async ({ page }) => {
  await start(page);
  await add(page, 'in', '500', 'Pocket money', d(-3), 'allowance');
  await add(page, 'out', '40', 'Travel', d(-2), 'metro card');
  await add(page, 'out', '60', 'Food and snacks', d(-1), 'canteen');
  await page.goto('/app/transactions');
  const search = page.locator('#f-q');
  const notes = async () => (await page.locator('.txlist .row, table.t tbody tr').filter({ visible: true }).allInnerTexts()).map((r) => (r.match(/allowance|metro card|canteen/) || [''])[0]);
  await search.fill('metro'); await expect.poll(notes).toEqual(['metro card']);
  await search.fill('snacks'); await expect.poll(notes).toEqual(['canteen']);
  await search.fill('zzzz');
  await expect(page.locator('main')).toContainText(/No (matching )?(transactions|records)|Nothing matches|No results/i);
  console.log('EMPTY RESULT text:', (await main(page)).slice(0, 400));
  await search.fill('');
  await page.locator('#f-cat').selectOption({ label: 'Travel' });
  await expect.poll(notes).toEqual(['metro card']);
  const clear = page.getByRole('button', { name: /Clear/ }).first();
  await clear.click();
  await expect.poll(notes).toEqual(['canteen', 'metro card', 'allowance']);
  const chip = page.getByRole('button', { name: 'Money in', exact: true }).filter({ visible: true }).first();
  await chip.click();
  await expect(chip).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(notes).toEqual(['allowance']);
  // Custom date range: From after To is reported, not silently empty.
  await page.locator('#f-range').selectOption('custom');
  await page.locator('#f-from').fill(d(-1));
  await page.locator('#f-to').fill(d(-3));
  await expect(page.locator('main')).toContainText('The start date is after the end date');
  console.log('INVALID RANGE text:', ((await main(page)).match(/The start date[^\n]{0,120}/) || [''])[0]);
  await page.locator('#f-from').fill(d(-2));
  await page.locator('#f-to').fill(d(-1));
  await page.getByRole('button', { name: 'All', exact: true }).filter({ visible: true }).first().click().catch(() => {});
  await expect.poll(notes).toEqual(['canteen', 'metro card']);
});

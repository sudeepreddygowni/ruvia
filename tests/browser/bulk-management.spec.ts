// RUVIA-005E · Bulk transaction management and large statements, through the visible interface only (storage is
// read, never written, except where a test seeds an old-format ledger). Fictional data only: the owner's stress
// statement (tests/fixtures, 148 rows) and generated rows. Acceptance A–D from the RUVIA-005E brief, plus Undo
// across tabs, Clear history, the unsaved-review guard, and layout at 320–1440 px in both themes.
import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { addTx, figures, goTo, openRecord, VIEWPORTS } from './iaib.helpers';

const STRESS = readFileSync(new URL('../fixtures/RUVIA_Stress_Test_Statement.csv', import.meta.url));
const ledger = async (page: Page) => JSON.parse((await page.evaluate(() => localStorage.getItem('ruvia.v1'))) || 'null');
interface Tx { id: string; type: string; amountPaise: number; note?: string; batch?: { id: string; name: string; edited?: boolean } }

/** The stress file needs today ≥ 15 Dec 2026 (one fictional row is dated then). Time keeps running. */
async function start(page: Page, path = '/app') {
  await page.clock.install({ time: new Date(2026, 11, 15, 12, 0, 0) });
  await page.goto(path);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}
async function chooseCsv(page: Page, name: string, buffer: Buffer) {
  await page.locator('input[type=file][accept=".csv,text/csv"]').setInputFiles({ name, mimeType: 'text/csv', buffer });
  await expect(page.locator('.sumbar')).toBeVisible();
}
async function importStress(page: Page) {
  if (!(await page.getByRole('heading', { level: 1, name: 'Capture' }).isVisible())) await goTo(page, 'Capture');
  await chooseCsv(page, 'RUVIA_Stress_Test_Statement.csv', STRESS);
  await page.getByRole('button', { name: 'Import 120 transactions' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Imported 120 transactions from RUVIA_Stress_Test_Statement.csv.' })).toBeVisible();
  await expect(page.getByTestId('tx-count')).toHaveText('120 records, newest first');
}
async function setGoal(page: Page, name: string) {
  await page.getByRole('button', { name: 'Set a goal' }).click();
  const g = page.getByRole('dialog', { name: 'New savings goal' });
  await expect(g.locator(':focus')).toHaveCount(1);
  await g.getByLabel('What are you saving for?').fill(name);
  await g.getByLabel('Target amount (₹)').fill('5000');
  await g.getByLabel('Target date').fill('2027-03-01');
  await g.getByRole('button', { name: 'Save goal' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Goal created.' })).toBeVisible();
}
const mobile = (page: Page) => (page.viewportSize()?.width ?? 1440) <= 760;
/** Ticks one visible record (table checkbox on desktop; on a phone, Select first, then the row). */
async function tickFirst(page: Page) {
  if (mobile(page)) {
    await page.getByRole('button', { name: 'Select', exact: true }).click();
    await page.locator('.txlist .row.sel').first().click();
  } else await page.locator('table.t tbody tr').first().getByRole('checkbox').check();
}
const selCount = (page: Page) => page.getByTestId('sel-count');
const toast = (page: Page, text: string) => page.getByRole('status').filter({ hasText: text });

for (const { name, viewport } of VIEWPORTS) {
  test.describe(name, () => {
    test.use({ viewport });

    test('A · select all 120, cancel, delete, goal kept, Undo, persistence', async ({ page }) => {
      await start(page);
      await setGoal(page, 'Fictional laptop fund');
      await importStress(page);
      const before = await ledger(page);
      expect(before.transactions).toHaveLength(120);

      await tickFirst(page);
      await expect(selCount(page)).toHaveText('1 transaction selected');
      if (!mobile(page)) {
        await page.getByRole('checkbox', { name: 'Select all 50 on this page' }).check();
        await expect(selCount(page)).toHaveText('50 transactions selected');
        await expect(page.locator('.lbar')).toContainText('All 50 on this page.');
      }
      await page.getByRole('button', { name: 'Select all 120 transactions' }).click();
      await expect(selCount(page)).toHaveText('120 transactions selected');
      await expect(page.locator('.lbar')).toContainText('In ₹26,511.20 · Out ₹18,159.84 · Net +₹8,351.36');

      // Cancel changes nothing.
      await page.getByRole('button', { name: 'Delete selected' }).click();
      let dlg = page.getByRole('dialog', { name: 'Delete 120 selected transactions?' });
      await expect(dlg).toContainText('24 money-in records (₹26,511.20) and 96 money-out records (₹18,159.84). Your balance goes down by ₹8,351.36. None of them are sample records. Only the selected records are removed; every other record stays exactly as it is. Your savings goal and appearance settings are kept.');
      await expect(dlg.getByRole('link', { name: 'Download a backup first' })).toHaveAttribute('download', 'ruvia-backup.json');
      await dlg.getByRole('button', { name: 'Cancel' }).click();
      await expect(dlg).toBeHidden();
      await expect(page.getByTestId('tx-count')).toHaveText('120 records, newest first');
      expect(await ledger(page)).toMatchObject({ transactions: before.transactions, goal: before.goal });

      // Delete: nothing left, ₹0, the goal stays.
      await page.getByRole('button', { name: 'Delete selected' }).click();
      dlg = page.getByRole('dialog', { name: 'Delete 120 selected transactions?' });
      await dlg.getByRole('button', { name: 'Delete 120 transactions' }).click();
      await expect(toast(page, '120 transactions deleted. Every total was recalculated.')).toBeVisible();
      await expect(page.getByRole('heading', { name: 'No transactions yet' })).toBeVisible();
      const empty = await ledger(page);
      expect(empty.transactions).toEqual([]);
      expect(empty.goal).toEqual(before.goal);
      await page.getByRole('button', { name: 'Undo' }).focus(); // keeps the message open while we look at Overview
      await goTo(page, 'Overview');
      expect(await figures(page)).toEqual({ balance: '₹0', income: '₹0', expense: '₹0' });
      await expect(page.getByText('Fictional laptop fund').first()).toBeVisible();

      // Undo brings back exactly the 120 records.
      await page.getByRole('button', { name: 'Undo' }).click();
      await expect(toast(page, '120 transactions restored.')).toBeVisible();
      expect(await figures(page)).toEqual({ balance: '₹8,351.36', income: '₹26,511.20', expense: '₹18,159.84' });
      const back = await ledger(page);
      expect([...back.transactions].sort((a: Tx, b: Tx) => a.id.localeCompare(b.id))).toEqual([...before.transactions].sort((a: Tx, b: Tx) => a.id.localeCompare(b.id)));
      await page.reload();
      expect(await figures(page)).toEqual({ balance: '₹8,351.36', income: '₹26,511.20', expense: '₹18,159.84' });
      expect((await ledger(page)).transactions).toHaveLength(120);
      expect((await ledger(page)).goal).toEqual(before.goal);
    });

    test('B · removing imported statements keeps manual records, other imports and the goal', async ({ page }) => {
      const s1 = Buffer.from('date,type,category,amount,note\n2026-12-01,income,Gifts,300,First statement gift\n2026-12-02,expense,Travel,40,First statement bus\n2026-12-03,expense,Shopping,60,First statement pens\n');
      const s2 = Buffer.from('date,type,category,amount,note\n2026-12-04,income,Rewards,150,Second statement prize\n2026-12-05,expense,Food and snacks,25,Second statement chai\n');
      await start(page);
      await setGoal(page, 'Fictional cycle');
      await goTo(page, 'Capture');
      await chooseCsv(page, 'statement-one.csv', s1);
      await page.getByRole('button', { name: 'Import 3 transactions' }).click();
      await addTx(page, { type: 'income', amount: '1000', category: 'Pocket money', note: 'Manual pocket money' });
      await addTx(page, { type: 'expense', amount: '200', category: 'Books and education', note: 'Manual notebook' });
      await goTo(page, 'Capture');
      await chooseCsv(page, 'statement-two.csv', s2);
      await page.getByRole('button', { name: 'Import 2 transactions' }).click();
      await expect(page.getByTestId('tx-count')).toHaveText('7 records, newest first');

      // Edit an imported record of statement one: it is marked, and can be kept when that import is removed.
      const dr = await openRecord(page, 'First statement pens');
      await dr.getByRole('button', { name: 'Edit', exact: true }).click();
      const ed = page.getByRole('dialog', { name: 'Edit transaction' });
      await ed.getByLabel('Amount').fill('65');
      await ed.getByRole('button', { name: 'Save changes' }).click();
      await expect(ed).toBeHidden();

      await goTo(page, 'Capture');
      const list = page.getByRole('region', { name: 'IMPORTED STATEMENTS' }).or(page.locator('.imps'));
      await expect(list.locator('li')).toHaveCount(2);
      await expect(list.locator('li').first()).toContainText('statement-two.csv');
      await expect(list.locator('li').nth(1)).toContainText('3 transactions · 1 edited');
      // View transactions: only that import's records.
      await page.getByRole('button', { name: 'View transactions from statement-one.csv' }).click();
      await expect(page.getByTestId('tx-count')).toHaveText('Showing 3 of 7 records');
      await expect(page.getByRole('button', { name: 'Remove import filter: Import: statement-one.csv' })).toBeVisible();

      await goTo(page, 'Capture');
      await page.getByRole('button', { name: 'Remove imported transactions from statement-one.csv' }).click();
      let dlg = page.getByRole('dialog', { name: 'Remove imported transactions?' });
      await expect(dlg).toContainText('3 transactions from “statement-one.csv” will be removed');
      await expect(dlg).toContainText('1 of these records was edited after importing. It still belongs to this import and is removed too, unless you keep it.');
      await dlg.getByRole('checkbox', { name: 'Keep the edited record' }).check();
      await expect(dlg).toContainText('2 transactions from “statement-one.csv” will be removed');
      await dlg.getByRole('button', { name: 'Remove 2 transactions' }).click();
      await expect(toast(page, '2 transactions from “statement-one.csv” removed. Everything else is unchanged.')).toBeVisible();
      let l = await ledger(page);
      expect(l.transactions.map((t: Tx) => t.note).sort()).toEqual(['First statement pens', 'Manual notebook', 'Manual pocket money', 'Second statement chai', 'Second statement prize']);
      expect(l.goal.name).toBe('Fictional cycle');

      // The kept edited record still belongs to statement one; removing it now leaves the manual records and import two.
      await page.getByRole('button', { name: 'Remove imported transactions from statement-one.csv' }).click();
      dlg = page.getByRole('dialog', { name: 'Remove imported transactions?' });
      await dlg.getByRole('button', { name: 'Remove 1 transaction' }).click();
      await page.getByRole('button', { name: 'Remove imported transactions from statement-two.csv' }).click();
      dlg = page.getByRole('dialog', { name: 'Remove imported transactions?' });
      await dlg.getByRole('button', { name: 'Remove 2 transactions' }).click();
      await expect(toast(page, '2 transactions from “statement-two.csv” removed.')).toBeVisible();
      await expect(page.locator('.imps')).toHaveCount(0);
      l = await ledger(page);
      expect(l.transactions.map((t: Tx) => t.note).sort()).toEqual(['Manual notebook', 'Manual pocket money']);
      await goTo(page, 'Overview');
      expect(await figures(page)).toEqual({ balance: '₹800', income: '₹1,000', expense: '₹200' });
      await page.reload();
      expect(await figures(page)).toEqual({ balance: '₹800', income: '₹1,000', expense: '₹200' });
      expect((await ledger(page)).goal.name).toBe('Fictional cycle');
    });

    test('C · filtered bulk deletion across pages removes only matching records; Undo restores exactly', async ({ page }) => {
      await start(page);
      await importStress(page);
      const before = await ledger(page);
      await page.getByRole('button', { name: 'Money out', exact: true }).click();
      await expect(page.getByTestId('tx-count')).toHaveText('Showing 96 of 120 records');
      await expect(page.getByTestId('page-info')).toHaveText('1–50 of 96');
      await tickFirst(page);
      await page.getByRole('button', { name: 'Select all 96 matching' }).click();
      await expect(selCount(page)).toHaveText('96 transactions selected');
      await expect(page.locator('.lbar')).toContainText('All 96 matching the filters.');
      // Page 2 shows the same selection.
      await page.getByRole('button', { name: 'Next' }).click();
      await expect(page.getByTestId('page-info')).toHaveText('51–96 of 96');
      await expect(selCount(page)).toHaveText('96 transactions selected');
      await page.getByRole('button', { name: 'Delete selected' }).click();
      const dlg = page.getByRole('dialog', { name: 'Delete 96 selected transactions?' });
      await expect(dlg).toContainText('0 money-in records (₹0.00) and 96 money-out records (₹18,159.84). Your balance goes up by ₹18,159.84.');
      await dlg.getByRole('button', { name: 'Delete 96 transactions' }).click();
      await expect(toast(page, '96 transactions deleted.')).toBeVisible();
      await page.getByRole('button', { name: 'Undo' }).focus();
      await page.getByRole('button', { name: 'Clear filters' }).first().click();
      await expect(page.getByTestId('tx-count')).toHaveText('24 records, newest first');
      const after = await ledger(page);
      expect(after.transactions.every((t: Tx) => t.type === 'income')).toBe(true);
      expect(after.transactions).toEqual(before.transactions.filter((t: Tx) => t.type === 'income'));
      await page.getByRole('button', { name: 'Undo' }).click();
      await expect(toast(page, '96 transactions restored.')).toBeVisible();
      const back = await ledger(page);
      expect(back.transactions).toHaveLength(120);
      expect(new Set(back.transactions.map((t: Tx) => t.id))).toEqual(new Set(before.transactions.map((t: Tx) => t.id)));
      expect([...back.transactions].sort((a: Tx, b: Tx) => a.id.localeCompare(b.id))).toEqual([...before.transactions].sort((a: Tx, b: Tx) => a.id.localeCompare(b.id)));
    });

    test('C · changing the filters clears the selection and says so; hidden records are never selected', async ({ page }) => {
      await start(page);
      await importStress(page);
      await page.getByRole('button', { name: 'Money in', exact: true }).click();
      await tickFirst(page);
      await page.getByRole('button', { name: 'Select all 24 matching' }).click();
      await expect(selCount(page)).toHaveText('24 transactions selected');
      await page.getByRole('button', { name: 'Money out', exact: true }).click();
      await expect(page.getByRole('status').filter({ hasText: 'Selection cleared because the filters changed.' })).toBeVisible();
      await expect(selCount(page)).toHaveCount(mobile(page) ? 1 : 0); // phone: still in Select mode, nothing ticked
      if (mobile(page)) await expect(selCount(page)).toHaveText('Tick the records to select');
    });

    test('D · 148-row review: bounded table, filters, inline fixes, selection, money preview, guard, exactly-once import', async ({ page }) => {
      test.setTimeout(60_000);
      await start(page, '/app/capture');
      await chooseCsv(page, 'RUVIA_Stress_Test_Statement.csv', STRESS);
      const importBtn = page.getByRole('button', { name: 'Import 120 transactions' });
      await expect(importBtn).toBeInViewport();
      const box = await page.locator('.it-box').evaluate((el) => ({ client: el.clientHeight, scroll: el.scrollHeight }));
      expect(box.client).toBeLessThanOrEqual(640);
      expect(box.scroll).toBeGreaterThan(box.client); // the rows scroll inside the box, not the page
      const doc = await page.evaluate(() => ({ h: document.documentElement.scrollHeight, vh: innerHeight, over: document.documentElement.scrollWidth - document.documentElement.clientWidth }));
      expect(doc.h).toBeLessThan(3 * doc.vh); // was 10.9 (desktop) and 12.5 (phone) screens before RUVIA-005E
      expect(doc.over).toBe(0);
      await expect(page.locator('.sumbar')).toHaveText('ROWS148SELECTED120NEED A FIX12DUPLICATES12SAMPLES4');
      await expect(page.getByTestId('import-count')).toHaveText('120 selected · 28 excluded');
      await expect(page.locator('.ib-money')).toHaveText('In ₹26,511.20 · Out ₹18,159.84 · Net +₹8,351.36 · Balance ₹0.00 → ₹8,351.36');
      const tabs = page.getByRole('group', { name: 'Show rows' });
      await expect(tabs.getByRole('button')).toHaveText(['All rows 148', 'Ready 120', 'Need a fix 12', 'Duplicates 12', 'Excluded samples 4']);

      // Duplicates and samples are unticked by default; invalid rows cannot be ticked.
      await tabs.getByRole('button', { name: /^Duplicates/ }).click();
      await expect(page.locator('.it tbody tr')).toHaveCount(12);
      await expect(page.locator('.it tbody input[type=checkbox]:checked')).toHaveCount(0);
      await tabs.getByRole('button', { name: /^Excluded samples/ }).click();
      await expect(page.locator('.it tbody tr')).toHaveCount(4);
      await expect(page.locator('.it tbody input[type=checkbox]:checked')).toHaveCount(0);
      await page.locator('.it tbody tr').first().getByRole('checkbox').check();
      await expect(page.locator('.ibar')).toContainText('1 ticked row is a possible duplicate or a sample. It will be saved as your own record.');
      await page.locator('.it tbody tr').first().getByRole('checkbox').uncheck();
      await tabs.getByRole('button', { name: /^Need a fix/ }).click();
      await expect(page.locator('.it tbody tr')).toHaveCount(12);
      await expect(page.locator('.it tbody input[type=checkbox]:disabled')).toHaveCount(12);

      // Fix line 135 (zero amount) in place: it stays in view while typing, the counts and money update at once.
      const row = page.locator('.it tbody tr').filter({ hasText: 'Line 135' });
      await row.getByRole('textbox', { name: 'Amount' }).fill('12.50');
      await expect(row).toContainText('Ready');
      await expect(tabs.getByRole('button')).toHaveText(['All rows 148', 'Ready 121', 'Need a fix 11', 'Duplicates 12', 'Excluded samples 4']);
      await expect(page.getByTestId('import-count')).toHaveText('121 selected · 27 excluded');
      await expect(page.locator('.ib-money')).toHaveText('In ₹26,511.20 · Out ₹18,172.34 · Net +₹8,338.86 · Balance ₹0.00 → ₹8,338.86');
      // The fix survives the filter and the page change.
      await tabs.getByRole('button', { name: /^All rows/ }).click();
      await page.getByRole('button', { name: 'Next' }).click();
      await page.getByRole('button', { name: 'Next' }).click();
      await expect(page.locator('nav[aria-label="Statement pages"]')).toContainText('Page 3 of 3');
      await expect(page.locator('.it tbody tr').filter({ hasText: 'Line 135' }).getByRole('textbox', { name: 'Amount' })).toHaveValue('12.50');
      // Search by note.
      await page.getByRole('searchbox', { name: 'Search this statement' }).fill('తెలుగు');
      await expect(page.locator('.it tbody tr')).toHaveCount(1);
      await page.getByRole('searchbox', { name: 'Search this statement' }).fill('');

      // Deselect all / select all eligible never ticks invalid, duplicate or sample rows.
      await page.getByRole('button', { name: 'Deselect all' }).click();
      await expect(page.getByRole('button', { name: 'Nothing selected to import' })).toBeDisabled();
      await page.getByRole('button', { name: 'Select all eligible (121)' }).click();
      await expect(page.getByTestId('import-count')).toHaveText('121 selected · 27 excluded');

      // Leaving with an edited review asks first; "Continue reviewing" keeps everything.
      if (mobile(page)) await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Transactions' }).click();
      else await page.getByRole('complementary', { name: 'Workspace navigation' }).getByRole('button', { name: 'Transactions', exact: true }).click();
      const guard = page.getByRole('dialog', { name: 'Discard your import review?' });
      await expect(guard).toBeVisible();
      await guard.getByRole('button', { name: 'Continue reviewing' }).click();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Capture');
      await expect(page.getByTestId('import-count')).toHaveText('121 selected · 27 excluded');
      // Cancel asks too, and imports nothing.
      await page.locator('.ibar').getByRole('button', { name: 'Cancel' }).click();
      await page.getByRole('dialog', { name: 'Discard your import review?' }).getByRole('button', { name: 'Discard import' }).click();
      await expect(page.locator('.sumbar')).toHaveCount(0);
      expect(await ledger(page)).toBeNull();

      // Confirm imports exactly once, even on a double click.
      await chooseCsv(page, 'RUVIA_Stress_Test_Statement.csv', STRESS);
      await page.getByRole('button', { name: 'Import 120 transactions' }).dblclick();
      await expect(page.getByTestId('tx-count')).toHaveText('120 records, newest first');
      const l = await ledger(page);
      expect(l.transactions).toHaveLength(120);
      expect(new Set(l.transactions.map((t: Tx) => t.batch?.id)).size).toBe(1);
      expect(l.transactions[0].batch.name).toBe('RUVIA_Stress_Test_Statement.csv');
    });
  });
}

test.describe('desktop only', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('owner example across tabs: delete 120, add ₹500 in another tab, Undo keeps the ₹500', async ({ context }) => {
    const a = await context.newPage();
    await start(a);
    await importStress(a);
    await tickFirst(a);
    await a.getByRole('button', { name: 'Select all 120 transactions' }).click();
    await a.getByRole('button', { name: 'Delete selected' }).click();
    await a.getByRole('dialog').getByRole('button', { name: 'Delete 120 transactions' }).click();
    await expect(toast(a, '120 transactions deleted.')).toBeVisible();
    await a.getByRole('button', { name: 'Undo' }).focus();
    const b = await context.newPage();
    await start(b);
    await addTx(b, { type: 'income', amount: '500', category: 'Gifts', note: 'Fictional gift from the other tab' });
    await a.getByRole('button', { name: 'Undo' }).click();
    await expect(toast(a, '120 transactions restored.')).toBeVisible();
    const l = await ledger(a);
    expect(l.transactions).toHaveLength(121);
    expect(l.transactions.filter((t: Tx) => t.note === 'Fictional gift from the other tab')).toHaveLength(1);
    expect(new Set(l.transactions.map((t: Tx) => t.id)).size).toBe(121);
    await goTo(a, 'Overview');
    expect(await figures(a)).toEqual({ balance: '₹8,851.36', income: '₹27,011.20', expense: '₹18,159.84' });
  });

  test('stale Undo: after Delete all in another tab, Undo restores nothing and says why', async ({ context }) => {
    const a = await context.newPage();
    await start(a);
    await importStress(a);
    await a.getByRole('button', { name: 'Money out', exact: true }).click();
    await tickFirst(a);
    await a.getByRole('button', { name: 'Select all 96 matching' }).click();
    await a.getByRole('button', { name: 'Delete selected' }).click();
    await a.getByRole('dialog').getByRole('button', { name: 'Delete 96 transactions' }).click();
    await a.getByRole('button', { name: 'Undo' }).focus();
    const b = await context.newPage();
    await start(b, '/app/settings');
    await b.getByRole('button', { name: 'Delete all' }).click();
    await b.getByRole('dialog').getByRole('button', { name: 'Delete everything' }).click();
    await expect.poll(async () => (await ledger(b)).transactions.length).toBe(0);
    await a.getByRole('button', { name: 'Undo' }).click();
    await expect(toast(a, 'Not restored: your records were replaced or cleared after this')).toBeVisible();
    expect((await ledger(a)).transactions).toEqual([]);
  });

  // RUVIA-005F: the defect left in RUVIA-005E. Deleting everything left no surviving records to compare, so a backup
  // restored in another tab could not be told apart from new entries and Undo merged the old records into it.
  test('B (RUVIA-005F): delete all in tab A, restore a different backup in tab B, Undo in A is refused', async ({ context }) => {
    const a = await context.newPage();
    await start(a);
    await importStress(a);
    await tickFirst(a);
    await a.getByRole('button', { name: 'Select all 120 transactions' }).click();
    await a.getByRole('button', { name: 'Delete selected' }).click();
    await a.getByRole('dialog').getByRole('button', { name: 'Delete 120 transactions' }).click();
    await expect(toast(a, '120 transactions deleted.')).toBeVisible();
    await a.getByRole('button', { name: 'Undo' }).focus();
    const b = await context.newPage();
    await start(b, '/app/settings');
    const backup = { app: 'RUVIA', version: 1, exportedAt: '2026-12-10T10:00:00.000Z', goal: null, transactions: [
      { id: 'bk1', date: '2026-12-08', type: 'income', category: 'Gifts', amountPaise: 75000, note: 'Fictional backup gift', source: 'manual', created: 1 },
      { id: 'bk2', date: '2026-12-09', type: 'expense', category: 'Travel', amountPaise: 4000, note: 'Fictional backup bus', source: 'manual', created: 2 },
    ] };
    await b.locator('input[type=file][accept=".json,application/json"]').setInputFiles({ name: 'other-backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
    await b.getByRole('dialog', { name: 'Restore this backup?' }).getByRole('button', { name: 'Replace and restore' }).click();
    await expect.poll(async () => (await ledger(b)).transactions.length).toBe(2);
    const restored = await b.evaluate(() => localStorage.getItem('ruvia.v1'));
    await a.getByRole('button', { name: 'Undo' }).click();
    await expect(toast(a, 'Not restored: your records were replaced or cleared after this')).toBeVisible();
    expect(await a.evaluate(() => localStorage.getItem('ruvia.v1'))).toBe(restored);
    await expect(a.getByTestId('tx-count')).toHaveText('2 records, newest first'); // tab A shows the backup, nothing merged
    expect((await ledger(a)).transactions.map((t: Tx) => t.id)).toEqual(['bk1', 'bk2']);
  });

  test('C (RUVIA-005F): Clear history in another tab makes an earlier Undo restore nothing', async ({ context }) => {
    const a = await context.newPage();
    await start(a);
    await importStress(a);
    await a.getByRole('button', { name: 'Money out', exact: true }).click();
    await tickFirst(a);
    await a.getByRole('button', { name: 'Select all 96 matching' }).click();
    await a.getByRole('button', { name: 'Delete selected' }).click();
    await a.getByRole('dialog').getByRole('button', { name: 'Delete 96 transactions' }).click();
    await a.getByRole('button', { name: 'Undo' }).focus();
    const b = await context.newPage();
    await start(b, '/app/settings');
    await b.getByRole('button', { name: 'Clear history' }).click();
    await b.getByRole('dialog', { name: 'Clear transaction history?' }).getByRole('button', { name: 'Clear 24 transactions' }).click();
    await expect.poll(async () => (await ledger(b)).transactions.length).toBe(0);
    await a.getByRole('button', { name: 'Undo' }).click();
    await expect(toast(a, 'Not restored: your records were replaced or cleared after this')).toBeVisible();
    expect((await ledger(a)).transactions).toEqual([]);
  });

  test('Clear transaction history: goal choice, theme kept, Undo', async ({ page }) => {
    await start(page);
    await setGoal(page, 'Fictional guitar');
    await page.locator('.rv-head').getByRole('button', { name: /theme/i }).click();
    const theme = await page.evaluate(() => localStorage.getItem('ruvia.theme'));
    expect(theme).not.toBeNull();
    await addTx(page, { type: 'income', amount: '300', category: 'Gifts', note: 'Fictional gift' });
    await addTx(page, { type: 'expense', amount: '50', category: 'Travel', note: 'Fictional bus' });
    await page.goto('/app/settings');
    await page.getByRole('button', { name: 'Clear history' }).click();
    const dlg = page.getByRole('dialog', { name: 'Clear transaction history?' });
    await expect(dlg).toContainText('All 2 transactions will be removed (your own and imported records). Your balance becomes ₹0.00 (it is ₹250.00 now). Your appearance settings are kept.');
    await expect(dlg.getByRole('radio', { name: 'Keep my savings goal' })).toBeChecked();
    await dlg.getByRole('button', { name: 'Clear 2 transactions' }).click();
    await expect(toast(page, 'Transaction history cleared: 2 transactions removed. Your savings goal “Fictional guitar” is kept. Your theme is unchanged.')).toBeVisible();
    let l = await ledger(page);
    expect(l.transactions).toEqual([]);
    expect(l.goal.name).toBe('Fictional guitar');
    expect(await page.evaluate(() => localStorage.getItem('ruvia.theme'))).toBe(theme);
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(toast(page, '2 transactions restored.')).toBeVisible();
    // Also removing the goal; Undo brings it back.
    await page.getByRole('button', { name: 'Clear history' }).click();
    await page.getByRole('dialog', { name: 'Clear transaction history?' }).getByRole('radio', { name: 'Also remove my savings goal' }).check();
    await page.getByRole('dialog', { name: 'Clear transaction history?' }).getByRole('button', { name: 'Clear 2 transactions' }).click();
    await expect(toast(page, 'Your savings goal was removed too.')).toBeVisible();
    l = await ledger(page);
    expect(l).toMatchObject({ transactions: [], goal: null });
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(toast(page, '2 transactions restored, with your savings goal.')).toBeVisible();
    l = await ledger(page);
    expect(l.transactions).toHaveLength(2);
    expect(l.goal.name).toBe('Fictional guitar');
  });

  test('D · 1,000-row fictional statement: review, import, pages', async ({ page }) => {
    const lines = ['date,type,category,amount,note'];
    const IN = ['Pocket money', 'Gifts', 'Rewards', 'Other income'], OUT = ['Food and snacks', 'Travel', 'Books and education', 'Entertainment', 'Shopping', 'Subscriptions', 'Other expenses'];
    let inP = 0, outP = 0;
    for (let i = 0; i < 1000; i++) {
      const d = new Date(2026, 0, 1 + (i % 340));
      const date = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      const income = i % 5 === 0;
      const paise = ((i * 37) % 5000) + 100;
      if (income) inP += paise; else outP += paise;
      lines.push([date, income ? 'income' : 'expense', income ? IN[i % 4] : OUT[i % 7], (paise / 100).toFixed(2), 'Fictional row ' + (i + 1)].join(','));
    }
    const csv = Buffer.from(lines.join('\n') + '\n');
    expect(csv.length).toBeLessThan(1024 * 1024);
    await start(page, '/app/capture');
    const t0 = Date.now();
    await chooseCsv(page, 'fictional-1000.csv', csv);
    const review = Date.now() - t0;
    await expect(page.locator('.sumbar')).toHaveText('ROWS1000SELECTED1000NEED A FIX0DUPLICATES0SAMPLES0');
    await expect(page.getByRole('button', { name: 'Import 1000 transactions' })).toBeInViewport();
    await expect(page.locator('nav[aria-label="Statement pages"]')).toContainText('Page 1 of 20');
    const t1 = Date.now();
    await page.getByRole('button', { name: 'Import 1000 transactions' }).click();
    await expect(page.getByTestId('tx-count')).toHaveText('1000 records, newest first');
    const imported = Date.now() - t1;
    await expect(page.getByTestId('page-info')).toHaveText('1–50 of 1000');
    await expect(page.locator('table.t tbody tr')).toHaveCount(50);
    await goTo(page, 'Overview');
    const fmt = (p: number): string => (p < 0 ? '−' + fmt(-p) : '₹' + Math.floor(p / 100).toLocaleString('en-IN') + (p % 100 ? '.' + String(p % 100).padStart(2, '0') : ''));
    expect(await figures(page)).toEqual({ balance: fmt(inP - outP), income: fmt(inP), expense: fmt(outP) });
    test.info().annotations.push({ type: 'timing', description: `1,000 rows: review shown in ${review} ms, import to history in ${imported} ms (local preview, Chrome)` });
  });
});

/** Layout at every width and theme: no page overflow, bars reachable and clear of the navigation, axe clean. */
for (const width of [320, 390, 430, 768, 1440]) {
  for (const theme of ['light', 'dark'] as const) {
    test(`layout ${width}px ${theme}: review and selection bars`, async ({ page }) => {
      await page.setViewportSize({ width, height: width <= 430 ? 844 : width === 768 ? 1024 : 900 });
      await page.emulateMedia({ colorScheme: theme });
      await start(page, '/app/capture');
      await chooseCsv(page, 'RUVIA_Stress_Test_Statement.csv', STRESS);
      const check = async (bar: Locator) => {
        await expect(bar).toBeInViewport();
        const r = await page.evaluate(() => {
          const nav = document.querySelector('.bnav');
          const nr = nav && getComputedStyle(nav).display !== 'none' ? nav.getBoundingClientRect() : null;
          return { over: document.documentElement.scrollWidth - document.documentElement.clientWidth, navTop: nr ? nr.top : null };
        });
        expect(r.over).toBe(0);
        const b = await bar.boundingBox();
        if (r.navTop !== null) expect(b!.y + b!.height).toBeLessThanOrEqual(r.navTop + 1);
      };
      await check(page.locator('.ibar'));
      const axe = async () => {
        const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
        return res.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id + ': ' + v.nodes.map((n) => n.target.join(' ')).join(', '));
      };
      expect(await axe()).toEqual([]);
      await page.getByRole('button', { name: 'Import 120 transactions' }).click();
      await expect(page.getByTestId('tx-count')).toHaveText('120 records, newest first');
      await tickFirst(page);
      await check(page.locator('.lbar'));
      expect(await axe()).toEqual([]);
      // While scrolling, the bar stays under the header. (Not audited in that state: like any sticky header it then
      // overlaps rows passing underneath, which axe's target-size rule reports for whichever checkbox is half under it.)
      await page.mouse.wheel(0, 1500);
      await expect(page.locator('.lbar')).toBeInViewport();
      if (process.env.RUVIA_CAPTURE) {
        await page.mouse.wheel(0, -3000);
        await page.screenshot({ path: `docs/engineering/ruvia-005e/after/transactions-selected-${width}-${theme}.png` });
      }
    });
  }
}

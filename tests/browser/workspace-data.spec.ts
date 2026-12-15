// Workspace data tools and recovery, in a real browser on the production build: CSV Capture, Settings
// (sample data, export, backup/restore, delete all), storage failures, midnight rollover, the phone bottom
// bar, and the landing demo staying independent of the saved ledger.
import { expect, test, type Page } from '@playwright/test';
import { horizontalOverflow } from './helpers';
import { addTx, day, figures, goTo, historyTitles, startAt } from './iaib.helpers';

const ledgerRaw = (page: Page) => page.evaluate(() => localStorage.getItem('ruvia.v1'));
const decodeHref = async (page: Page, name: string) => {
  const href = await page.getByRole('link', { name }).getAttribute('href');
  return decodeURIComponent((href || '').replace(/^data:[^,]*,/, ''));
};

test.describe('Capture (CSV import)', () => {
  test('sample statement: checks, fixes, duplicates and confirmed import', async ({ page }) => {
    await startAt(page, '/app/capture');
    await page.getByRole('button', { name: 'Load the sample statement' }).click();
    const sum = page.locator('.sumbar');
    await expect(sum).toContainText('ROWS8');
    await expect(sum).toContainText('SELECTED5');
    await expect(sum).toContainText('NEED A FIX2');
    await expect(sum).toContainText('DUPLICATES1');
    // Fix the row without a category (line 8, "Stationery").
    const row = page.locator('table.it tbody tr').nth(6);
    await expect(row).toContainText('Line 8: Choose a category.');
    await row.getByRole('combobox', { name: 'Category' }).selectOption('Shopping');
    await expect(row).toContainText('Ready');
    await expect(sum).toContainText('SELECTED6');
    await page.getByRole('button', { name: 'Import 6 transactions' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Imported 6 transactions from Sample statement (fictional).' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Transactions');
    await expect(page.getByTestId('tx-count')).toHaveText('6 records, newest first');
    // Loading the same statement again flags every valid row as already saved.
    await goTo(page, 'Capture');
    await page.getByRole('button', { name: 'Load the sample statement' }).click();
    await expect(sum).toContainText('SELECTED0');
    await expect(page.getByRole('button', { name: 'Nothing selected to import' })).toBeDisabled();
  });

  test('files are checked; notes are shown as plain text', async ({ page }) => {
    await startAt(page, '/app/capture');
    const input = page.locator('input[type=file][accept=".csv,text/csv"]');
    await input.setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: Buffer.from([137, 80, 78, 71]) });
    await expect(page.getByRole('alert')).toContainText('Unsupported file');
    await input.setInputFiles({ name: 'big.csv', mimeType: 'text/csv', buffer: Buffer.alloc(1024 * 1024 + 1, 'a') });
    await expect(page.getByRole('alert')).toContainText('This file is larger than 1 MB.');
    await input.setInputFiles({ name: 'cols.csv', mimeType: 'text/csv', buffer: Buffer.from('when,what\n1,2') });
    await expect(page.getByRole('alert')).toContainText('The header row is missing: date, type, category, amount.');
    const note = '<img src=x onerror="window.__pwned=1">';
    await input.setInputFiles({ name: 'notes.csv', mimeType: 'text/csv', buffer: Buffer.from(`date,type,category,amount,note\n${day(-1)},expense,Travel,40,"${note.replace(/"/g, '""')}"`) });
    await page.getByRole('button', { name: 'Import 1 transaction' }).click();
    await expect(page.locator('table.t')).toContainText(note);
    expect(await page.locator('main img[src="x"]').count()).toBe(0);
    expect(await page.evaluate(() => (window as unknown as { __pwned?: number }).__pwned)).toBeUndefined();
  });
});

test.describe('Settings data tools', () => {
  // RUVIA-005C contract change: the controls are named "Load sample data" / "Remove sample data" (were "Load" /
  // "Remove"), the dialog is "Remove sample data?" with live counts, and Load is disabled while samples are loaded.
  // The checks are the same or stricter: loaded once, own records and nothing else kept, sample goal removed.
  test('sample data loads once, removal keeps own records', async ({ page }) => {
    await startAt(page, '/app/settings');
    await page.getByRole('button', { name: 'Load sample data' }).click();
    await expect(page.getByText('Your totals include 13 fictional example records, labelled SAMPLE.')).toBeVisible();
    await expect(page.getByText('SAMPLE DATA', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Load sample data' })).toBeDisabled();
    await addTx(page, { type: 'income', amount: '200', category: 'Gifts', note: 'My own gift' });
    await page.getByRole('button', { name: 'Remove sample data' }).click();
    const cf = page.getByRole('dialog', { name: 'Remove sample data?' });
    await expect(cf).toContainText('13 fictional sample transactions will be removed. Your 1 own transaction stays exactly as it is. The unchanged sample goal “Wireless headphones” will be removed too.');
    await cf.getByRole('button', { name: 'Remove sample data' }).click();
    await expect(page.getByText('No sample data loaded. Your records are all your own.')).toBeVisible();
    const saved = JSON.parse((await ledgerRaw(page)) || '{}');
    expect(saved.transactions.map((t: { note: string }) => t.note)).toEqual(['My own gift']);
    expect(saved.goal).toBeNull();
  });

  test('export CSV guards formulas; backup, invalid restore, restore with confirmation, delete all', async ({ page }) => {
    await startAt(page, '/app/settings');
    await addTx(page, { type: 'expense', amount: '10', category: 'Travel', note: '=HYPERLINK("x")' });
    const csv = await decodeHref(page, 'Export CSV');
    expect(csv.split('\n')).toEqual(['date,type,category,amount,note', `${day(0)},expense,Travel,10.00,"'=HYPERLINK(""x"")"`]);
    expect(JSON.parse((await ledgerRaw(page)) || '{}').transactions[0].note).toBe('=HYPERLINK("x")'); // stored as typed

    const backup = JSON.parse(await decodeHref(page, 'Download'));
    expect(backup).toMatchObject({ app: 'RUVIA', version: 1, goal: null });
    expect(backup.transactions).toHaveLength(1);

    const restoreInput = page.locator('input[type=file][accept=".json,application/json"]');
    await restoreInput.setInputFiles({ name: 'other.json', mimeType: 'application/json', buffer: Buffer.from('{"app":"Other","transactions":[]}') });
    await expect(page.getByText('Restore failed: This is not a RUVIA backup file. Nothing was changed.')).toBeVisible();
    await restoreInput.setInputFiles({ name: 'future.json', mimeType: 'application/json', buffer: Buffer.from('{"app":"RUVIA","version":2,"transactions":[]}') });
    await expect(page.getByText('Restore failed: This backup was made by a different RUVIA version (2). Nothing was changed.')).toBeVisible();

    const other = { app: 'RUVIA', version: 1, exportedAt: 'x', goal: null, transactions: [
      { id: 'r1', date: day(-3), type: 'income', category: 'Gifts', amountPaise: 50000, note: 'Restored gift', source: 'manual', created: 1 },
      { id: 'r2', date: day(-3), type: 'expense', category: 'Nope', amountPaise: 100, note: 'Bad', source: 'manual', created: 2 },
    ] };
    // RUVIA-005: a backup is restored whole or not at all. One record the app could not have created rejects the
    // file before anything is replaced, with the reason shown (and announced: the message is a polite live region).
    const before = await ledgerRaw(page);
    await restoreInput.setInputFiles({ name: 'ruvia-backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(other)) });
    await expect(page.getByText('Restore failed: This backup has 1 problem: record 2 has a category that does not match its type. Nothing was changed.')).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'Restore this backup?' })).toHaveCount(0);
    const tricky = { ...other, transactions: [other.transactions[0], { ...other.transactions[0], date: day(1) }, { ...other.transactions[0], created: 'soon' }], goal: { id: 'g', name: ' ', targetPaise: 10 ** 12, targetDate: day(5) } };
    await restoreInput.setInputFiles({ name: 'edited.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(tricky)) });
    await expect(page.getByText(/^Restore failed: This backup has 6 problems: record 2 repeats the id of record 1; record 2 is dated in the future; record 3 repeats the id of record 1; and 3 more\. Nothing was changed\.$/)).toBeVisible();
    expect(await ledgerRaw(page)).toBe(before); // the current ledger is untouched…
    await page.reload();
    await expect(page.locator('main h1')).toHaveText('Settings');
    expect(await ledgerRaw(page)).toBe(before); // …and still there after a reload

    // A valid backup, including an expired goal, still restores after confirmation (Cancel first: unchanged).
    const valid = { ...other, transactions: [other.transactions[0]], goal: { id: 'g1', name: 'Old goal', targetPaise: 500000, targetDate: day(-30) } };
    await restoreInput.setInputFiles({ name: 'ruvia-backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(valid)) });
    const cf = page.getByRole('dialog', { name: 'Restore this backup?' });
    await expect(cf).toContainText('Your current 1 records will be replaced by 1 records from “ruvia-backup.json”.');
    await cf.getByRole('button', { name: 'Cancel' }).click();
    expect(await ledgerRaw(page)).toBe(before); // cancelled: unchanged
    await restoreInput.setInputFiles({ name: 'ruvia-backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(valid)) });
    await page.getByRole('dialog', { name: 'Restore this backup?' }).getByRole('button', { name: 'Replace and restore' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Backup restored: 1 records.' })).toBeVisible();
    const restored = JSON.parse((await ledgerRaw(page)) || '{}');
    expect(restored.transactions.map((t: { note: string }) => t.note)).toEqual(['Restored gift']);
    expect(restored.goal).toMatchObject({ name: 'Old goal', targetDate: day(-30) });

    await page.evaluate(() => localStorage.setItem('ruvia.theme', 'dark'));
    await page.getByRole('button', { name: 'Delete all' }).click();
    await page.getByRole('dialog', { name: 'Delete all data?' }).getByRole('button', { name: 'Delete everything' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'All data deleted from this browser.' })).toBeVisible();
    expect(JSON.parse((await ledgerRaw(page)) || '{}')).toMatchObject({ app: 'RUVIA', transactions: [], goal: null });
    expect(await page.evaluate(() => localStorage.getItem('ruvia.theme'))).toBe('dark');
  });

  test('Help dialog loads the same sample data', async ({ page }) => {
    await startAt(page, '/app/insights');
    await page.getByRole('banner').getByRole('button', { name: 'Help' }).click();
    await page.getByRole('dialog', { name: 'How RUVIA works' }).getByRole('button', { name: 'Load sample data' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your overview');
    expect(await figures(page)).toEqual({ balance: '₹2,450', income: '₹4,500', expense: '₹2,050' });
  });
});

test.describe('Storage recovery', () => {
  test('corrupt saved data is kept until Start fresh', async ({ page }) => {
    await page.addInitScript(() => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('ruvia.v1', '{"app":"RUVIA","transactions":[oops'); sessionStorage.setItem('seeded', '1'); } });
    await startAt(page);
    const banner = page.getByRole('alert').filter({ hasText: "Saved data couldn't be read" });
    await expect(banner).toBeVisible();
    await expect(banner.getByRole('link', { name: 'Download the unreadable data' })).toHaveAttribute('download', 'ruvia-unreadable-data.txt');
    await addTx(page, { type: 'income', amount: '10', category: 'Gifts' }).catch(() => {});
    await expect(page.locator('.toast.warn')).toContainText('Not saved: the unreadable saved data is kept');
    expect(await ledgerRaw(page)).toBe('{"app":"RUVIA","transactions":[oops');
    await banner.getByRole('button', { name: 'Start fresh' }).click();
    await page.getByRole('dialog', { name: 'Start fresh?' }).getByRole('button', { name: 'Start fresh' }).click();
    await expect(banner).toBeHidden();
    expect(JSON.parse((await ledgerRaw(page)) || '{}')).toMatchObject({ app: 'RUVIA', transactions: [] });
  });

  test('a refused write is reported and never shown as saved', async ({ page }) => {
    await page.addInitScript(() => {
      const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k: string, v: string) { if (k === 'ruvia.v1') throw new DOMException('full', 'QuotaExceededError'); return set.call(this, k, v); };
    });
    await startAt(page);
    await addTx(page, { type: 'income', amount: '10', category: 'Gifts' }).catch(() => {});
    await expect(page.locator('.toast.warn')).toContainText('Money in of ₹10 added. Not saved: this browser refused to store it');
    await expect(page.getByRole('status').filter({ hasText: "Your latest changes aren't saved" })).toBeVisible();
    expect(await figures(page)).toEqual({ balance: '₹10', income: '₹10', expense: '₹0' }); // in memory for this visit
    expect(await ledgerRaw(page)).toBeNull();
  });

  test('blocked storage: the workspace still works for the visit and says so', async ({ page }) => {
    await page.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } }); });
    await startAt(page);
    await expect(page.getByText('Browser storage is unavailable')).toBeVisible();
    await addTx(page, { type: 'expense', amount: '5', category: 'Travel' }).catch(() => {});
    await expect(page.locator('.toast.warn')).toContainText('Not saved: browser storage is unavailable');
  });
});

test('date-based values move on at midnight without a reload', async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 11, 14, 23, 59, 0) });
  await page.goto('/app/savings');
  await page.getByRole('button', { name: 'Create a savings goal' }).click();
  const g = page.getByRole('dialog', { name: 'New savings goal' });
  await expect(g.locator(':focus')).toHaveCount(1); // initial focus (after 30 ms) has settled; filling sooner can race it (RUVIA-003, seen once in WebKit)
  await g.getByLabel('What are you saving for?').fill('Bike');
  await g.getByLabel('Target amount (₹)').fill('2500');
  await g.getByLabel('Target date').fill(day(25));
  await g.getByRole('button', { name: 'Save goal' }).click();
  const stats = page.getByTestId('goal-stats');
  await expect(stats).toContainText('25 days');
  await expect(stats).toContainText('₹100 / day');
  await page.clock.runFor(90_000); // 00:00:30 on 15 Dec
  await expect(stats).toContainText('24 days');
  await expect(stats).toContainText('₹105 / day'); // ₹2,500 ÷ 24 = 104.17 → ₹105
});

test.describe('phone and tablet layout', () => {
  for (const vp of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 768, height: 1024 }]) {
    test(`bottom bar, overflow and reachability at ${vp.width}px`, async ({ page }) => {
      await page.setViewportSize(vp);
      await startAt(page, '/app/savings'); // short page: empty ledger, no goal
      const bnav = page.getByRole('navigation', { name: 'Main' });
      if (vp.width <= 760) {
        await expect(bnav).toBeVisible();
        const box = await bnav.boundingBox();
        expect(Math.round((box?.y ?? 0) + (box?.height ?? 0))).toBe(vp.height); // at the screen edge, not under the content
      } else {
        await expect(bnav).toBeHidden();
        await expect(page.getByRole('complementary', { name: 'Workspace navigation' })).toBeVisible();
      }
      await page.goto('/app');
      await page.getByRole('button', { name: 'Load sample data' }).first().click();
      for (const path of ['/app', '/app/transactions', '/app/savings', '/app/insights', '/app/capture', '/app/settings']) {
        await page.goto(path);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        expect(await horizontalOverflow(page), path).toBeLessThanOrEqual(0);
      }
      await page.goto('/app/transactions');
      await expect(page.getByTestId('tx-count')).toHaveText('13 records, newest first'); // route chunk rendered (RUVIA-003 lazy routes)
      if (vp.width <= 760) {
        // Long page: the bar stays pinned while scrolling, and the last record can be scrolled clear of it.
        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
        const navTop = (await bnav.boundingBox())?.y ?? 0;
        expect(Math.round(navTop + ((await bnav.boundingBox())?.height ?? 0))).toBe(vp.height);
        const last = page.locator('.txlist .row').last();
        expect(((await last.boundingBox())?.y ?? 0) + ((await last.boundingBox())?.height ?? 0)).toBeLessThanOrEqual(navTop + 0.5);
        // Record actions are reachable from the list through the drawer.
        await last.click();
        const dr = page.getByRole('dialog', { name: 'Transaction' });
        await expect(dr.getByRole('button', { name: 'Edit' })).toBeInViewport();
        await expect(dr.getByRole('button', { name: 'Delete' })).toBeInViewport();
      }
      expect((await historyTitles(page)).length).toBe(13);
    });
  }
});

test('the landing demo never changes saved records', async ({ page }) => {
  await startAt(page);
  await addTx(page, { type: 'income', amount: '300', category: 'Gifts', note: 'Real record' });
  const before = await ledgerRaw(page);
  await page.goto('/#how');
  const panel = page.locator('#how-panel');
  await page.getByRole('tab', { name: /Record\./ }).click();
  await panel.getByRole('button', { name: /Pocket money/ }).click();
  await panel.getByRole('button', { name: /Bus fare/ }).click();
  await expect(panel.locator('.sum b')).toHaveText(['₹630', '₹1,000', '₹370']);
  expect(await ledgerRaw(page)).toBe(before);
  await page.goto('/app');
  expect(await figures(page)).toEqual({ balance: '₹300', income: '₹300', expense: '₹0' });
});

// RUVIA-002 fix: the V2.1 entrance animation rewrote the dialog's centring transform, leaving the desktop dialog
// half its height too low (Save fell below a 900 px screen). The dialog must end centred with Save on screen.
for (const path of ['/app', '/app/settings', '/app/transactions']) {
  test(`desktop dialog ends centred with its actions on screen (${path})`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await startAt(page, path);
    await page.getByRole('banner').getByRole('button', { name: 'Add transaction' }).click();
    const dlg = page.getByRole('dialog', { name: 'Add transaction' });
    await expect(dlg.getByLabel('Amount')).toBeFocused();
    await page.waitForTimeout(500); // entrance finished
    // Distance between the dialog's centre and the window's centre, at most half a pixel, as the earlier Math.round(…) === 0 allowed (WebKit rounds to -0).
    expect(Math.abs(await dlg.evaluate((el) => { const r = el.getBoundingClientRect(); return r.top + r.height / 2 - innerHeight / 2; }))).toBeLessThanOrEqual(0.5);
    await expect(dlg.getByRole('button', { name: 'Save transaction' })).toBeInViewport({ ratio: 1 });
  });
}

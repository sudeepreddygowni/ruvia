// RUVIA-005C: the sample-data lifecycle as a person meets it, in a real browser on the production build, through
// visible controls only. Storage is read to confirm what was saved; it is written only to simulate a failure.
// Covers the brief's §20 acceptance scenario on desktop and phone, and separate tests for Transactions, edited
// samples, CSV, backups, two tabs, a refused save and a stale Undo.
import { expect, test, type Browser, type Page } from '@playwright/test';
import { horizontalOverflow } from './helpers';
import { addTx, day, figures, goTo, legend, openRecord, startAt, VIEWPORTS } from './iaib.helpers';

const ledger = async (page: Page) => JSON.parse((await page.evaluate(() => localStorage.getItem('ruvia.v1'))) || 'null');
const notice = (page: Page) => page.getByTestId('sample-notice');
const decodeHref = async (page: Page, name: string) => {
  const href = await page.getByRole('link', { name }).getAttribute('href');
  return decodeURIComponent((href || '').replace(/^data:[^,]*,/, ''));
};

async function loadFromEmptyOverview(page: Page) {
  await page.getByRole('button', { name: 'Load sample data' }).first().click();
  await expect(page.getByRole('status').filter({ hasText: 'Loaded 13 fictional sample records and a sample goal.' })).toBeVisible();
}

async function removeViaNotice(page: Page, expectBody: string | RegExp, expectToast: string) {
  await notice(page).getByRole('button', { name: 'Remove sample data' }).click();
  const cf = page.getByRole('dialog', { name: 'Remove sample data?' });
  await expect(cf).toContainText(expectBody);
  await cf.getByRole('button', { name: 'Remove sample data' }).click();
  await expect(cf).toBeHidden();
  await expect(page.getByRole('status').filter({ hasText: expectToast })).toBeVisible();
}

async function personaliseGoal(page: Page, name: string) {
  await goTo(page, 'Savings Studio');
  await expect(page.locator('#gs-h')).toContainText('SAMPLE');
  await page.getByRole('button', { name: 'Edit goal' }).click();
  const g = page.getByRole('dialog', { name: 'Edit savings goal' });
  await expect(g).toContainText('If you change it, it becomes your own goal and is kept when you remove sample data.');
  await expect(g.locator(':focus')).toHaveCount(1);
  await g.getByLabel('What are you saving for?').fill(name);
  await g.getByRole('button', { name: 'Save goal' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Goal updated. It is now your own goal and stays when you remove sample data.' })).toBeVisible();
  await expect(page.locator('#gs-h')).toHaveText(name);
}

/** "Close and reopen the browser": a new browser context with only the saved site data carried over. */
async function reopen(browser: Browser, page: Page, viewport: { width: number; height: number }) {
  const state = await page.context().storageState();
  await page.context().close();
  const ctx = await browser.newContext({ storageState: state, viewport, baseURL: 'http://localhost:4173' });
  const next = await ctx.newPage();
  await startAt(next);
  return next;
}

for (const vp of VIEWPORTS) {
  test(`§20 acceptance scenario through the visible UI (${vp.name})`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: vp.viewport, baseURL: 'http://localhost:4173' });
    let page = await ctx.newPage();
    await startAt(page);
    // 1. Empty ledger: both starts offered, samples explained, nothing loaded on its own.
    await expect(page.getByRole('heading', { name: 'Your Rupee Path starts here' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add your first transaction' })).toBeVisible();
    await expect(page.locator('main')).toContainText('13 fictional sample records: they are labelled SAMPLE and “Remove sample data” takes them out again in one step.');
    await expect(notice(page)).toBeEmpty();
    expect(await ledger(page)).toBeNull();

    // 2. Load samples: 13 records, ₹4,500 in, ₹2,050 out, ₹2,450 balance; the notice says so.
    await loadFromEmptyOverview(page);
    expect(await figures(page)).toEqual({ balance: '₹2,450', income: '₹4,500', expense: '₹2,050' });
    await expect(notice(page)).toContainText('Sample data is active.');
    await expect(notice(page)).toContainText('Your totals include 13 fictional example records, labelled SAMPLE.');

    // 3. Own records on top: ₹1,000 in, ₹120 food, ₹80 travel → ₹3,250, and the notice states the mix.
    await addTx(page, { type: 'income', amount: '1000', category: 'Pocket money', note: 'My pocket money' });
    await addTx(page, { type: 'expense', amount: '120', category: 'Food and snacks', note: 'My lunch' });
    await addTx(page, { type: 'expense', amount: '80', category: 'Travel', note: 'My bus' });
    expect(await figures(page)).toEqual({ balance: '₹3,250', income: '₹5,500', expense: '₹2,250' });
    await expect(notice(page)).toContainText('Your totals include 13 fictional sample records and 3 records of your own.');

    // 4. Personalise the sample goal; it becomes the user's own.
    await personaliseGoal(page, 'My new cycle');
    expect((await ledger(page)).goal).toMatchObject({ name: 'My new cycle', source: 'user' });

    // 5. Refresh.
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await goTo(page, 'Overview');
    await expect(notice(page)).toContainText('3 records of your own');
    if (vp.name === 'mobile') expect(await horizontalOverflow(page)).toBe(0);

    // 6. Remove through the visible Overview action, with live counts.
    await removeViaNotice(page,
      '13 fictional sample transactions will be removed. Your 3 own transactions stay exactly as they are. Your savings goal “My new cycle” will be kept.',
      '13 sample transactions removed. Your 3 own transactions are unchanged. Your savings goal “My new cycle” is kept.');
    expect(await figures(page)).toEqual({ balance: '₹800', income: '₹1,000', expense: '₹200' });
    expect(await legend(page)).toEqual([['Food and snacks', '₹120', '60%'], ['Travel', '₹80', '40%']]);
    await expect(notice(page)).toBeEmpty();
    await expect(page.getByText('SAMPLE DATA', { exact: true })).toHaveCount(0);
    await expect(page.locator('#h-goal').locator('..').locator('..')).toContainText('My new cycle');
    const after = await ledger(page);
    expect(after.transactions.map((t: { note: string }) => t.note).sort()).toEqual(['My bus', 'My lunch', 'My pocket money']);
    expect(after.goal).toMatchObject({ name: 'My new cycle', source: 'user' });
    await goTo(page, 'Transactions');
    await expect(page.getByTestId('tx-count')).toHaveText('3 records, newest first');
    await expect(page.locator('main')).not.toContainText('SAMPLE');

    // 7. Close and reopen the browser: the same state.
    page = await reopen(browser, page, vp.viewport);
    expect(await ledger(page)).toEqual(after);
    expect(await figures(page)).toEqual({ balance: '₹800', income: '₹1,000', expense: '₹200' });

    // 8. Load the samples again: added alongside, the 3 records and the goal untouched.
    await goTo(page, 'Settings');
    await page.getByRole('button', { name: 'Load sample data' }).click();
    const add = page.getByRole('dialog', { name: 'Add sample records to your own?' });
    await expect(add).toContainText('You have 3 saved records.');
    await add.getByRole('button', { name: 'Add sample records' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Loaded 13 fictional sample records. Your goal was kept.' })).toBeVisible();
    const reloaded = await ledger(page);
    expect(reloaded.transactions).toHaveLength(16);
    expect(reloaded.goal).toEqual(after.goal);
    for (const t of after.transactions) expect(reloaded.transactions).toContainEqual(t);
    await expect(page.getByRole('button', { name: 'Load sample data' })).toBeDisabled(); // no second copy

    // 9. Remove again from Overview: exactly the same 3 records.
    await goTo(page, 'Overview');
    await removeViaNotice(page, 'Your 3 own transactions stay exactly as they are.', '13 sample transactions removed. Your 3 own transactions are unchanged.');
    expect(await ledger(page)).toMatchObject({ transactions: after.transactions, goal: after.goal });
    expect(await figures(page)).toEqual({ balance: '₹800', income: '₹1,000', expense: '₹200' });
    await page.context().close();
  });
}

test.describe('sample data in Transactions and Settings', () => {
  test('notice, own/sample views that never change totals, and removal from Transactions', async ({ page }) => {
    await startAt(page);
    await loadFromEmptyOverview(page);
    await addTx(page, { type: 'expense', amount: '50', category: 'Travel', note: 'My auto' });
    await goTo(page, 'Transactions');
    await expect(notice(page)).toContainText('13 fictional sample records and 1 record of your own');
    await notice(page).getByRole('button', { name: 'Show only my records' }).click();
    await expect(page.getByTestId('tx-count')).toContainText('Showing 1 of 14 records');
    await expect(page.getByRole('button', { name: 'Remove records filter' })).toBeVisible();
    await notice(page).getByRole('button', { name: 'Show only samples' }).click();
    await expect(page.getByTestId('tx-count')).toContainText('Showing 13 of 14 records');
    await expect(page.locator('main')).toContainText('Filters change this list only. Overview totals always include every record.');
    await goTo(page, 'Overview');
    expect(await figures(page)).toEqual({ balance: '₹2,400', income: '₹4,500', expense: '₹2,100' }); // all records
    await goTo(page, 'Transactions');
    await removeViaNotice(page, '13 fictional sample transactions will be removed. Your 1 own transaction stays exactly as it is.', '13 sample transactions removed. Your 1 own transaction is unchanged.');
    await expect(page.getByTestId('tx-count')).toHaveText('1 record, newest first'); // the samples-only view was cleared
  });

  test('Settings: load, remove, own export, full export and delete all are clearly different', async ({ page }) => {
    await startAt(page, '/app/settings');
    await expect(page.getByText('No sample data loaded. Your records are all your own.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Remove sample data' })).toBeDisabled();
    await page.getByRole('button', { name: 'Load sample data' }).click();
    await expect(page.getByText('Your totals include 13 fictional example records, labelled SAMPLE. Removing takes out only the samples; your own records and goal stay.')).toBeVisible();
    await expect(page.getByText('SAMPLE DATA', { exact: true })).toBeVisible();
    // The Help dialog's loader cannot add a second copy either.
    await page.getByRole('banner').getByRole('button', { name: 'Help' }).click();
    await page.getByRole('dialog', { name: 'How RUVIA works' }).getByRole('button', { name: 'Load sample data' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Sample data is already loaded.' })).toBeVisible();
    expect((await ledger(page)).transactions).toHaveLength(13);
    await expect(page.getByText('This is not the same as removing sample data.')).toBeVisible();
    await page.getByRole('button', { name: 'Remove sample data' }).click();
    await page.getByRole('dialog', { name: 'Remove sample data?' }).getByRole('button', { name: 'Cancel' }).click();
    expect((await ledger(page)).transactions).toHaveLength(13); // cancelled: unchanged
  });
});

test.describe('edited samples', () => {
  test('an edited sample stays a sample unless kept; "Keep as my own" from the editor and the drawer', async ({ page }) => {
    await startAt(page);
    await loadFromEmptyOverview(page);
    await goTo(page, 'Transactions');
    const openRow = (text: string) => openRecord(page, text);
    const drawer = page.getByRole('dialog', { name: 'Transaction' });

    // 1. Edited, not kept: still SAMPLE.
    await openRow('Pizza night share');
    await expect(drawer).toContainText('Fictional sample: it is removed with the sample data unless you keep it.');
    await drawer.getByRole('button', { name: 'Edit' }).click();
    let ed = page.getByRole('dialog', { name: 'Edit transaction' });
    await expect(ed).toContainText('Your changes keep it a sample, so it is removed with the sample data.');
    await ed.getByLabel('Amount').fill('300');
    await ed.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Changes saved. Totals, chart, goal and alerts updated. It is still a sample record.' })).toBeVisible();

    // 2. Edited and kept from the editor.
    await openRow('Movie with friends');
    await drawer.getByRole('button', { name: 'Edit' }).click();
    ed = page.getByRole('dialog', { name: 'Edit transaction' });
    const keep = ed.getByRole('button', { name: 'Keep as my own transaction' });
    await expect(keep).toHaveAttribute('aria-pressed', 'false');
    await keep.click();
    await expect(keep).toHaveAttribute('aria-pressed', 'true');
    await expect(ed).toContainText('It will become your own transaction and stay when you remove sample data.');
    await ed.getByLabel('Note (optional)').fill('My movie ticket');
    await ed.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'It is now your own transaction.' })).toBeVisible();

    // 3. Kept from the drawer, unchanged.
    await openRow('Monthly pocket money');
    await drawer.getByRole('button', { name: 'Keep as my own transaction' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Kept as your own transaction. It stays when you remove sample data.' })).toBeVisible();
    await expect(drawer).not.toContainText('SAMPLE');

    await page.reload();
    await expect(notice(page)).toContainText('11 fictional sample records and 2 records of your own');
    await removeViaNotice(page, '11 fictional sample transactions will be removed. Your 2 own transactions stay exactly as they are.', '11 sample transactions removed. Your 2 own transactions are unchanged.');
    const saved = await ledger(page);
    expect(saved.transactions.map((t: { note: string; source: string }) => [t.note, t.source]).sort()).toEqual([['Monthly pocket money', 'manual'], ['My movie ticket', 'manual']]);
  });
});

test.describe('CSV, backups, tabs and failures', () => {
  test('CSV: "my records" leaves samples out; the full export marks them and they come back unticked', async ({ page }) => {
    await startAt(page);
    await loadFromEmptyOverview(page);
    await addTx(page, { type: 'expense', amount: '70', category: 'Shopping', note: 'My pen set' });
    await goTo(page, 'Settings');
    expect((await decodeHref(page, 'Export my records')).split('\n')).toEqual(['date,type,category,amount,note', `${day(0)},expense,Shopping,70.00,My pen set`]);
    const all = await decodeHref(page, 'Export all, incl. samples');
    expect(all.split('\n')[0]).toBe('date,type,category,amount,note,source');
    expect(all.split('\n').filter((l) => l.endsWith(',sample'))).toHaveLength(13);
    await page.getByRole('button', { name: 'Delete all' }).click();
    await page.getByRole('dialog', { name: 'Delete all data?' }).getByRole('button', { name: 'Delete everything' }).click();
    await page.goto('/app/capture');
    await page.locator('input[type=file][accept=".csv,text/csv"]').setInputFiles({ name: 'all.csv', mimeType: 'text/csv', buffer: Buffer.from(all) });
    await expect(page.locator('.sumbar')).toContainText('ROWS14');
    await expect(page.locator('.sumbar')).toContainText('SELECTED1');
    await expect(page.locator('table.it')).toContainText('marked as a fictional sample in this export. Tick to import it as your own.');
    await page.getByRole('button', { name: 'Import 1 transaction' }).click();
    const saved = await ledger(page);
    expect(saved.transactions.map((t: { note: string; source: string }) => [t.note, t.source])).toEqual([['My pen set', 'csv']]);
  });

  test('backup of mixed data restores with ownership intact; removal afterwards keeps own records and goal', async ({ page }) => {
    await startAt(page);
    await loadFromEmptyOverview(page);
    await addTx(page, { type: 'income', amount: '300', category: 'Gifts', note: 'My gift' });
    await personaliseGoal(page, 'Cricket bat');
    await goTo(page, 'Settings');
    const backup = await decodeHref(page, 'Download');
    await page.getByRole('button', { name: 'Delete all' }).click();
    await page.getByRole('dialog', { name: 'Delete all data?' }).getByRole('button', { name: 'Delete everything' }).click();
    await page.locator('input[type=file][accept=".json,application/json"]').setInputFiles({ name: 'ruvia-backup.json', mimeType: 'application/json', buffer: Buffer.from(backup) });
    await page.getByRole('dialog', { name: 'Restore this backup?' }).getByRole('button', { name: 'Replace and restore' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Backup restored: 14 records.' })).toBeVisible();
    await goTo(page, 'Overview');
    await expect(notice(page)).toContainText('13 fictional sample records and 1 record of your own');
    await removeViaNotice(page, 'Your savings goal “Cricket bat” will be kept.', '13 sample transactions removed. Your 1 own transaction is unchanged.');
    expect(await ledger(page)).toMatchObject({ transactions: [{ note: 'My gift' }], goal: { name: 'Cricket bat', source: 'user' } });
  });

  test('two tabs: a record added in another tab after the dialog opened is kept, and the message counts it', async ({ context }) => {
    const a = await context.newPage();
    await startAt(a);
    await loadFromEmptyOverview(a);
    const b = await context.newPage();
    await startAt(b);
    await notice(a).getByRole('button', { name: 'Remove sample data' }).click();
    const cf = a.getByRole('dialog', { name: 'Remove sample data?' });
    await expect(cf).toContainText('You have no transactions of your own yet.');
    await addTx(b, { type: 'income', amount: '250', category: 'Gifts', note: 'Added in tab B' });
    await cf.getByRole('button', { name: 'Remove sample data' }).click();
    await expect(a.getByRole('status').filter({ hasText: '13 sample transactions removed. Your 1 own transaction is unchanged.' })).toBeVisible();
    expect((await ledger(a)).transactions.map((t: { note: string }) => t.note)).toEqual(['Added in tab B']);
    await expect(notice(b)).toBeEmpty(); // the other tab follows
    expect(await figures(b)).toEqual({ balance: '₹250', income: '₹250', expense: '₹0' });
  });

  test('stale Undo: a sample deleted in one tab is not brought back after another tab removed sample data', async ({ context }) => {
    const a = await context.newPage();
    await startAt(a);
    await loadFromEmptyOverview(a);
    await goTo(a, 'Transactions');
    const b = await context.newPage();
    await startAt(b);
    await (await openRecord(a, 'Pizza night share')).getByRole('button', { name: 'Delete' }).click();
    await a.getByRole('dialog', { name: 'Delete this transaction?' }).getByRole('button', { name: 'Delete' }).click();
    const undo = a.getByRole('button', { name: 'Undo' });
    await expect(undo).toBeVisible();
    await removeViaNotice(b, '12 fictional sample transactions will be removed.', '12 sample transactions removed.');
    await undo.click();
    await expect(a.getByRole('status').filter({ hasText: 'Not restored: sample data was removed after this sample record was deleted.' })).toBeVisible();
    expect((await ledger(a)).transactions).toEqual([]);
  });

  test('a refused save during removal is reported, never claimed, and nothing is lost on reload', async ({ page }) => {
    await startAt(page);
    await loadFromEmptyOverview(page);
    await addTx(page, { type: 'expense', amount: '40', category: 'Travel', note: 'Mine' });
    const before = await ledger(page);
    await page.evaluate(() => {
      const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k: string, v: string) { if (k === 'ruvia.v1') throw new DOMException('full', 'QuotaExceededError'); return set.call(this, k, v); };
    });
    await notice(page).getByRole('button', { name: 'Remove sample data' }).click();
    await page.getByRole('dialog', { name: 'Remove sample data?' }).getByRole('button', { name: 'Remove sample data' }).click();
    await expect(page.locator('.toast.warn')).toContainText('13 sample transactions removed. Your 1 own transaction is unchanged. The unchanged sample goal “Wireless headphones” was removed too. Not saved: this browser refused to store it');
    await expect(page.getByRole('status').filter({ hasText: "Your latest changes aren't saved" })).toBeVisible();
    expect(await ledger(page)).toEqual(before); // storage still has the samples and the record
    await page.reload();
    await expect(notice(page)).toContainText('13 fictional sample records and 1 record of your own');
  });
});

// §18: the sample-management journey at every width in both themes (Chrome emulation, not physical devices).
// With RUVIA_CAPTURE=1 the "after" screenshots for the RUVIA-005C report are written to docs/engineering/ruvia-005c/after.
const WIDTHS = [
  { name: '320', viewport: { width: 320, height: 568 } },
  { name: '390', viewport: { width: 390, height: 844 } },
  { name: '430', viewport: { width: 430, height: 932 } },
  { name: 'tablet', viewport: { width: 768, height: 1024 } },
  { name: 'desktop', viewport: { width: 1440, height: 900 } },
] as const;
for (const w of WIDTHS) {
  for (const theme of ['light', 'dark'] as const) {
    test(`reachable, readable and keyboard-safe at ${w.name} · ${theme}`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: w.viewport, baseURL: 'http://localhost:4173', colorScheme: theme });
      const page = await ctx.newPage();
      // Theme preference is set the way the theme button saves it; the ledger itself is only written through the UI.
      await page.addInitScript((t) => { if (!localStorage.getItem('ruvia.theme')) localStorage.setItem('ruvia.theme', t); }, theme);
      const shot = async (name: string) => { if (process.env.RUVIA_CAPTURE) await page.screenshot({ path: `docs/engineering/ruvia-005c/after/${name}-${w.name}-${theme}.png`, animations: 'disabled' }); };
      await startAt(page);
      await loadFromEmptyOverview(page);
      await addTx(page, { type: 'expense', amount: '45', category: 'Food and snacks', note: 'My samosa' });
      const remove = notice(page).getByRole('button', { name: 'Remove sample data' });
      await remove.scrollIntoViewIfNeeded();
      await expect(remove).toBeInViewport();
      expect(await horizontalOverflow(page)).toBe(0);
      await page.waitForTimeout(700); // count-up finished, for the screenshot
      await shot('01-overview-sample-notice');

      await goTo(page, 'Transactions');
      await expect(notice(page)).toContainText('13 fictional sample records and 1 record of your own');
      const list = (w.viewport.width <= 760 ? page.locator('.txlist') : page.locator('table.t')).filter({ visible: true });
      await expect(list.getByText('SAMPLE', { exact: true }).first()).toBeVisible();
      expect(await horizontalOverflow(page)).toBe(0);
      await shot('02-transactions-labels');

      // Settings: the longer action labels must not squeeze a row's description into a narrow column (found at 320 px).
      await goTo(page, 'Settings');
      const row = page.locator('.sr').filter({ hasText: 'Removing takes out only the samples' });
      expect((await row.locator('p').boundingBox())!.width).toBeGreaterThanOrEqual(Math.min(240, w.viewport.width - 80));
      await expect(row.getByRole('button', { name: 'Remove sample data' })).toBeVisible();
      expect(await horizontalOverflow(page)).toBe(0);
      await goTo(page, 'Overview');

      // Keyboard only: focus the action, open with Enter, Cancel has initial focus, Tab to the action, Enter.
      await remove.focus();
      await page.keyboard.press('Enter');
      const cf = page.getByRole('dialog', { name: 'Remove sample data?' });
      await expect(cf.getByRole('button', { name: 'Cancel' })).toBeFocused();
      for (const b of ['Cancel', 'Remove sample data']) await expect(cf.getByRole('button', { name: b })).toBeInViewport({ ratio: 1 });
      expect((await cf.boundingBox())!.width).toBeLessThanOrEqual(w.viewport.width);
      await page.waitForTimeout(400);
      await shot('03-remove-confirmation');
      // Safari (WebKit) moves Tab through text fields and links only by default; Option+Tab reaches every control.
      await page.keyboard.press(browser.browserType().name() === 'webkit' ? 'Alt+Tab' : 'Tab');
      await expect(cf.getByRole('button', { name: 'Remove sample data' })).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(page.getByRole('status').filter({ hasText: '13 sample transactions removed. Your 1 own transaction is unchanged.' })).toBeVisible();
      await expect(page.locator('#rv-main')).toBeFocused(); // not lost on <body>
      expect(await figures(page)).toEqual({ balance: '−₹45', income: '₹0', expense: '₹45' });
      await page.waitForTimeout(700);
      await shot('04-after-removal');
      await ctx.close();
    });
  }
}

// §17: a part of RUVIA whose code was not downloaded before the connection dropped. RUVIA does not claim offline
// support; it explains what happened instead of showing the router's developer error page.
test.describe('connection lost before a screen was downloaded', () => {
  test('the workspace itself cannot load: a plain explanation with Try again', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.route(/\/assets\/(WorkspaceLayout|WorkspaceScreens)-[^/]+\.js$/, (r) => r.abort('internetdisconnected'));
    await page.getByRole('link', { name: 'Open RUVIA' }).first().click();
    const alert = page.getByRole('alert');
    await expect(alert).toContainText('This screen could not be loaded');
    await expect(alert).toContainText('Your saved records stay in this browser. Reconnect, then try again.');
    await expect(page.locator('body')).not.toContainText(/Unexpected Application Error|Hey developer/);
    await page.unroute(/\/assets\/(WorkspaceLayout|WorkspaceScreens)-[^/]+\.js$/);
    await alert.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your overview');
  });

  test('only the screens cannot load: navigation stays usable around the explanation', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.route(/\/assets\/WorkspaceScreens-[^/]+\.js$/, (r) => r.abort('internetdisconnected'));
    await page.getByRole('link', { name: 'Open RUVIA' }).first().click();
    await expect(page.getByRole('alert')).toContainText('This screen could not be loaded');
    await expect(page.getByRole('complementary', { name: 'Workspace navigation' })).toBeVisible();
    await expect(page.getByRole('banner').getByRole('button', { name: 'Add transaction' })).toBeVisible();
  });
});

// §07 / backward compatibility: data saved by the published version (before RUVIA-005C recorded goal ownership).
// The saved state is placed in storage once, as that version wrote it; everything after goes through the UI.
test('data saved before RUVIA-005C: loads unchanged, samples removable, the old goal is kept and the reason given', async ({ page }) => {
  const stamp = 1765500000000;
  const old = {
    app: 'RUVIA', version: 1, savedAt: '2026-12-10T10:00:00.000Z',
    transactions: [
      { id: 's' + stamp + '_0', date: day(-3), type: 'income', category: 'Pocket money', amountPaise: 150000, note: 'Monthly pocket money', source: 'sample', created: stamp },
      { id: 's' + stamp + '_1', date: day(-2), type: 'expense', category: 'Travel', amountPaise: 16000, note: 'Bus pass top-up', source: 'sample', created: stamp + 1 },
      { id: 'm1', date: day(-1), type: 'expense', category: 'Food and snacks', amountPaise: 9000, note: 'My dosa', source: 'manual', created: stamp + 5 },
    ],
    goal: { id: 'g' + stamp, name: 'Wireless headphones', targetPaise: 500000, targetDate: day(20) },
  };
  await page.addInitScript((raw) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('ruvia.v1', raw); sessionStorage.setItem('seeded', '1'); } }, JSON.stringify(old));
  await startAt(page);
  expect(await figures(page)).toEqual({ balance: '₹1,250', income: '₹1,500', expense: '₹250' });
  await expect(notice(page)).toContainText('Your totals include 2 fictional sample records and 1 record of your own.');
  await expect(page.locator('#h-goal').locator('..').locator('..')).not.toContainText('SAMPLE'); // not assumed to be a sample
  await removeViaNotice(page, 'Your goal “Wireless headphones” will be kept: it was set before RUVIA labelled sample goals, so it is treated as yours. Remove it in Savings Studio if you don’t want it.',
    '2 sample transactions removed. Your 1 own transaction is unchanged. Your goal “Wireless headphones” was kept');
  const saved = await ledger(page);
  expect(saved.transactions).toEqual([old.transactions[2]]);
  expect(saved.goal).toEqual(old.goal); // unchanged, no owner added behind the user's back
});

// IAIB mandatory features F1–F6, verified in a real browser against the production build, on a desktop
// (1440×900) and a phone (390×844) viewport. Every step uses visible controls; nothing writes to storage
// directly. "Today" is fixed at 14 Dec 2026, 10:00 local time.
import { expect, test } from '@playwright/test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { VIEWPORTS, addButton, addScenarioA, addTx, day, figures, fillTx, goTo, historyTitles, legend, openRecord, startAt } from './iaib.helpers';

for (const vp of VIEWPORTS) {
  test.describe(`IAIB F1–F6 · ${vp.name}`, () => {
    test.use({ viewport: vp.viewport });

    test('F1 · add income and expense with a validated entry', async ({ page }) => {
      await startAt(page);
      await addTx(page, { type: 'income', amount: '500', category: 'Pocket money', date: day(-1), note: 'Weekly pocket money' });
      await expect(page.getByRole('status').filter({ hasText: 'Money in of ₹500 added.' })).toBeVisible();
      await addTx(page, { type: 'expense', amount: '120.50', category: 'Food and snacks', note: 'Canteen lunch' });
      await expect(page.getByRole('status').filter({ hasText: 'Money out of ₹120.50 added.' })).toBeVisible();
      expect(await figures(page)).toEqual({ balance: '₹379.50', income: '₹500', expense: '₹120.50' });
      // The default date is today's local date.
      await addButton(page).click();
      await expect(page.getByRole('dialog', { name: 'Add transaction' }).getByLabel('Date')).toHaveValue('2026-12-14');
    });

    test('F1 · invalid entries are rejected, values kept, nothing saved', async ({ page }) => {
      await startAt(page);
      await addButton(page).click();
      const dlg = page.getByRole('dialog', { name: 'Add transaction' });
      const save = dlg.getByRole('button', { name: 'Save transaction' });
      const amountErr = dlg.locator('#tx-amt-err');
      await save.click();
      await expect(amountErr).toHaveText('Enter an amount.');
      await expect(dlg.getByText('Choose a category.')).toBeVisible();
      await expect(dlg.getByRole('alert')).toHaveText('Please fix 2 fields below before saving.');
      for (const [value, msg] of [['0', 'Amount must be more than ₹0.'], ['-50', 'Amount must be positive. Choose Money in or Money out instead of a minus sign.'], ['12abc', 'Use numbers only, like 150 or 150.50.'], ['9.999', 'Use at most two decimal places.'], ['2000000', 'That amount is beyond the supported range (up to ₹10,00,000).']]) {
        await dlg.getByLabel('Amount').fill(value);
        await dlg.getByLabel('Amount').press('Enter'); // keyboard submission through the form
        await expect(amountErr).toHaveText(msg);
        await expect(dlg.getByLabel('Amount')).toHaveValue(value);
        await expect(dlg.getByLabel('Amount')).toHaveAttribute('aria-invalid', 'true');
      }
      await fillTx(dlg, { type: 'expense', amount: '50', category: 'Travel', date: day(1) });
      await save.click();
      await expect(dlg.locator('#tx-date-err')).toHaveText('Completed transactions cannot be in the future.');
      // Switching to Money in clears an expense category that no longer fits.
      await dlg.getByRole('radio', { name: 'Money in' }).check();
      await expect(dlg.getByRole('radio', { name: 'Travel' })).toHaveCount(0);
      await expect(dlg.getByRole('radio', { name: 'Gifts' })).not.toBeChecked();
      expect(await page.evaluate(() => localStorage.getItem('ruvia.v1'))).toBeNull();
      // Saves once even when the form is submitted twice in the same moment (double Enter / double click).
      await fillTx(dlg, { type: 'income', amount: '75', category: 'Gifts', date: day(0) });
      await dlg.locator('form').evaluate((f: HTMLFormElement) => { f.requestSubmit(); f.requestSubmit(); });
      await expect(dlg).toBeHidden();
      expect(await page.evaluate(() => JSON.parse(localStorage.getItem('ruvia.v1') || '{}').transactions.length)).toBe(1);
    });

    test('F2 · history newest first, kept after refresh', async ({ page }) => {
      await startAt(page);
      await addTx(page, { type: 'expense', amount: '30', category: 'Travel', date: day(-3), note: 'Oldest auto' });
      await addTx(page, { type: 'expense', amount: '40', category: 'Travel', date: day(-1), note: 'Newest auto' });
      await addTx(page, { type: 'expense', amount: '50', category: 'Travel', date: day(-2), note: 'Middle auto' });
      await addTx(page, { type: 'income', amount: '10', category: 'Gifts', date: day(-1), note: 'Same day, added later' });
      await goTo(page, 'Transactions');
      const expected = ['Same day, added later', 'Newest auto', 'Middle auto', 'Oldest auto'];
      expect(await historyTitles(page)).toEqual(expected);
      await expect(page.getByTestId('tx-count')).toHaveText('4 records, newest first');
      await page.reload();
      // RUVIA-005D: wait for the screen before reading it (over the internet its code arrives after the reload).
      await expect(page.getByTestId('tx-count')).toHaveText('4 records, newest first');
      expect(await historyTitles(page)).toEqual(expected);
      const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('ruvia.v1') || 'null'));
      expect(Object.keys(saved)).toEqual(['app', 'version', 'savedAt', 'transactions', 'goal']);
      expect(saved.app).toBe('RUVIA');
      expect(saved.transactions).toHaveLength(4);
    });

    test('F2 · records survive closing and reopening the browser', async ({ baseURL, browserName, playwright }, info) => {
      // Same engine as the project under test (Chrome, Firefox or WebKit); the Chrome project uses the installed Chrome.
      const engine = playwright[browserName];
      const channel = info.project.use.channel;
      const dir = mkdtempSync(join(tmpdir(), 'ruvia-f2-'));
      try {
        let ctx = await engine.launchPersistentContext(dir, { channel, viewport: vp.viewport, baseURL });
        let page = ctx.pages()[0] || await ctx.newPage();
        await startAt(page);
        await addTx(page, { type: 'income', amount: '250', category: 'Rewards', date: day(-1), note: 'Quiz prize' });
        await addTx(page, { type: 'expense', amount: '60', category: 'Food and snacks', note: 'Samosa' });
        await ctx.close(); // the whole browser closes

        ctx = await engine.launchPersistentContext(dir, { channel, viewport: vp.viewport, baseURL });
        page = ctx.pages()[0] || await ctx.newPage();
        await startAt(page, '/app/transactions');
        expect(await historyTitles(page)).toEqual(['Samosa', 'Quiz prize']);
        await goTo(page, 'Overview');
        expect(await figures(page)).toEqual({ balance: '₹190', income: '₹250', expense: '₹60' });
        await ctx.close();
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    });

    test('F3 · edit and delete a record, totals and chart follow, undo restores it', async ({ page }) => {
      await startAt(page);
      await addScenarioA(page);
      await addTx(page, { type: 'expense', amount: '100', category: 'Food and snacks', note: 'Samosa' });
      expect(await figures(page)).toEqual({ balance: '₹2,350', income: '₹4,500', expense: '₹2,150' });

      await goTo(page, 'Transactions');
      let dr = await openRecord(page, 'Samosa');
      await dr.getByRole('button', { name: 'Edit' }).click();
      const dlg = page.getByRole('dialog', { name: 'Edit transaction' });
      await expect(dlg.getByLabel('Amount')).toHaveValue('100');
      await expect(dlg.getByRole('radio', { name: 'Food and snacks' })).toBeChecked();
      await expect(dlg.getByLabel('Note (optional)')).toHaveValue('Samosa');
      await dlg.getByLabel('Amount').fill('150');
      await dlg.getByRole('button', { name: 'Save changes' }).click();
      await expect(page.getByRole('status').filter({ hasText: 'Changes saved.' })).toBeVisible();
      await expect(page.getByTestId('tx-count')).toHaveText('6 records, newest first'); // edited, not duplicated

      await goTo(page, 'Overview');
      expect(await figures(page)).toEqual({ balance: '₹2,300', income: '₹4,500', expense: '₹2,200' });
      expect((await legend(page))[0]).toEqual(['Food and snacks', '₹970', '44%']);

      await goTo(page, 'Transactions');
      dr = await openRecord(page, 'Samosa');
      await dr.getByRole('button', { name: 'Delete' }).click();
      const cf = page.getByRole('dialog', { name: 'Delete this transaction?' });
      await expect(cf).toContainText('Samosa · ₹150.00');
      await cf.getByRole('button', { name: 'Delete' }).click();
      const toast = page.getByRole('status').filter({ hasText: 'Transaction deleted.' });
      await expect(toast).toBeVisible();
      await expect(page.getByTestId('tx-count')).toHaveText('5 records, newest first');
      await toast.getByRole('button', { name: 'Undo' }).click();
      await expect(page.getByRole('status').filter({ hasText: 'Transaction restored.' })).toBeVisible();
      await expect(page.getByTestId('tx-count')).toHaveText('6 records, newest first');
      await goTo(page, 'Overview');
      expect(await figures(page)).toEqual({ balance: '₹2,300', income: '₹4,500', expense: '₹2,200' });

      // Delete again without undo: scenario A figures and chart return, and stay after a reload.
      await goTo(page, 'Transactions');
      dr = await openRecord(page, 'Samosa');
      await dr.getByRole('button', { name: 'Delete' }).click();
      await page.getByRole('dialog', { name: 'Delete this transaction?' }).getByRole('button', { name: 'Delete' }).click();
      await goTo(page, 'Overview');
      await page.reload();
      expect(await figures(page)).toEqual({ balance: '₹2,450', income: '₹4,500', expense: '₹2,050' });
      expect((await legend(page)).map((l) => l[2])).toEqual(['40%', '30%', '20%', '10%']);
    });

    test('F4 · search, category, type and date filters, clear, empty result', async ({ page }) => {
      await startAt(page);
      await page.getByRole('button', { name: 'Load sample data' }).first().click();
      await expect(page.getByRole('status').filter({ hasText: 'Loaded 13 fictional sample records' })).toBeVisible();
      await goTo(page, 'Transactions');
      const count = page.getByTestId('tx-count');
      await expect(count).toHaveText('13 records, newest first');

      await page.getByRole('searchbox', { name: 'Search' }).fill('pizza');
      await expect(count).toHaveText('Showing 1 of 13 records');
      expect(await historyTitles(page)).toEqual(['Pizza night share']);
      await page.getByRole('searchbox', { name: 'Search' }).fill('travel'); // category words are searched too
      await expect(count).toHaveText('Showing 2 of 13 records');
      await page.getByRole('searchbox', { name: 'Search' }).fill('');

      await page.getByLabel('Category', { exact: true }).selectOption('Food and snacks');
      await expect(count).toHaveText('Showing 4 of 13 records');
      await expect(page.getByRole('button', { name: 'Remove category filter: Food and snacks' })).toBeVisible();
      await page.getByRole('button', { name: 'Remove category filter: Food and snacks' }).click();
      await expect(count).toHaveText('13 records, newest first');

      await page.getByRole('button', { name: 'Money in', exact: true }).click();
      await expect(count).toHaveText('Showing 4 of 13 records');
      await page.getByLabel('Date', { exact: true }).selectOption('7d');
      await expect(count).toHaveText('Showing 1 of 13 records');
      expect(await historyTitles(page)).toEqual(['Mid-month pocket money']);

      await page.getByRole('button', { name: 'Clear filters' }).first().click();
      await expect(count).toHaveText('13 records, newest first');

      await page.getByLabel('Date', { exact: true }).selectOption('custom');
      await page.getByLabel('From', { exact: true }).fill(day(-13));
      await page.getByLabel('To', { exact: true }).fill(day(-8));
      await expect(count).toHaveText('Showing 5 of 13 records');
      await page.getByLabel('From', { exact: true }).fill(day(-2));
      await expect(page.getByRole('heading', { name: 'The start date is after the end date' })).toBeVisible();

      await page.getByRole('button', { name: 'Clear filters' }).first().click();
      await page.getByRole('searchbox', { name: 'Search' }).fill('no such thing');
      await expect(page.getByRole('heading', { name: 'Nothing matches “no such thing”' })).toBeVisible();
      // Filters never change the totals.
      await goTo(page, 'Overview');
      expect(await figures(page)).toEqual({ balance: '₹2,450', income: '₹4,500', expense: '₹2,050' });
      // A category chosen on Overview opens a filtered history.
      await page.locator('.legend').getByRole('button', { name: /^Travel ₹/ }).click();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Transactions');
      await expect(count).toHaveText('Showing 2 of 13 records');
    });

    test('F5 · dashboard totals, category chart and a dated goal with progress', async ({ page }) => {
      await startAt(page);
      await addScenarioA(page);
      expect(await figures(page)).toEqual({ balance: '₹2,450', income: '₹4,500', expense: '₹2,050' });
      expect(await legend(page)).toEqual([['Food and snacks', '₹820', '40%'], ['Entertainment', '₹615', '30%'], ['Travel', '₹410', '20%'], ['Other expenses', '₹205', '10%']]);
      await expect(page.getByRole('img', { name: /^Spending by category: Food and snacks ₹820 \(40%\)/ })).toBeAttached();

      await page.getByRole('button', { name: 'Set a goal' }).click();
      const dlg = page.getByRole('dialog', { name: 'New savings goal' });
      await expect(dlg.locator(':focus')).toHaveCount(1); // initial focus (after 30 ms) has settled; filling sooner can race it (RUVIA-003, seen once in WebKit)
      await dlg.getByLabel('What are you saving for?').fill('Wireless headphones');
      await dlg.getByLabel('Target amount (₹)').fill('5000');
      await dlg.getByLabel('Target date').fill(day(-1));
      await dlg.getByRole('button', { name: 'Save goal' }).click();
      await expect(dlg.getByText('Choose today or a later date.')).toBeVisible();
      await dlg.getByLabel('Target date').fill(day(25));
      await dlg.getByRole('button', { name: 'Save goal' }).click();
      await expect(page.getByRole('status').filter({ hasText: 'Goal created.' })).toBeVisible();

      await expect(page.getByTestId('goal-pct')).toHaveText('49%');
      await expect(page.getByText('Target ₹5,000 · by 8 Jan 2027')).toBeVisible();
      await expect(page.getByRole('progressbar', { name: 'Savings goal progress' })).toHaveAttribute('aria-valuenow', '49');
      await goTo(page, 'Savings Studio');
      const stats = page.getByTestId('goal-stats');
      for (const s of ['₹5,000', '₹2,450', '49%', '₹2,550', '25 days', '₹102 / day']) await expect(stats).toContainText(s);
    });

    test('F6 · smart alerts follow transactions and the goal date', async ({ page }) => {
      await startAt(page);
      await addScenarioA(page);
      await page.getByRole('button', { name: 'Set a goal' }).click();
      const g = page.getByRole('dialog', { name: 'New savings goal' });
      await expect(g.locator(':focus')).toHaveCount(1); // initial focus (after 30 ms) has settled; filling sooner can race it (RUVIA-003, seen once in WebKit)
      await g.getByLabel('What are you saving for?').fill('Wireless headphones');
      await g.getByLabel('Target amount (₹)').fill('5000');
      await g.getByLabel('Target date').fill(day(25));
      await g.getByRole('button', { name: 'Save goal' }).click();

      const alerts = page.getByTestId('alerts');
      await expect(alerts).toContainText('Food and snacks represent 40% of your recorded spending.');
      await expect(alerts).toContainText('With 25 days remaining, reaching your goal requires another ₹102 per day.');

      await addTx(page, { type: 'expense', amount: '100', category: 'Food and snacks', note: 'Samosa' });
      await expect(alerts).toContainText('Food and snacks represent 43% of your recorded spending.');
      await expect(alerts).toContainText('requires another ₹106 per day.');

      await goTo(page, 'Transactions');
      const dr = await openRecord(page, 'Samosa');
      await dr.getByRole('button', { name: 'Edit' }).click();
      const e = page.getByRole('dialog', { name: 'Edit transaction' });
      await e.getByLabel('Amount').fill('150');
      await e.getByRole('button', { name: 'Save changes' }).click();
      await goTo(page, 'Insights');
      await expect(page.getByTestId('insight-share')).toContainText('Food and snacks account for 44% of your recorded expenses.');
      await expect(page.getByTestId('insight-share')).toContainText('₹970.00 ÷ ₹2,200.00 × 100 = 44.1%');
      await expect(page.getByTestId('insight-daily')).toContainText('Saving ₹108 per day for the next 25 days');
      await expect(page.getByTestId('insight-daily')).toContainText('₹2,700.00 ÷ 25 days = ₹108.00 → ₹108 per day');

      await goTo(page, 'Savings Studio');
      await page.getByRole('button', { name: 'Edit goal' }).click();
      const ge = page.getByRole('dialog', { name: 'Edit savings goal' });
      await expect(ge.locator(':focus')).toHaveCount(1); // initial focus (after 30 ms) has settled; filling sooner can race it (RUVIA-003, seen once in WebKit)
      await ge.getByLabel('Target date').fill(day(50));
      await ge.getByRole('button', { name: 'Save goal' }).click();
      await expect(page.getByRole('status').filter({ hasText: 'Goal updated.' })).toBeVisible();
      await goTo(page, 'Overview');
      await expect(alerts).toContainText('With 50 days remaining, reaching your goal requires another ₹54 per day.'); // ₹2,700 ÷ 50
    });
  });
}

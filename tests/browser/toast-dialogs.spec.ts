// RUVIA-005D: a notification must never cover a dialog's fields, buttons or text on a phone, including a dialog
// opened straight after saving or deleting, and Undo must keep working. Chrome emulation at 320 / 390 / 430 px.
import { expect, test, type Locator } from '@playwright/test';
import { addButton, addTx, openRecord, startAt } from './iaib.helpers';

/**
 * Parts of the open dialog that something else is drawn over. For each field, button, label and text block, the
 * centre of its *visible* part (clipped to the window and to the sheet, which scrolls inside on short screens) must
 * belong to the dialog itself. Parts scrolled out of the sheet's view are skipped: nothing can cover what is not shown.
 */
async function covered(dlg: Locator): Promise<string[]> {
  await dlg.page().waitForTimeout(400); // the sheet's entrance (0.26 s) has finished
  return dlg.evaluate((d) => {
    const parts = Array.from(d.querySelectorAll<HTMLElement>('input, select, textarea, button, label, p, h2, .banner'));
    const box = d.getBoundingClientRect();
    const out: string[] = [];
    for (const el of parts) {
      const r = el.getBoundingClientRect();
      const top = Math.max(r.top, box.top, 0), bottom = Math.min(r.bottom, box.bottom, innerHeight);
      const left = Math.max(r.left, box.left, 0), right = Math.min(r.right, box.right, innerWidth);
      if (bottom - top < 1 || right - left < 1) continue; // not visible (scrolled out, or a visually hidden radio)
      const hit = document.elementFromPoint((left + right) / 2, (top + bottom) / 2);
      if (!hit || !d.contains(hit)) out.push((el.id || el.textContent || el.getAttribute('aria-label') || el.tagName).trim().slice(0, 40) + ' ← ' + (hit ? hit.className || hit.tagName : 'nothing'));
    }
    return out;
  });
}

const WIDTHS = [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 430, height: 932 }];
for (const vp of WIDTHS) {
  for (const theme of ['light', 'dark'] as const) {
    test(`notifications never cover a dialog · ${vp.width}px · ${theme}`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: vp, colorScheme: theme, baseURL: test.info().project.use.baseURL });
      const page = await ctx.newPage();
      await page.addInitScript((t) => { if (!localStorage.getItem('ruvia.theme')) localStorage.setItem('ruvia.theme', t); }, theme);
      await startAt(page);

      // 1. Save, then open "Add transaction" again at once: the "added" message is still showing.
      await addTx(page, { type: 'expense', amount: '60', category: 'Travel', note: 'Bus ticket' });
      const toast = page.locator('.toast');
      await expect(toast).toContainText('Money out of ₹60 added.');
      await addButton(page).click();
      const add = page.getByRole('dialog', { name: 'Add transaction' });
      await expect(add.getByLabel('Amount')).toBeFocused();
      expect(await covered(add)).toEqual([]);
      await expect(toast).toHaveCount(1); // kept, not thrown away
      await add.getByRole('button', { name: 'Cancel' }).click();
      await expect(toast).toBeVisible(); // back in front once the dialog closes

      // 2. Delete (message with Undo), then open a dialog at once; Undo still works afterwards.
      await addTx(page, { type: 'income', amount: '200', category: 'Gifts', note: 'Gift from aunt' });
      await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Activity' }).click();
      const dr = await openRecord(page, 'Bus ticket');
      await dr.getByRole('button', { name: 'Delete' }).click();
      await page.getByRole('dialog', { name: 'Delete this transaction?' }).getByRole('button', { name: 'Delete' }).click();
      await expect(toast).toContainText('Transaction deleted.');
      await addButton(page).click();
      const add2 = page.getByRole('dialog', { name: 'Add transaction' });
      await expect(add2.getByLabel('Amount')).toBeFocused();
      expect(await covered(add2)).toEqual([]);
      await page.waitForTimeout(6500); // longer than the message's usual 6 s: it waits while a dialog is open
      await page.keyboard.press('Escape');
      const undo = toast.getByRole('button', { name: 'Undo' });
      await expect(undo).toBeVisible();
      await undo.click();
      await expect(page.getByRole('status').filter({ hasText: 'Transaction restored.' })).toBeVisible();
      await expect(page.locator('.txlist')).toContainText('Bus ticket');

      // 3. A confirmation opened while a message shows (the case seen at 320 px in RUVIA-005C).
      await openRecord(page, 'Gift from aunt').then((d) => d.getByRole('button', { name: 'Delete' }).click());
      const cf = page.getByRole('dialog', { name: 'Delete this transaction?' });
      expect(await covered(cf)).toEqual([]);
      if (process.env.RUVIA_CAPTURE) await page.screenshot({ path: `docs/engineering/ruvia-005c/after/05-dialog-with-message-${vp.width}-${theme}.png`, animations: 'disabled' });
      await cf.getByRole('button', { name: 'Cancel' }).click();
      await ctx.close();
    });
  }
}

test('desktop: a message shown with a dialog open keeps its place and still times out after the dialog closes', async ({ page }) => {
  await startAt(page);
  await addTx(page, { type: 'expense', amount: '15', category: 'Food and snacks', note: 'Tea' });
  await addButton(page).click();
  const add = page.getByRole('dialog', { name: 'Add transaction' });
  expect(await covered(add)).toEqual([]);
  await add.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.locator('.toast')).toBeVisible();
  await page.waitForTimeout(6500);
  await expect(page.locator('.toast')).toHaveCount(0);
});

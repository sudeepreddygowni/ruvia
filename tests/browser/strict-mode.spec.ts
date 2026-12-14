// React Strict Mode (development build) mounts, unmounts and remounts effects. Lightfall must end with
// exactly one render loop, and the GSAP intro must finish with the content fully visible.
import { expect, test } from '@playwright/test';
import { drawsPerFrame, instrumentWebGL, webglRenderer } from './helpers';

test.use({ baseURL: 'http://localhost:5174' });

test('dev server (Strict Mode): one Lightfall loop and a completed intro', async ({ page }) => {
  await instrumentWebGL(page);
  await page.goto('/');
  test.skip((await webglRenderer(page)) === 'no WebGL2', 'No WebGL2');
  await expect(page.locator('.hero-lf')).toHaveAttribute('data-lightfall', 'webgl2');
  await page.waitForTimeout(3500);
  const m = await drawsPerFrame(page);
  expect(m.perFrame).toBeGreaterThan(10);
  expect(m.perFrame).toBeLessThan(18);
  // Strict Mode mounted twice on the same canvas; the first instance was destroyed.
  expect(await page.evaluate(() => (window as unknown as { __gl2: number }).__gl2)).toBe(2);
  for (const sel of ['.top', '.hero .sub', '.hero .act']) {
    expect(await page.locator(sel).evaluate((el) => getComputedStyle(el).opacity), sel).toBe('1');
  }
});

// RUVIA-002: under Strict Mode the workspace store, storage listener, date timer, counters and dialog effects
// mount twice. One add must still save exactly one record, counters must end on the final value, and the
// dialog must close and hand focus back.
test('dev server (Strict Mode): one add saves one record and the workspace stays consistent', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/app');
  const add = page.getByRole('banner').getByRole('button', { name: 'Add transaction' });
  await add.click();
  const dlg = page.getByRole('dialog', { name: 'Add transaction' });
  await expect(dlg.getByLabel('Amount')).toBeFocused();
  await dlg.getByRole('radio', { name: 'Money in' }).check();
  await dlg.getByLabel('Amount').fill('450');
  await dlg.getByRole('radio', { name: 'Gifts' }).check();
  await dlg.getByLabel('Amount').press('Enter');
  await expect(dlg).toBeHidden();
  await expect(add).toBeFocused();
  await expect(page.getByTestId('balance').locator('[aria-hidden="true"]')).toHaveText('₹450');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('ruvia.v1') || '{}').transactions.length)).toBe(1);
  await page.goto('/app/transactions');
  await expect(page.getByTestId('tx-count')).toHaveText('1 record, newest first');
  expect(errors).toEqual([]);
});

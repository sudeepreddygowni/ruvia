// RUVIA-003 viewport sweep (production build, Chrome): every workspace screen and the landing page at the brief's
// sizes, empty and populated, checking for horizontal scrolling, clipped or off-screen rupee values, primary
// actions hidden under the phone bottom bar, and dialogs that do not fit. Plus the smallest-screen journeys:
// add, edit and goal creation at 320×568, long notes and the largest valid amount.
import { expect, test, type Page } from '@playwright/test';
import { addButton, addTx, figures, fillTx, openRecord, startAt } from './iaib.helpers';

const SIZES = [
  { width: 320, height: 568 }, { width: 390, height: 844 }, { width: 430, height: 932 }, { width: 768, height: 1024 },
  { width: 1024, height: 768 }, { width: 1280, height: 720 }, { width: 1440, height: 900 }, { width: 844, height: 390 }, // phone landscape
];
const ROUTES = ['/app', '/app/transactions', '/app/savings', '/app/insights', '/app/capture', '/app/settings'];

/** Rupee values that are cut off, overflow their box or sit outside the window horizontally. */
async function layoutProblems(page: Page, counted?: { n: number }) {
  const res = await page.evaluate(() => {
    const out: string[] = [];
    let n = 0;
    const vw = document.documentElement.clientWidth;
    if (document.documentElement.scrollWidth > vw) out.push(`page scrolls sideways by ${document.documentElement.scrollWidth - vw}px`);
    const scrollsX = (el: Element | null): boolean => {
      for (let e = el; e && e !== document.body; e = e.parentElement) { const o = getComputedStyle(e).overflowX; if (o === 'auto' || o === 'scroll') return true; }
      return false;
    };
    for (const el of Array.from(document.querySelectorAll<HTMLElement>('main *, header *, .dlg *, .dr *'))) {
      const own = Array.from(el.childNodes).some((n) => n.nodeType === 3 && /₹/.test(n.textContent || ''));
      if (!own || el.closest('.sr-only, [aria-hidden="true"] svg') || !el.offsetParent) continue;
      const r = el.getBoundingClientRect();
      if (!r.width) continue;
      n++;
      if (!scrollsX(el) && (r.left < -0.5 || r.right > vw + 0.5)) out.push(`off-screen: "${el.textContent?.trim().slice(0, 40)}"`);
      if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow !== 'visible') out.push(`clipped: "${el.textContent?.trim().slice(0, 40)}"`);
    }
    return { out, n };
  });
  if (counted) counted.n = res.n;
  return res.out;
}

/** On a phone, the bottom bar must not cover the page's last content once scrolled to the end. */
async function lastContentClearOfBar(page: Page) {
  const bar = page.getByRole('navigation', { name: 'Main' });
  if (!(await bar.isVisible())) return true;
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  return page.evaluate(() => {
    const barTop = document.querySelector('.bnav')!.getBoundingClientRect().top;
    const kids = Array.from(document.querySelectorAll('main.content > *')).filter((e) => (e as HTMLElement).offsetParent);
    const last = kids[kids.length - 1];
    return !last || last.getBoundingClientRect().bottom <= barTop + 0.5;
  });
}

for (const vp of SIZES) {
  test(`all screens at ${vp.width}×${vp.height}, empty and populated`, async ({ page }) => {
    await page.setViewportSize(vp);
    await startAt(page);
    for (const state of ['empty', 'populated']) {
      if (state === 'populated') {
        await page.goto('/app');
        await page.getByRole('button', { name: 'Load sample data' }).first().click();
        await expect(page.getByTestId('balance').locator('.sr-only')).toHaveText('₹2,450');
      }
      for (const path of [...ROUTES, '/']) {
        await page.goto(path);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        expect(await layoutProblems(page), `${state} ${path}`).toEqual([]);
        if (path !== '/') expect(await lastContentClearOfBar(page), `${state} ${path} bottom bar`).toBe(true);
      }
    }
    // Dialogs fit and keep their title, Close and Save on screen.
    await page.goto('/app');
    await addButton(page).click();
    const dlg = page.getByRole('dialog', { name: 'Add transaction' });
    await page.waitForTimeout(350);
    const box = await page.locator('.dlg').evaluate((el) => { const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom }; });
    expect(box.top, 'dialog top').toBeGreaterThanOrEqual(-0.5);
    expect(box.bottom, 'dialog bottom').toBeLessThanOrEqual(vp.height + 0.5);
    await expect(dlg.getByRole('button', { name: 'Close' })).toBeInViewport();
    await dlg.getByRole('button', { name: 'Save transaction' }).scrollIntoViewIfNeeded();
    await expect(dlg.getByRole('button', { name: 'Save transaction' })).toBeInViewport();
    expect(await layoutProblems(page)).toEqual([]);
  });
}

test('smallest screen (320×568): add, edit and goal journeys with long notes and the largest valid amount', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await startAt(page);
  const longNote = 'Shared birthday gift for Ananya from the whole class including wrapping paper and a card';
  await addTx(page, { type: 'income', amount: '1000000', category: 'Gifts', note: 'Scholarship (fictional)' });
  await addTx(page, { type: 'expense', amount: '999999.99', category: 'Shopping', note: longNote });
  expect(await figures(page)).toEqual({ balance: '₹0.01', income: '₹10,00,000', expense: '₹9,99,999.99' });
  expect(await layoutProblems(page)).toEqual([]);

  // A validation error at this width is shown in full (not truncated).
  await addButton(page).click();
  const dlg = page.getByRole('dialog', { name: 'Add transaction' });
  await fillTx(dlg, { type: 'expense', amount: '-5' });
  await dlg.getByRole('button', { name: 'Save transaction' }).click();
  const err = dlg.locator('#tx-amt-err');
  await expect(err).toHaveText('Amount must be positive. Choose Money in or Money out instead of a minus sign.');
  expect(await err.evaluate((e) => e.scrollWidth <= e.clientWidth + 1 && getComputedStyle(e).textOverflow !== 'ellipsis')).toBe(true);
  await dlg.getByRole('button', { name: 'Close' }).click();

  await page.goto('/app/transactions');
  expect(await layoutProblems(page)).toEqual([]);
  const row = page.locator('.txlist .row').filter({ hasText: 'Shared birthday gift' });
  expect(await row.evaluate((r) => r.scrollWidth <= r.clientWidth + 1)).toBe(true);
  const dr = await openRecord(page, longNote);
  await expect(dr).toContainText(longNote); // the full note is readable in the drawer
  await dr.getByRole('button', { name: 'Edit' }).click();
  const ed = page.getByRole('dialog', { name: 'Edit transaction' });
  await ed.getByLabel('Amount').fill('500');
  await ed.getByRole('button', { name: 'Save changes' }).scrollIntoViewIfNeeded();
  await ed.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Changes saved.' })).toBeVisible();

  await page.goto('/app/savings');
  await page.getByRole('button', { name: 'Create a savings goal' }).click();
  const g = page.getByRole('dialog', { name: 'New savings goal' });
  await expect(g.locator(':focus')).toHaveCount(1); // initial focus (after 30 ms) has settled; filling sooner can race it (RUVIA-003, seen once in WebKit)
  await g.getByLabel('What are you saving for?').fill('Laptop for college coursework and projects');
  await g.getByLabel('Target amount (₹)').fill('1000000');
  await g.getByLabel('Target date').fill('2027-06-30');
  await g.getByRole('button', { name: 'Save goal' }).scrollIntoViewIfNeeded();
  await g.getByRole('button', { name: 'Save goal' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Goal created.' })).toBeVisible();
  expect(await layoutProblems(page)).toEqual([]);
});

test('the layout checker finds rupee values and reports a planted overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await startAt(page);
  await page.getByRole('button', { name: 'Load sample data' }).first().click();
  await expect(page.getByTestId('balance').locator('.sr-only')).toHaveText('₹2,450');
  const c = { n: 0 };
  expect(await layoutProblems(page, c)).toEqual([]);
  expect(c.n).toBeGreaterThan(20); // summary, donut, legend, goal stats, alerts, recent activity
  await page.evaluate(() => { const b = document.querySelector<HTMLElement>('.legend li button span:nth-child(3)')!; b.style.cssText = 'display:inline-block;width:6px;overflow:hidden;white-space:nowrap'; });
  expect((await layoutProblems(page)).some((p) => p.startsWith('clipped: "₹820'))).toBe(true);
  await page.evaluate(() => { document.querySelector<HTMLElement>('main')!.style.width = '900px'; });
  expect((await layoutProblems(page)).some((p) => p.startsWith('page scrolls sideways'))).toBe(true);
});

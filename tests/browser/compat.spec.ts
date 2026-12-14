// RUVIA-003 browser-compatibility checks. Runs in every project: Google Chrome (main config), and through
// `npm run test:cross` on WebKit desktop, an emulated iPhone (WebKit) and an emulated Android phone (Chrome).
// Emulation is not a physical device; see the owner checklist in docs/engineering/ruvia-003-report.md.
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { addButton, addTx, day, figures, startAt } from './iaib.helpers';

const isPhone = (page: Page) => (page.viewportSize()?.width ?? 1440) <= 760;

test('platform features the approved CSS relies on are supported', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible(); // landing route chunk rendered (html:has(.rx) needs .rx)
  const s = await page.evaluate(() => ({
    has: CSS.supports('selector(:has(a))'),
    container: CSS.supports('container-type: inline-size'),
    colorMix: CSS.supports('color', 'color-mix(in srgb, red 50%, blue)'),
    svh: CSS.supports('height', '100svh'),
    dvh: CSS.supports('height', '100dvh'),
    translate: CSS.supports('translate', '0px 10px'),
    smooth: getComputedStyle(document.documentElement).scrollBehavior,
    storage: (() => { try { localStorage.setItem('__t', '1'); localStorage.removeItem('__t'); return true; } catch { return false; } })(),
  }));
  expect(s).toEqual({ has: true, container: true, colorMix: true, svh: true, dvh: true, translate: true, smooth: 'smooth', storage: true });
  // Container query: the workspace switches to the phone layout by its own width.
  await page.goto('/app');
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible({ visible: isPhone(page) });
  await expect(page.getByRole('complementary', { name: 'Workspace navigation' })).toBeVisible({ visible: !isPhone(page) });
});

test('date and amount inputs, keyboard submission and dialog focus', async ({ page }) => {
  await startAt(page);
  const opener = addButton(page);
  await opener.click();
  const dlg = page.getByRole('dialog', { name: 'Add transaction' });
  const amount = dlg.getByLabel('Amount');
  await expect(amount).toBeFocused();
  await expect(amount).toHaveAttribute('inputmode', 'decimal');
  const date = dlg.getByLabel('Date');
  expect(await date.evaluate((el: HTMLInputElement) => el.type)).toBe('date'); // native date control, not a text fallback
  await expect(date).toHaveValue('2026-12-14');
  await expect(date).toHaveAttribute('max', '2026-12-14');
  await date.fill(day(-3));
  await expect(date).toHaveValue(day(-3));
  // Typed with the keyboard, including Indian digit grouping, then submitted with Enter.
  await amount.pressSequentially('1,250.50');
  await dlg.getByRole('radio', { name: 'Shopping' }).check();
  await amount.press('Enter');
  await expect(dlg).toBeHidden();
  await expect(opener).toBeFocused(); // focus returns to the control that opened the dialog
  expect(await figures(page)).toEqual({ balance: '−₹1,250.50', income: '₹0', expense: '₹1,250.50' });

  // Escape closes without saving; the entrance animation leaves no inline translate behind.
  await opener.click();
  await expect(amount).toBeFocused();
  await page.waitForTimeout(400);
  expect(await page.locator('.dlg').getAttribute('style') ?? '').not.toMatch(/translate/);
  await page.keyboard.press('Escape');
  await expect(dlg).toBeHidden();
  await expect(opener).toBeFocused();
});

test('phone sheet and desktop dialog fit inside the visible viewport', async ({ page }) => {
  await startAt(page);
  await addButton(page).click();
  const dlg = page.locator('.dlg');
  await page.waitForTimeout(400);
  const box = await dlg.evaluate((el) => { const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, vh: innerHeight }; });
  expect(box.top).toBeGreaterThanOrEqual(0); // title and Close are never above the screen
  expect(box.bottom).toBeLessThanOrEqual(box.vh + 0.5);
  if (isPhone(page)) expect(Math.round(box.bottom)).toBe(box.vh); // bottom sheet
  await expect(page.getByRole('dialog', { name: 'Add transaction' }).getByRole('button', { name: 'Close' })).toBeInViewport();
  // The height limit follows the visible viewport (dvh), so toolbars and the Android keyboard cannot push the sheet's
  // top off screen. Emulators have no toolbars, so the rule itself is checked; a real phone is on the owner checklist.
  const rules = await page.evaluate(() => [...document.styleSheets].flatMap((s) => { try { return [...s.cssRules]; } catch { return []; } })
    .flatMap((r) => (r instanceof CSSContainerRule ? [...r.cssRules] : [r])).map((r) => r.cssText).filter((t) => t.includes('.dlg') && t.includes('dvh')));
  expect(rules.join(' ')).toMatch(/max-height: 88dvh/);
  expect(rules.join(' ')).toMatch(/max-height: 92dvh/);
  expect(await page.locator('meta[name=viewport]').getAttribute('content')).toContain('interactive-widget=resizes-content');
});

test('CSV export and JSON backup download as files; the backup restores', async ({ page }) => {
  await startAt(page, '/app/settings');
  await addTx(page, { type: 'income', amount: '640', category: 'Gifts', note: 'Diwali gift' });
  await addTx(page, { type: 'expense', amount: '90', category: 'Travel', note: '=1+1' });

  const [csvDl] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Export CSV' }).click()]);
  expect(csvDl.suggestedFilename()).toBe('ruvia-transactions.csv');
  const csv = readFileSync(await csvDl.path(), 'utf8');
  expect(csv).toContain('income,Gifts,640.00,Diwali gift');
  expect(csv).toContain(`expense,Travel,90.00,'=1+1`);

  const [jsonDl] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Download', exact: true }).click()]);
  expect(jsonDl.suggestedFilename()).toBe('ruvia-backup.json');
  const backupPath = await jsonDl.path();
  expect(JSON.parse(readFileSync(backupPath, 'utf8'))).toMatchObject({ app: 'RUVIA', version: 1 });

  await page.getByRole('button', { name: 'Delete all' }).click();
  await page.getByRole('dialog', { name: 'Delete all data?' }).getByRole('button', { name: 'Delete everything' }).click();
  await page.locator('input[type=file][accept=".json,application/json"]').setInputFiles(backupPath);
  await page.getByRole('dialog', { name: 'Restore this backup?' }).getByRole('button', { name: 'Replace and restore' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Backup restored: 2 records.' })).toBeVisible();
  await page.reload();
  await page.goto('/app');
  expect(await figures(page)).toEqual({ balance: '₹550', income: '₹640', expense: '₹90' });
});

test('theme selection applies, persists and reaches the landing page', async ({ page }) => {
  await startAt(page, '/app/settings');
  await page.getByRole('radio', { name: 'Dark' }).check();
  await expect(page.locator('.rv')).toHaveClass(/\bdark\b/);
  await page.reload();
  await expect(page.locator('.rv')).toHaveClass(/\bdark\b/);
  await page.goto('/');
  await expect(page.locator('.rx')).toHaveClass(/\bdark\b/);
  await expect(page.locator('#product figure img')).toHaveAttribute('src', /workspace-dark\./);
  expect(await page.evaluate(() => localStorage.getItem('ruvia.theme'))).toBe('dark');
});

test('pointer and touch: chart legend, bottom navigation and drawer', async ({ page, hasTouch }) => {
  await startAt(page);
  await page.getByRole('button', { name: 'Load sample data' }).first().click();
  await expect(page.getByTestId('balance').locator('.sr-only')).toHaveText('₹2,450');
  const tap = (l: ReturnType<Page['locator']>) => (hasTouch ? l.tap() : l.click());
  await tap(page.locator('.legend').getByRole('button', { name: /^Entertainment ₹/ }));
  await expect(page.getByTestId('tx-count')).toHaveText('Showing 2 of 13 records');
  if (isPhone(page)) {
    const nav = page.getByRole('navigation', { name: 'Main' });
    for (const [name, h1] of [['Goals', 'Savings Studio'], ['Insights', 'Insights'], ['Activity', 'Transactions'], ['Overview', 'Your overview']]) {
      await tap(nav.getByRole('button', { name }));
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(h1);
    }
    // Safe area: the bar's padding uses env(safe-area-inset-bottom). Emulators report 0, so only the rule is checked;
    // the real inset needs a physical iPhone (owner checklist).
    const rule = await page.evaluate(() => [...document.styleSheets].flatMap((s) => { try { return [...s.cssRules]; } catch { return []; } })
      .map((r) => r.cssText).find((t) => t.includes('.bnav') && t.includes('safe-area-inset-bottom')) ?? '');
    expect(rule).toContain('env(safe-area-inset-bottom)');
    await page.goto('/app/transactions');
    await tap(page.locator('.txlist .row').first());
  } else {
    await page.goto('/app/transactions');
    await tap(page.locator('table.t tbody tr').first().locator('.desc'));
  }
  const dr = page.getByRole('dialog', { name: 'Transaction' });
  await expect(dr).toBeVisible();
  await expect(dr.locator(':focus')).toHaveCount(1); // focus moves into the drawer
  await page.keyboard.press('Escape');
  await expect(dr).toBeHidden();
});

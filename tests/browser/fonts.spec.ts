// RUVIA-003 font check. Neither bundled family (Hanken Grotesk, JetBrains Mono; @fontsource 5.3.1) has a rupee
// sign (U+20B9) in any subset, so ₹ is drawn by the operating system's font (on this Mac: SF). Everything else
// on the money screens must come from the bundled files. This asks Chrome DevTools which fonts actually drew
// each element, so a missing subset or a system fallback for other characters fails. Chrome only (DevTools
// protocol). Typography is approved as is; this documents and guards the behaviour, it does not change it.
import { expect, test, type Page } from '@playwright/test';
import { startAt } from './iaib.helpers';

async function fontsFor(page: Page, selector: string) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('DOM.enable'); await cdp.send('CSS.enable');
  const { root } = await cdp.send('DOM.getDocument', { depth: -1 });
  const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector });
  expect(nodeId, selector).toBeGreaterThan(0);
  const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId });
  return fonts.map((f) => ({ family: f.familyName, custom: f.isCustomFont, glyphs: f.glyphCount }));
}

test('amounts: digits from the bundled fonts, only ₹ from the system; no latin-ext download for ₹', async ({ page }) => {
  await startAt(page, '/app');
  await page.getByRole('button', { name: 'Load sample data' }).first().click();
  await expect(page.getByTestId('balance')).toContainText('₹2,450');
  for (const [path, selector, family] of [
    ['/app', '[data-testid="balance"] > span[aria-hidden="true"]', 'Hanken Grotesk'],
    ['/app/transactions', 'table.t td.num', 'JetBrains Mono'],
  ] as const) {
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    const text = (await page.locator(selector).first().textContent()) ?? '';
    const fonts = await fontsFor(page, selector);
    const system = fonts.filter((f) => !f.custom);
    expect(fonts.filter((f) => f.custom).every((f) => f.family.startsWith(family)), JSON.stringify(fonts)).toBe(true);
    expect(system.reduce((n, f) => n + f.glyphs, 0), `only the ₹ signs in "${text}" use a system font: ${JSON.stringify(fonts)}`).toBe([...text].filter((c) => c === '₹').length);
  }
  const fontFiles = await page.evaluate(() => performance.getEntriesByType('resource').map((r) => new URL(r.name).pathname).filter((p) => p.startsWith('/fonts/')));
  expect(fontFiles.filter((p) => p.includes('latin-ext')), 'latin-ext files are not fetched just for ₹').toEqual([]);
});

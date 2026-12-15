// RUVIA-005E · Large-data measurements (indicative, one machine): node measure-large-data.mjs <baseURL> <stress.csv> <out.json>
// For 10, 148 (the owner's stress file), 500 and 1,000 fictional rows: time to show the review, page height, where
// the Import button is, time to import, Transactions page height, time to select all and delete, Undo, and the
// size of the saved ledger. Times include Playwright's own overhead; they are for comparison, not a benchmark.
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
const [base, stress, out] = process.argv.slice(2);
function fictional(n) {
  const IN = ['Pocket money', 'Gifts', 'Rewards', 'Other income'], OUT = ['Food and snacks', 'Travel', 'Books and education', 'Entertainment', 'Shopping', 'Subscriptions', 'Other expenses'];
  const lines = ['date,type,category,amount,note'];
  for (let i = 0; i < n; i++) {
    const d = new Date(2026, 0, 1 + (i % 340));
    const date = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const inc = i % 5 === 0;
    lines.push([date, inc ? 'income' : 'expense', inc ? IN[i % 4] : OUT[i % 7], ((((i * 37) % 5000) + 100) / 100).toFixed(2), 'Fictional row ' + (i + 1)].join(','));
  }
  return Buffer.from(lines.join('\n') + '\n');
}
const cases = [[10, fictional(10)], [148, readFileSync(stress)], [500, fictional(500)], [1000, fictional(1000)]];
const results = [];
const browser = await chromium.launch({ channel: 'chrome' });
for (const vp of [{ name: 'desktop', width: 1440, height: 900 }, { name: 'phone', width: 390, height: 844 }]) {
  for (const [n, buf] of cases) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
    const page = await ctx.newPage();
    await page.clock.install({ time: new Date(2026, 11, 15, 12, 0, 0) });
    await page.goto(base + '/app/capture');
    await page.getByRole('heading', { level: 1 }).waitFor();
    let t = Date.now();
    await page.locator('input[type=file][accept=".csv,text/csv"]').setInputFiles({ name: 'f.csv', mimeType: 'text/csv', buffer: buf });
    await page.locator('.sumbar').waitFor();
    const reviewMs = Date.now() - t;
    const btn = page.locator('.ibar .ib-acts .btn:not(.g)');
    const cap = await page.evaluate(() => ({ height: document.documentElement.scrollHeight, vh: innerHeight, overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth }));
    const btnBox = await btn.boundingBox();
    const label = await btn.textContent();
    const want = Number((label.match(/Import (\d+)/) || [])[1] || 0);
    t = Date.now();
    await btn.click();
    await page.getByTestId('tx-count').filter({ hasText: want + (want === 1 ? ' record' : ' records') }).waitFor();
    const importMs = Date.now() - t;
    const tx = await page.evaluate(() => ({ height: document.documentElement.scrollHeight, rows: document.querySelectorAll(innerWidth <= 760 ? '.txlist .row' : 'table.t tbody tr').length, bytes: (localStorage.getItem('ruvia.v1') || '').length }));
    // Select everything and delete, then Undo.
    if (vp.name === 'phone') { await page.getByRole('button', { name: 'Select', exact: true }).click(); await page.locator('.txlist .row.sel').first().click(); }
    else await page.locator('table.t tbody tr').first().getByRole('checkbox').check();
    if (want > 1) await page.getByRole('button', { name: new RegExp('^Select all ' + want + ' transactions$') }).click();
    t = Date.now();
    await page.getByRole('button', { name: 'Delete selected' }).click();
    await page.getByRole('dialog').getByRole('button', { name: /^Delete \d+ transactions?$/ }).click();
    await page.getByRole('heading', { name: 'No transactions yet' }).waitFor();
    const deleteMs = Date.now() - t;
    t = Date.now();
    await page.getByRole('button', { name: 'Undo' }).click();
    await page.getByTestId('tx-count').filter({ hasText: String(want) }).waitFor();
    const undoMs = Date.now() - t;
    const after = await page.evaluate(() => JSON.parse(localStorage.getItem('ruvia.v1')).transactions.length);
    results.push({ viewport: vp.name, rows: n, imported: want, reviewMs, capturePage: cap, importButtonTop: Math.round(btnBox.y), importButtonVisible: btnBox.y + btnBox.height <= cap.vh, importMs, transactionsPage: tx, deleteAllMs: deleteMs, undoMs, afterUndo: after });
    console.log(JSON.stringify(results[results.length - 1]));
    await ctx.close();
  }
}
await browser.close();
writeFileSync(out, JSON.stringify({ measuredOn: 'local production build (vite preview), Google Chrome via Playwright, development Mac', results }, null, 2) + '\n');

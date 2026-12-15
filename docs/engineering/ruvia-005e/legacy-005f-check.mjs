// RUVIA-005F production check: a ledger saved before 005F (no reset marker, records without import details)
// loads unchanged, its Undo works, no marker is written by ordinary changes, and the theme key is untouched.
import { chromium } from '@playwright/test';
const U = process.argv[2];
const b = await chromium.launch({ channel: 'chrome' });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const p = await ctx.newPage();
const legacy = { app: 'RUVIA', version: 1, savedAt: '2026-11-01T09:00:00.000Z', goal: { id: 'g1', name: 'Fictional bicycle', targetPaise: 600000, targetDate: '2027-04-01', source: 'user' },
  transactions: [
    { id: 'l1', date: '2026-10-30', type: 'income', category: 'Pocket money', amountPaise: 150000, note: 'Fictional October pocket money', source: 'manual', created: 1 },
    { id: 'l2', date: '2026-10-31', type: 'expense', category: 'Food and snacks', amountPaise: 12050, note: 'Fictional snacks', source: 'csv', created: 2 },
  ] };
await p.goto(U + '/');
await p.evaluate((l) => { localStorage.setItem('ruvia.v1', JSON.stringify(l)); localStorage.setItem('ruvia.theme', 'dark'); }, legacy);
await p.goto(U + '/app/transactions');
await p.getByText('2 records, newest first').waitFor();
const out = { loaded: await p.getByTestId('tx-count').innerText() };
out.markerBefore = await p.evaluate(() => localStorage.getItem('ruvia.v1.reset'));
await p.getByRole('button', { name: 'Select' }).click();
await p.locator('label.row.sel').first().click();
await p.getByRole('button', { name: 'Delete selected' }).click();
await p.getByRole('dialog').getByRole('button', { name: /^Delete 1 / }).click();
await p.getByText('1 records, newest first').or(p.getByText('1 record, newest first')).waitFor();
await p.getByRole('button', { name: 'Undo' }).click();
await p.getByText('2 records, newest first').waitFor();
out.afterUndo = await p.getByTestId('tx-count').innerText();
const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('ruvia.v1')));
out.savedKeys = Object.keys(saved).join(',');
out.savedIds = saved.transactions.map((t) => t.id).sort().join(',');
out.goalKept = saved.goal?.name;
out.markerAfter = await p.evaluate(() => localStorage.getItem('ruvia.v1.reset'));
out.theme = await p.evaluate(() => localStorage.getItem('ruvia.theme'));
console.log(JSON.stringify(out));
await b.close();

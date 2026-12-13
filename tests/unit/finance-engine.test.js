// The 9 V2.1 finance-engine tests, run with Vitest against the TypeScript port.
// Generated from reference/approved-v2.1/ruvia-v2-source/tests/finance-engine.test.js: only the require line,
// the tiny `t()` runner and the final console.log were replaced. Every assertion line is unchanged.
// Kept as .js so the assertions stay byte-identical (no TypeScript casts added).
import assert from 'node:assert';
import { test } from 'vitest';
import { RV } from '../../src/lib/finance/index.ts';
const T = '2026-12-12';

test('sample sums', () => {
  const { txs, goal } = RV.sampleData(T);
  const s = RV.summary(txs);
  assert.equal(s.income, 450000); assert.equal(s.expense, 205000); assert.equal(s.balance, 245000);
  const m = Object.fromEntries(s.cats.map(c => [c.name, [c.paise, Math.round(c.pct)]]));
  assert.deepEqual(m['Food and snacks'], [82000, 40]); assert.deepEqual(m['Entertainment'], [61500, 30]);
  assert.deepEqual(m['Travel'], [41000, 20]); assert.deepEqual(m['Other expenses'], [20500, 10]);
  assert.equal(goal.targetDate, '2027-01-06');
  const g = RV.goalState(goal, s.balance, T);
  assert.equal(Math.round(g.pct), 49); assert.equal(g.remaining, 255000); assert.equal(g.days, 25); assert.equal(g.dailyRupees, 102);
});
test('journey', () => {
  let txs = [];
  txs.push({ id: 'a', date: T, type: 'income', category: 'Pocket money', amountPaise: 50000 });
  txs.push({ id: 'b', date: T, type: 'expense', category: 'Food and snacks', amountPaise: 10000 });
  let s = RV.summary(txs); assert.equal(s.balance, 40000); assert.equal(s.cats[0].pct, 100);
  txs[1].amountPaise = 15000; s = RV.summary(txs); assert.equal(s.balance, 35000);
  txs = txs.filter(x => x.id !== 'b'); s = RV.summary(txs); assert.equal(s.expense, 0); assert.equal(s.cats.length, 0);
});
test('goal edges', () => {
  const g = { targetPaise: 500000, targetDate: T };
  assert.equal(RV.goalState(g, 100000, T).state, 'today'); assert.equal(RV.goalState(g, 100000, T).dailyRupees, 4000);
  assert.equal(RV.goalState({ ...g, targetDate: '2026-12-01' }, 100000, T).state, 'expired');
  const neg = RV.goalState({ ...g, targetDate: '2027-01-06' }, -5000, T); assert.equal(neg.saved, 0); assert.equal(neg.pct, 0); assert.ok(neg.negative);
  const over = RV.goalState(g, 600000, T); assert.equal(over.state, 'achieved'); assert.equal(over.pct, 100); assert.equal(Math.round(over.pctRaw), 120);
  assert.equal(RV.goalState(null, 0, T).state, 'none');
});
test('validation', () => {
  const ok = { type: 'expense', amount: '150.50', category: 'Travel', date: T };
  assert.ok(RV.validateTx(ok, T).ok); assert.equal(RV.validateTx(ok, T).paise, 15050);
  for (const a of ['', '0', '-5', 'abc', '1.234', '10000001', '0.00'])
    assert.ok(RV.validateTx({ ...ok, amount: a }, T).errors.amount, a);
  assert.ok(RV.validateTx({ ...ok, date: '2026-02-30' }, T).errors.date);
  assert.ok(RV.validateTx({ ...ok, date: '2026-12-13' }, T).errors.date);
  assert.ok(RV.validateTx({ ...ok, category: 'Gifts' }, T).errors.category);
  assert.ok(RV.validateTx({ ...ok, type: '' }, T).errors.type);
  assert.equal(RV.parseAmount('1,000').paise, 100000);
});
test('weekly', () => {
  const w = RV.weekly(RV.sampleData(T).txs, T);
  assert.equal(w.curStart, '2026-12-06'); assert.equal(w.prevStart, '2026-11-29'); assert.equal(w.prevEnd, '2026-12-05');
  assert.equal(w.cur, 25000 + 18000 + 31500 + 27000); assert.equal(w.prev, 30000 + 25000 + 20500);
  assert.equal(RV.weekly([{ type: 'expense', date: T, amountPaise: 100 }], T).change, null);
});
test('format', () => {
  assert.equal(RV.inr(245000), '₹2,450'); assert.equal(RV.inr(12345678), '₹1,23,456.78');
  assert.equal(RV.inr(50000, { sign: true, paise: true }), '+₹500.00'); assert.equal(RV.inr(-15000, { sign: true, paise: true }), '−₹150.00');
});
test('filter', () => {
  const { txs } = RV.sampleData(T);
  assert.equal(RV.filterTx(txs, { q: 'pizza' }, T).length, 1);
  assert.equal(RV.filterTx(txs, { category: 'Food and snacks' }, T).length, 4);
  assert.equal(RV.filterTx(txs, { type: 'income' }, T).length, 4);
  assert.equal(RV.filterTx(txs, { range: '7d' }, T).length, 5);
  assert.equal(RV.filterTx(txs, { range: 'custom', from: '2026-12-01', to: '2026-12-03' }, T).length, 2);
});
test('csv import', () => {
  const existing = [{ date: '2026-12-10', type: 'expense', amountPaise: 6000, note: 'Notebook' }];
  const csv = 'date,type,category,amount,note\n2026-12-10,expense,Books and education,60,Notebook\n2026-12-11,income,Pocket money,200,"Weekly, extra"\n2026-12-11,income,Pocket money,200,"Weekly, extra"\n2026-13-01,expense,Travel,50,\n2026-12-09,expense,Travel,-5,\n09/12/2026,out,food,45.5,Chai';
  const p = RV.importPreview(csv, existing, T);
  assert.equal(p.rows.length, 6);
  assert.equal(p.rows[0].dup, 'Already in your records');
  assert.ok(p.rows[1].include); assert.equal(p.rows[1].form.note, 'Weekly, extra');
  assert.equal(p.rows[2].dup, 'Repeated in this file');
  assert.ok(p.rows[3].errors.date); assert.ok(p.rows[4].errors.amount);
  assert.ok(p.rows[5].include); assert.equal(p.rows[5].form.date, '2026-12-09'); assert.equal(p.rows[5].form.category, 'Food and snacks');
  assert.equal(RV.importPreview('', [], T).error, 'empty');
  assert.equal(RV.importPreview('foo,bar\n1,2', [], T).error, 'structure');
});
test('backup', () => {
  const { txs, goal } = RV.sampleData(T);
  const b = RV.validateBackup(JSON.parse(JSON.stringify({ app: 'RUVIA', transactions: txs.concat([{ id: 'x' }]), goal })));
  assert.equal(b.txs.length, 13); assert.equal(b.bad, 1); assert.ok(b.goal);
  assert.ok(RV.validateBackup({}).error);
  const back = RV.importPreview(RV.toCSV(txs), [], T); assert.ok(back.rows.every(r => r.dup === 'Already in your records' || r.include));
});

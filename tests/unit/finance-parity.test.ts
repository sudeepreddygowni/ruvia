// Differential test: the TypeScript port must return exactly what the original V2.1 JavaScript engine returns.
// The original is loaded unchanged from reference/approved-v2.1 (CommonJS) and both are fed the same
// generated inputs from a seeded random generator, so failures are reproducible.
import { createRequire } from 'node:module';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { RV } from '../../src/lib/finance/index.ts';
import type { Transaction } from '../../src/types/ledger.ts';

const require = createRequire(import.meta.url);
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- untyped original engine
const ORIG: any = require('../../reference/approved-v2.1/ruvia-v2-source/src/finance-engine.js');

function rng(seed: number) {
  return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
}
const T = '2026-12-12';
const CATS = [...RV.INCOME_CATS, ...RV.EXPENSE_CATS, 'Unknown', ''];

function genTxs(r: () => number, n: number): Transaction[] {
  return Array.from({ length: n }, (_, i) => {
    const type = r() < 0.35 ? 'income' : 'expense';
    const list = type === 'income' ? RV.INCOME_CATS : RV.EXPENSE_CATS;
    return {
      id: 'x' + i, type, category: list[Math.floor(r() * list.length)],
      date: RV.addDays(T, -Math.floor(r() * 40)), amountPaise: 1 + Math.floor(r() * 2500000),
      note: r() < 0.5 ? 'note ' + Math.floor(r() * 9) : '', created: Math.floor(r() * 1000),
    };
  });
}

afterEach(() => vi.restoreAllMocks());

describe('TypeScript engine matches the V2.1 JavaScript engine', () => {
  test('inr on 5,000 generated amounts and option combinations', () => {
    const r = rng(1);
    for (let i = 0; i < 5000; i++) {
      const v = Math.floor((r() - 0.3) * 10 ** Math.floor(r() * 11));
      for (const o of [undefined, {}, { paise: true }, { paise: false }, { sign: true }, { sign: true, paise: true }]) {
        expect(RV.inr(v, o)).toBe(ORIG.inr(v, o));
      }
    }
  });

  test('parseAmount and validateTx on generated and edge inputs', () => {
    const r = rng(2);
    const edge = ['', ' ', '0', '0.0', '0.00', '-5', '+5', 'abc', '1.234', '1.2', '1.', '.5', '₹ 150', '₹150.5', '1,000', '1,00,000.99', '10000000', '10000000.01', '999999999', '1000000000', '1e3', ' 42 ', null, undefined, 12.5];
    const gen = Array.from({ length: 2000 }, () => (r() * 10 ** Math.floor(r() * 9)).toFixed(Math.floor(r() * 4)));
    for (const a of [...edge, ...gen]) expect(RV.parseAmount(a)).toEqual(ORIG.parseAmount(a));
    const dates = ['', T, '2026-12-13', '2026-02-30', '1999-12-31', '2000-01-01', '2026-13-01', '12/12/2026', '2024-02-29'];
    for (let i = 0; i < 3000; i++) {
      const f = {
        type: ['income', 'expense', '', 'other'][Math.floor(r() * 4)],
        amount: [...edge, ...gen][Math.floor(r() * (edge.length + gen.length))],
        category: CATS[Math.floor(r() * CATS.length)],
        date: dates[Math.floor(r() * dates.length)],
        note: r() < 0.1 ? 'n'.repeat(121) : 'ok',
      };
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- deliberately malformed forms
      expect(RV.validateTx(f as any, T)).toEqual(ORIG.validateTx(f, T));
    }
  });

  test('summary, goalState, weekly, sortTx and filterTx on 300 generated ledgers', () => {
    const r = rng(3);
    for (let i = 0; i < 300; i++) {
      const txs = genTxs(r, Math.floor(r() * 40));
      const s = RV.summary(txs);
      expect(s).toEqual(ORIG.summary(txs));
      const goal = { id: 'g', name: 'Goal', targetPaise: 1 + Math.floor(r() * 2000000), targetDate: RV.addDays(T, Math.floor((r() - 0.3) * 60)) };
      for (const bal of [s.balance, -s.balance, 0]) expect(RV.goalState(goal, bal, T)).toEqual(ORIG.goalState(goal, bal, T));
      expect(RV.weekly(txs, T)).toEqual(ORIG.weekly(txs, T));
      expect(RV.sortTx(txs)).toEqual(ORIG.sortTx(txs));
      for (const f of [{}, { q: 'note 1' }, { type: 'income' }, { category: 'Travel' }, { range: 'today' }, { range: '7d' }, { range: 'month' }, { range: 'custom', from: RV.addDays(T, -10), to: RV.addDays(T, -3) }, { q: 'money out', range: '7d', type: 'expense' }]) {
        expect(RV.filterTx(txs, f, T)).toEqual(ORIG.filterTx(txs, f, T));
      }
    }
    expect(RV.goalState(null, 0, T)).toEqual(ORIG.goalState(null, 0, T));
  });

  test('sampleData (with a fixed clock)', () => {
    vi.spyOn(Date, 'now').mockReturnValue(1765500000000);
    // RUVIA-005C adds one field to the sample goal (source: 'sample', its saved provenance). Everything V2.1
    // produced must still be identical; the new field is checked on its own.
    for (const d of [T, '2026-01-05', '2024-03-01']) {
      const mine = RV.sampleData(d);
      const { source, ...goal } = mine.goal;
      expect(source).toBe('sample');
      expect({ txs: mine.txs, goal }).toEqual(ORIG.sampleData(d));
    }
  });

  test('CSV parse, import preview and export', () => {
    const r = rng(4);
    const samples = [
      '', '﻿date,type,category,amount,note\n2026-12-10,out,food,45,"a ""quoted"", note"\r\n',
      'date,type,category,amount\n09.12.2026,credit,gift,100\n1/1/2026,dr,other,5.5\n',
      'foo,bar\n1,2', 'date,type,category,amount,note', 'note,amount,category,type,date\nx,10,Travel,expense,2026-12-01\n',
    ];
    for (let i = 0; i < 200; i++) {
      const txs = genTxs(r, Math.floor(r() * 12));
      const csv = RV.toCSV(txs);
      expect(csv).toBe(ORIG.toCSV(txs));
      samples.push(csv);
      expect(RV.importPreview(csv, txs.slice(0, 3), T)).toEqual(ORIG.importPreview(csv, txs.slice(0, 3), T));
    }
    for (const s of samples) {
      expect(RV.parseCSV(s)).toEqual(ORIG.parseCSV(s));
      expect(RV.importPreview(s, [], T)).toEqual(ORIG.importPreview(s, [], T));
    }
  });

  test('validateBackup on valid, partial and hostile input', () => {
    vi.spyOn(Date, 'now').mockReturnValue(1765500000000);
    const r = rng(5);
    const txs = genTxs(r, 20);
    const inputs: unknown[] = [
      null, undefined, {}, [], 'RUVIA', { app: 'RUVIA' }, { app: 'RUVIA', transactions: {} },
      { app: 'RUVIA', version: 1, transactions: txs, goal: { name: 'Bike', targetPaise: 100000, targetDate: '2027-01-01' } },
      { app: 'RUVIA', transactions: [...txs, null, { id: 1 }, { ...txs[0], amountPaise: 0 }, { ...txs[0], amountPaise: 1.5 }, { ...txs[0], date: '2026-02-30' }, { ...txs[0], category: 'Gifts', type: 'expense' }, { ...txs[0], note: 'x'.repeat(300) }], goal: { name: 'x'.repeat(60), targetPaise: -1, targetDate: 'soon' } },
      { app: 'RUVIA', transactions: [], goal: { id: 'keep', name: 'Phone', targetPaise: 5, targetDate: '2026-12-31' } },
    ];
    for (const v of inputs) expect(RV.validateBackup(v)).toEqual(ORIG.validateBackup(v));
  });

  test('date helpers', () => {
    for (const d of ['2026-12-12', '2024-02-28', '2025-03-30', '2026-10-25', '2000-01-01']) {
      for (const n of [-400, -31, -7, -1, 0, 1, 6, 25, 366]) expect(RV.addDays(d, n)).toBe(ORIG.addDays(d, n));
      expect(RV.fmtDate(d)).toBe(ORIG.fmtDate(d));
      expect(RV.fmtDate(d, false)).toBe(ORIG.fmtDate(d, false));
      expect(RV.daysBetween(T, d)).toBe(ORIG.daysBetween(T, d));
    }
    for (const s of ['2026-02-29', '2024-02-29', 'nope', '2026-1-01', 20261212]) expect(RV.parseDate(s)).toEqual(ORIG.parseDate(s));
    expect(RV.today()).toBe(ORIG.today());
    expect([...RV.INCOME_CATS]).toEqual(ORIG.INCOME_CATS);
    expect([...RV.EXPENSE_CATS]).toEqual(ORIG.EXPENSE_CATS);
    expect(RV.CAT_COLORS).toEqual(ORIG.CAT_COLORS);
    expect(RV.CAT_ICON).toEqual(ORIG.CAT_ICON);
    expect(RV.MAX_PAISE).toBe(ORIG.MAX_PAISE);
  });
});

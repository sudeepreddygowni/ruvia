// Differential test: the workspace view models must produce what the approved V2.1 renderVals() produced.
// workspace-logic.js is run unchanged with a stub DCLogic (as the V2.1 journey harness did) and the original
// engine as its RV global. The clock is fixed so dates are reproducible. Where RUVIA-002 deliberately corrects
// V2.1, the test shows the original output and the corrected one side by side.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { IC } from '../../src/components/ui/icons.ts';
import {
  GPATH, alertsView, categoryView, deleteConfirm, exampleCsv, filterView, goalView, importView, insightsView,
  overviewView, revalidateImportRow, simView, txView, type Filters, type SimState,
} from '../../src/features/workspace/viewModels.ts';
import { RV } from '../../src/lib/finance/index.ts';
import type { Goal, Transaction } from '../../src/types/ledger.ts';

const require = createRequire(import.meta.url);
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- untyped original engine
const ORIG_RV: any = require('../../reference/approved-v2.1/ruvia-v2-source/src/finance-engine.js');
const logic = readFileSync(new URL('../../reference/approved-v2.1/ruvia-v2-source/src/workspace-logic.js', import.meta.url), 'utf8');
class DCLogic {
  state: Record<string, unknown> = {};
  props: unknown;
  constructor(props: unknown) { this.props = props; }
  setState(s: Record<string, unknown>) { this.state = { ...this.state, ...s }; }
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the original, untyped prototype class
const Original: any = new Function('DCLogic', 'RV', logic + '\nreturn { Component, GPATH };')(DCLogic, ORIG_RV);

const T = '2026-12-14';
beforeAll(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(2026, 11, 14, 10, 30)); });
afterAll(() => { vi.useRealTimers(); });

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function original(state: Record<string, unknown>): { c: any; v: any } {
  const c = new Original.Component({});
  Object.assign(c.state, state);
  return { c, v: c.renderVals() };
}
const strip = (o: unknown) => JSON.parse(JSON.stringify(o)); // drops functions (event handlers)
const iconPath = (name: string) => IC[name as keyof typeof IC];

let n = 0;
const tx = (date: string, type: 'income' | 'expense', category: string, rupees: number, note = '', source = 'manual'): Transaction =>
  ({ id: 'k' + (++n), date, type, category, amountPaise: Math.round(rupees * 100), note, source, created: n });
const d = (k: number) => RV.addDays(T, k);
const goal = (rupees: number, days: number, name = 'Wireless headphones'): Goal => ({ id: 'g1', name, targetPaise: rupees * 100, targetDate: d(days) });

/** Scenario A from the RUVIA-002 brief. */
const scenarioA = (): Transaction[] => [
  tx(d(-20), 'income', 'Pocket money', 4500, 'Pocket money'),
  tx(d(-15), 'expense', 'Food and snacks', 820, 'Canteen'),
  tx(d(-10), 'expense', 'Entertainment', 615, 'Movie'),
  tx(d(-5), 'expense', 'Travel', 410, 'Bus pass'),
  tx(d(-2), 'expense', 'Other expenses', 205, 'Phone cover'),
];

const sample = ORIG_RV.sampleData(T) as { txs: Transaction[]; goal: Goal };

const DATASETS: { name: string; txs: Transaction[]; goal: Goal | null }[] = [
  { name: 'empty', txs: [], goal: null },
  { name: 'V2.1 sample data', txs: sample.txs, goal: sample.goal },
  { name: 'scenario A + goal due in 25 days', txs: scenarioA(), goal: goal(5000, 25) },
  { name: 'scenario A, no goal', txs: scenarioA(), goal: null },
  { name: 'negative balance', txs: [tx(d(-1), 'income', 'Gifts', 100), tx(d(0), 'expense', 'Shopping', 350.5, 'Shoes')], goal: goal(1000, 10) },
  { name: 'goal due today', txs: scenarioA(), goal: goal(3000, 0) },
  { name: 'expired goal', txs: scenarioA(), goal: goal(3000, -4) },
  { name: 'goal reached early', txs: scenarioA(), goal: goal(2000, 9) },
  { name: 'income only', txs: [tx(d(-3), 'income', 'Rewards', 250, 'Quiz prize')], goal: goal(500, 1) },
  { name: 'expenses in both weeks', txs: [tx(d(-1), 'expense', 'Travel', 60), tx(d(-6), 'expense', 'Travel', 40), tx(d(-7), 'expense', 'Food and snacks', 80), tx(d(-13), 'expense', 'Food and snacks', 20), tx(d(-14), 'expense', 'Food and snacks', 999)], goal: null },
];

describe('workspace view models match V2.1 renderVals()', () => {
  for (const ds of DATASETS) {
    test(ds.name, () => {
      const sum = RV.summary(ds.txs), gs = RV.goalState(ds.goal, sum.balance, T), wk = RV.weekly(ds.txs, T);
      const { v } = original({ txs: ds.txs, goal: ds.goal, newId: ds.txs[0]?.id ?? null });

      // transactions (recent list, table rows)
      const sorted = RV.sortTx(ds.txs);
      const mine = sorted.map((t) => txView(t, ds.txs[0]?.id ?? null));
      const theirs = strip(v.rows);
      expect(theirs.length).toBe(mine.length);
      mine.forEach((m, i) => {
        const { icon, typeIcon, sourceText, ...rest } = m;
        void sourceText;
        expect({ ...rest, icon: iconPath(icon), typeIcon: iconPath(typeIcon) }).toEqual(theirs[i]);
      });
      expect(strip(v.recent)).toEqual(theirs.slice(0, 5));

      // overview summary
      const ov = overviewView(ds.txs, sum, gs, ds.goal);
      for (const k of Object.keys(ov) as (keyof typeof ov)[]) expect(ov[k]).toEqual(v[k]);

      // spending by category, with and without a hovered category
      for (const hot of [null, sum.cats[0]?.name ?? null]) {
        const o = hot ? original({ txs: ds.txs, goal: ds.goal, hoverCat: hot }).v : v;
        const cv = categoryView(sum, hot);
        // RUVIA-003 (documented difference): the legend button's accessible name now starts with its visible text
        // (WCAG 2.5.3 Label in Name). V2.1 "Food and snacks: ₹820, 40% of spending. Show transactions." becomes
        // "Food and snacks ₹820 40% of spending. Show transactions."; the words and numbers are otherwise identical.
        const v3aria = (a: string) => a.replace(/^(.*?): (₹[0-9,.]+), (\d+% of spending\. Show transactions\.)$/, '$1 $2 $3');
        expect(cv.cats).toEqual(strip(o.cats).map((c: { aria: string }) => ({ ...c, aria: v3aria(c.aria) })));
        for (const c of cv.cats) expect(c.aria.startsWith(`${c.name} ${c.amtText} ${c.pctText}`)).toBe(true);
        expect(cv.segs.map(({ name, ...s }) => { void name; return s; })).toEqual(strip(o.segs));
        expect(cv.center).toEqual(o.center);
        expect(cv.chartSummary).toBe(o.chartSummary);
      }

      // goal, alerts, insights
      const gv = goalView(ds.goal, gs, sum.balance);
      if (!ds.goal) expect(v.g).toEqual({ has: false, none: true });
      else expect({ has: true, none: false, ...gv }).toEqual(strip(v.g));
      expect(alertsView(sum, gs, ds.goal, wk)).toEqual(v.alerts);
      const ins = insightsView(sum, gs, ds.goal, wk);
      const { topCategory, ...insRest } = ins;
      void topCategory;
      expect(insRest).toEqual(strip(v.ins));
      expect(v.hasExpenses).toBe(sum.expense > 0);
    });
  }

  test('Savings Studio simulator for slider combinations and goal states', () => {
    for (const ds of DATASETS.filter((x) => x.goal)) {
      const sum = RV.summary(ds.txs), gs = RV.goalState(ds.goal, sum.balance, T);
      const sims: SimState[] = [{ daily: 80, cut: 0, days: null }, { daily: 0, cut: 0, days: 12 }, { daily: 500, cut: 300, days: 120 }, { daily: 35, cut: 15, days: 1 }];
      for (const sim of sims) {
        const { v } = original({ txs: ds.txs, goal: ds.goal, sim });
        expect(simView(sim, ds.goal, gs)).toEqual(strip(v.sim));
      }
    }
    expect(simView({ daily: 80, cut: 0, days: null }, null, { state: 'none' })).toBeNull();
  });

  test('filter bar text, chips and counts', () => {
    const txs = sample.txs;
    // RUVIA-005C: Filters gained `source` (all / own / sample); these cases keep the default.
    const cases: Filters[] = [
      { q: '', type: 'all', category: 'all', range: 'all', from: '', to: '', source: 'all' },
      { q: 'pizza', type: 'all', category: 'all', range: 'all', from: '', to: '', source: 'all' },
      { q: 'zzz', type: 'all', category: 'all', range: 'all', from: '', to: '', source: 'all' },
      { q: '', type: 'expense', category: 'Food and snacks', range: 'all', from: '', to: '', source: 'all' },
      { q: '', type: 'income', category: 'all', range: '7d', from: '', to: '', source: 'all' },
      { q: 'snack', type: 'expense', category: 'all', range: 'month', from: '', to: '', source: 'all' },
      { q: '', type: 'all', category: 'all', range: 'custom', from: d(-10), to: d(-3), source: 'all' },
      { q: '', type: 'all', category: 'all', range: 'custom', from: d(-3), to: d(-10), source: 'all' },
      { q: '', type: 'all', category: 'all', range: 'custom', from: '', to: d(-12), source: 'all' },
      { q: '', type: 'all', category: 'Travel', range: 'today', from: '', to: '', source: 'all' },
    ];
    for (const F of cases) {
      const rows = RV.filterTx(RV.sortTx(txs), F, T);
      const { v } = original({ txs, filters: F });
      const fv = filterView(F, rows.length, txs.length);
      const theirs = strip(v.f);
      expect(rows.length).toBe(v.rows.length);
      expect(fv.chips.map((c) => ({ label: c.label, aria: c.aria }))).toEqual(theirs.chips);
      expect(fv.types.map((t) => ({ label: t.label, pressed: t.pressed }))).toEqual(theirs.types);
      for (const k of ['custom', 'active', 'none', 'some', 'countText', 'noneTitle', 'noneMsg'] as const) expect(fv[k]).toEqual(theirs[k]);
    }
  });

  test('CSV import preview, row re-validation and example file', () => {
    const csv = exampleCsv(T);
    const { c } = original({ txs: [] });
    expect(csv).toBe(c.exampleCsv());
    const existing = [tx(d(-5), 'expense', 'Food and snacks', 60, 'Vada pav and chai')];
    const p = RV.importPreview(csv, existing, T);
    if (!p.rows) throw new Error('preview failed');
    const { v } = original({ txs: existing, imp: { rows: p.rows, fileName: 'x.csv', error: null } });
    const iv = importView(p.rows);
    const theirs = strip(v.im);
    for (const k of ['nRows', 'nOk', 'nBad', 'nDup', 'summary', 'nothing', 'btn'] as const) expect(iv[k]).toEqual(theirs[k]);
    expect(iv.rows).toEqual(theirs.rows);

    // Editing a row: the edited row must come out exactly as V2.1 revalidateRow() made it.
    const edits: [number, Record<string, unknown>][] = [[5, { amount: '99' }], [6, { category: 'Shopping' }], [4, { include: true }], [0, { type: 'expense' }], [2, { date: '31/02/2026' }], [7, { note: 'Quiz prize (school)' }]];
    for (const [i, patch] of edits) {
      const oc = original({ txs: existing, imp: { rows: p.rows, fileName: 'x.csv', error: null } }).c;
      oc.revalidateRow(i, patch);
      const mineRows = revalidateImportRow(p.rows, i, patch, existing, T);
      const theirsRow = strip(oc.state.imp.rows[i]);
      delete theirsRow.form.include; // V2.1 also copied the {include} patch into the form object; it was never read
      expect(strip(mineRows[i])).toEqual(theirsRow);
    }
  });

  test('delete confirmation text', () => {
    const t = sample.txs[3];
    const { c, v } = original({ txs: sample.txs });
    v.rows.find((r: { id: string }) => r.id === t.id).del();
    const cf = deleteConfirm(t);
    expect({ title: cf.title, body: cf.body, label: cf.label }).toEqual({ title: c.state.confirm.title, body: c.state.confirm.body, label: c.state.confirm.label });
  });

  test('GPATH sampler is the original curve', () => {
    for (let p = -10; p <= 110; p += 0.5) expect(GPATH(p)).toEqual(Original.GPATH(p));
  });
});

describe('RUVIA-002 corrections to V2.1 (regression tests)', () => {
  test('goal progress: ₹1,450 of ₹5,000 is 29%, not 28%', () => {
    const txs = [tx(d(-1), 'income', 'Gifts', 1450)];
    const g = goal(5000, 20);
    const { v } = original({ txs, goal: g });
    expect(v.g.pctText).toBe('28%'); // V2.1: 0.29 × 100 = 28.999… floored
    const sum = RV.summary(txs);
    expect(goalView(g, RV.goalState(g, sum.balance, T), sum.balance)?.pctText).toBe('29%');
  });

  test('category share at an exact half rounds up (28.5% → 29%)', () => {
    // 285 of 1,000: V2.1 computes 0.285 × 100 = 28.499…, which rounds to 28.
    const txs = [tx(d(-1), 'expense', 'Travel', 285), tx(d(-1), 'expense', 'Food and snacks', 715)];
    const { v } = original({ txs });
    expect(v.cats.find((c: { name: string }) => c.name === 'Travel').pctText).toBe('28%');
    expect(categoryView(RV.summary(txs), null).cats.find((c) => c.name === 'Travel')?.pctText).toBe('29%');
  });

  test('import: fixing the first of two identical rows clears the second row’s duplicate flag', () => {
    const csv = 'date,type,category,amount,note\n' + d(-2) + ',expense,Travel,40,Auto\n' + d(-2) + ',expense,Travel,40,Auto';
    const p = RV.importPreview(csv, [], T);
    if (!p.rows) throw new Error('preview failed');
    expect(p.rows[1].dup).toBe('Repeated in this file');
    const fixed = revalidateImportRow(p.rows, 0, { amount: '45' }, [], T);
    expect(fixed[1].dup).toBe('');
    expect(fixed[1].include).toBe(true);
  });
});

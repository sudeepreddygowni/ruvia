// Independent expected values (RUVIA-002 brief §18). These do not compare with V2.1: every expected number
// is worked out by hand from the scenario, and all money is asserted in integer paise.
import { describe, expect, test } from 'vitest';
import { alertsView, categoryView, goalView, insightsView, simView } from '../../src/features/workspace/viewModels.ts';
import { RV } from '../../src/lib/finance/index.ts';
import { LedgerStore } from '../../src/lib/ledger/ledgerStore.ts';
import {
  addSamples, addTransaction, deleteTransaction, emptyForm, formFromTx, importRows, isSampleGoal, removeSamples,
  restoreTransaction, updateTransaction, validateGoal, type Ledger, type TxFormState,
} from '../../src/lib/ledger/operations.ts';
import { LEDGER_KEY, type StorageLike } from '../../src/lib/storage/ledgerStorage.ts';
import type { Goal } from '../../src/types/ledger.ts';

const T = '2026-12-14';
const d = (k: number) => RV.addDays(T, k);
const form = (type: 'income' | 'expense', amount: string, category: string, date = T, note = ''): TxFormState => ({ type, amount, category, date, note });

let seq = 0;
function add(l: Ledger, f: TxFormState): Ledger {
  const r = addTransaction(l, f, T, 'id' + (++seq), seq);
  if (!r.ok) throw new Error('rejected: ' + JSON.stringify(r.errors));
  return r.ledger;
}
const GOAL: Goal = { id: 'g1', name: 'Headphones', targetPaise: 500000, targetDate: d(25) };

function scenarioA(): Ledger {
  let l: Ledger = { txs: [], goal: GOAL };
  l = add(l, form('income', '4500', 'Pocket money', d(-20)));
  l = add(l, form('expense', '820', 'Food and snacks', d(-15)));
  l = add(l, form('expense', '615', 'Entertainment', d(-10)));
  l = add(l, form('expense', '410', 'Travel', d(-5)));
  l = add(l, form('expense', '205', 'Other expenses', d(-2)));
  return l;
}
function figures(l: Ledger) {
  const s = RV.summary(l.txs), gs = RV.goalState(l.goal, s.balance, T);
  const cat = (n: string) => s.cats.find((c) => c.name === n);
  if (gs.state === 'none') throw new Error('no goal');
  return { s, gs, cat };
}

class MemoryStorage implements StorageLike {
  data = new Map<string, string>();
  failWrites = false;
  getItem(k: string) { return this.data.has(k) ? (this.data.get(k) as string) : null; }
  setItem(k: string, v: string) { if (this.failWrites) throw new Error('QuotaExceededError'); this.data.set(k, v); }
  removeItem(k: string) { this.data.delete(k); }
}

describe('Scenarios A–E', () => {
  test('A: basic ledger totals and category shares', () => {
    const { s, cat } = figures(scenarioA());
    expect(s.income).toBe(450000);
    expect(s.expense).toBe(205000);
    expect(s.balance).toBe(245000);
    expect(cat('Food and snacks')?.paise).toBe(82000);
    const cv = categoryView(s, null);
    expect(cv.cats.map((c) => [c.name, c.pctText])).toEqual([['Food and snacks', '40%'], ['Entertainment', '30%'], ['Travel', '20%'], ['Other expenses', '10%']]);
    expect(RV.inr(s.income)).toBe('₹4,500');
    expect(RV.inr(s.balance)).toBe('₹2,450');
  });

  test('B: savings goal ₹5,000, 25 days left', () => {
    const l = scenarioA();
    const { s, gs } = figures(l);
    expect(gs.state).toBe('active');
    expect(gs.saved).toBe(245000);
    expect(gs.remaining).toBe(255000);
    expect(gs.days).toBe(25);
    expect(gs.dailyPaise).toBe(10200);
    expect(gs.dailyRupees).toBe(102);
    const gv = goalView(l.goal, gs, s.balance);
    expect(gv?.pctText).toBe('49%');
    expect(gv?.remainingText).toBe('₹2,550');
    expect(gv?.dailyText).toBe('₹102 / day');
    const alerts = alertsView(s, gs, l.goal, RV.weekly(l.txs, T));
    expect(alerts.map((a) => a.text)).toEqual([
      'Food and snacks represent 40% of your recorded spending.',
      'With 25 days remaining, reaching your goal requires another ₹102 per day.',
      // ₹410 + ₹205 in the last 7 days (day −5, −2) vs ₹615 in days −13…−7 (day −10)
      'You spent ₹615 in the last 7 days, 0% more than the 7 days before.',
    ]);
  });

  test('C: add a ₹100 food expense', () => {
    const l = add(scenarioA(), form('expense', '100', 'Food and snacks', T, 'Samosa'));
    const { s, gs, cat } = figures(l);
    expect(s.expense).toBe(215000);
    expect(s.balance).toBe(235000);
    expect(cat('Food and snacks')?.paise).toBe(92000);
    expect(cat('Food and snacks')?.pct).toBeCloseTo(42.79, 2);
    expect(gs.remaining).toBe(265000);
    expect(gs.dailyRupees).toBe(106);
    expect(insightsView(s, gs, l.goal, RV.weekly(l.txs, T)).shareLead).toBe('Food and snacks account for 43% of your recorded expenses.');
  });

  test('D: edit that expense to ₹150 (same record, no duplicate)', () => {
    const c = add(scenarioA(), form('expense', '100', 'Food and snacks', T, 'Samosa'));
    const target = c.txs[c.txs.length - 1];
    const r = updateTransaction(c, target.id, { ...formFromTx(target), amount: '150' }, T);
    if (!r.ok) throw new Error('edit rejected');
    expect(r.ledger.txs).toHaveLength(6);
    expect(r.tx.id).toBe(target.id);
    expect(r.tx.created).toBe(target.created);
    expect(r.tx.source).toBe('manual');
    const { s, gs, cat } = figures(r.ledger);
    expect(s.expense).toBe(220000);
    expect(s.balance).toBe(230000);
    expect(cat('Food and snacks')?.paise).toBe(97000);
    expect(gs.remaining).toBe(270000);
    expect(gs.dailyRupees).toBe(108);
  });

  test('E: delete restores scenario A; undo restores D without losing a later record', () => {
    const c = add(scenarioA(), form('expense', '100', 'Food and snacks', T, 'Samosa'));
    const target = c.txs[c.txs.length - 1];
    const dLedger = (updateTransaction(c, target.id, { ...formFromTx(target), amount: '150' }, T) as { ledger: Ledger }).ledger;
    const del = deleteTransaction(dLedger, target.id);
    expect(del.deleted?.amountPaise).toBe(15000);
    let f = figures(del.ledger);
    expect([f.s.income, f.s.expense, f.s.balance, f.gs.remaining, f.gs.dailyRupees]).toEqual([450000, 205000, 245000, 255000, 102]);
    // A new record is added after the deletion, then Undo is used.
    const later = add(del.ledger, form('income', '50', 'Gifts', T, 'Later gift'));
    const undone = restoreTransaction(later, del.deleted!);
    expect(undone.txs.some((t) => t.note === 'Later gift')).toBe(true);
    expect(undone.txs.filter((t) => t.id === target.id)).toHaveLength(1);
    f = figures(undone);
    expect(f.s.expense).toBe(220000);
    expect(f.s.balance).toBe(235000); // scenario D balance + the later ₹50 gift
    // Undo twice never duplicates the record.
    expect(restoreTransaction(undone, del.deleted!).txs).toHaveLength(undone.txs.length);
  });
});

describe('Edge cases', () => {
  test('₹0.10 + ₹0.20 = ₹0.30 exactly', () => {
    let l: Ledger = { txs: [], goal: null };
    l = add(l, form('income', '0.10', 'Gifts'));
    l = add(l, form('income', '0.20', 'Gifts'));
    expect(RV.summary(l.txs).income).toBe(30);
    expect(RV.inr(RV.summary(l.txs).income)).toBe('₹0.30');
  });

  test('zero records, no income, zero expenses, negative balance', () => {
    const empty = RV.summary([]);
    expect(empty).toMatchObject({ income: 0, expense: 0, balance: 0, cats: [] });
    expect(categoryView(empty, null).center.amt).toBe('₹0');
    let l: Ledger = { txs: [], goal: { ...GOAL } };
    l = add(l, form('expense', '300', 'Shopping'));
    const { s, gs } = figures(l);
    expect(s.balance).toBe(-30000);
    expect(gs.saved).toBe(0);
    expect(gs.negative).toBe(true);
    expect(alertsView(s, gs, l.goal, RV.weekly(l.txs, T))[0].kind).toBe('BALANCE');
    const inc = add({ txs: [], goal: null }, form('income', '100', 'Gifts'));
    expect(alertsView(RV.summary(inc.txs), { state: 'none' }, null, RV.weekly(inc.txs, T))[0].text).toBe('No spending recorded yet, so there are no category shares to compare.');
  });

  test('invalid transactions are rejected with the original messages', () => {
    const cases: [TxFormState, string, string][] = [
      [form('expense', '', 'Travel'), 'amount', 'Enter an amount.'],
      [form('expense', '0', 'Travel'), 'amount', 'Amount must be more than ₹0.'],
      [form('expense', '-5', 'Travel'), 'amount', 'Amount must be positive. Choose Money in or Money out instead of a minus sign.'],
      [form('expense', 'abc', 'Travel'), 'amount', 'Use numbers only, like 150 or 150.50.'],
      [form('expense', '1.234', 'Travel'), 'amount', 'Use at most two decimal places.'],
      [form('expense', '1000001', 'Travel'), 'amount', 'That amount is beyond the supported range (up to ₹10,00,000).'],
      [form('expense', '10', ''), 'category', 'Choose a category.'],
      [form('expense', '10', 'Gifts'), 'category', 'Choose a category that matches the transaction type.'],
      [form('expense', '10', 'Travel', ''), 'date', 'Choose a date.'],
      [form('expense', '10', 'Travel', '2026-02-30'), 'date', 'That date does not exist. Check the day and month.'],
      [form('expense', '10', 'Travel', '26-12-01'), 'date', 'That date does not exist. Check the day and month.'],
      [form('expense', '10', 'Travel', d(1)), 'date', 'Completed transactions cannot be in the future.'],
      [form('expense', '10', 'Travel', '1999-12-31'), 'date', 'Choose a date from 2000 onwards.'],
      [{ ...form('expense', '10', 'Travel'), type: '' }, 'type', 'Choose Money in or Money out.'],
      [form('expense', '10', 'Travel', T, 'x'.repeat(121)), 'note', 'Keep the note under 120 characters.'],
    ];
    for (const [f, field, msg] of cases) {
      const r = addTransaction({ txs: [], goal: null }, f, T, 'x', 1);
      if (r.ok) throw new Error('accepted: ' + JSON.stringify(f));
      expect(r.errors[field as keyof typeof r.errors]).toBe(msg);
    }
    expect(addTransaction({ txs: [], goal: null }, form('expense', '₹1,000.5', 'Travel'), T, 'x', 1).tx?.amountPaise).toBe(100050);
    expect(emptyForm(T)).toEqual({ type: 'expense', amount: '', category: '', date: T, note: '' });
  });

  test('goal validation: new goals cannot be in the past; an expired goal keeps its date when edited', () => {
    expect(validateGoal({ name: '', target: '0', date: '' }, T, null, false)).toEqual({ ok: false, errors: { name: 'Give your goal a name.', target: 'Amount must be more than ₹0.', date: 'Choose a target date.' } });
    expect(validateGoal({ name: 'Bike', target: '100', date: '2026-02-30' }, T, null, false)).toMatchObject({ errors: { date: 'That date does not exist.' } });
    expect(validateGoal({ name: 'Bike', target: '100', date: d(-1) }, T, null, false)).toMatchObject({ errors: { date: 'Choose today or a later date.' } });
    expect(validateGoal({ name: 'Bike', target: '100', date: T }, T, null, false).ok).toBe(true);
    const expired: Goal = { id: 'g', name: 'Bike', targetPaise: 10000, targetDate: d(-3) };
    expect(validateGoal({ name: 'Bike v2', target: '120', date: d(-3) }, T, expired, true).ok).toBe(true);
    expect(validateGoal({ name: 'Bike v2', target: '120', date: d(-2) }, T, expired, true).ok).toBe(false);
  });

  test('goal states: expired, deadline today, achieved, never NaN or Infinity', () => {
    const l = scenarioA();
    const bal = RV.summary(l.txs).balance;
    const today = RV.goalState({ ...GOAL, targetDate: T }, bal, T);
    expect(today).toMatchObject({ state: 'today', days: 0, remaining: 255000, dailyPaise: 255000, dailyRupees: 2550 });
    const expired = RV.goalState({ ...GOAL, targetDate: d(-3) }, bal, T);
    expect(expired).toMatchObject({ state: 'expired', days: -3, dailyPaise: 0 });
    expect(goalView(GOAL, expired, bal)?.daysText).toBe('Ended 3 days ago');
    const achieved = RV.goalState({ ...GOAL, targetPaise: 200000 }, bal, T);
    expect(achieved).toMatchObject({ state: 'achieved', remaining: 0, pct: 100 });
    const gv = goalView({ ...GOAL, targetPaise: 200000 }, achieved, bal);
    expect(gv?.pctText).toBe('122%');
    expect(gv?.pctRound).toBe(100);
    expect(gv?.pctRawNote).toBe('Your balance is 123% of the target');
    for (const g of [today, expired, achieved]) {
      const v = goalView(GOAL, g, bal);
      expect(JSON.stringify(v)).not.toMatch(/NaN|Infinity/);
      expect(JSON.stringify(simView({ daily: 0, cut: 0, days: null }, GOAL, g))).not.toMatch(/NaN|Infinity/);
    }
  });

  test('same-date records: newest created first; last 7 days include today and exclude day −7', () => {
    let l: Ledger = { txs: [], goal: null };
    l = add(l, form('expense', '10', 'Travel', d(-6), 'first'));
    l = add(l, form('expense', '20', 'Travel', d(-6), 'second'));
    l = add(l, form('expense', '40', 'Travel', d(-7), 'outside'));
    l = add(l, form('expense', '5', 'Travel', T, 'today'));
    expect(RV.sortTx(l.txs).map((t) => t.note)).toEqual(['today', 'second', 'first', 'outside']);
    const wk = RV.weekly(l.txs, T);
    expect(wk.cur).toBe(3500);
    expect(wk.prev).toBe(4000);
    expect(wk.curStart).toBe(d(-6));
  });

  test('midnight rollover: the same goal needs a different daily amount the next day', () => {
    const bal = 245000;
    const before = RV.goalState(GOAL, bal, T);
    const after = RV.goalState(GOAL, bal, d(1));
    expect([before.state === 'active' && before.days, after.state === 'active' && after.days]).toEqual([25, 24]);
    expect(after.state === 'active' && after.dailyRupees).toBe(107); // ₹2,550 ÷ 24 = 106.25 → ₹107
    const r = addTransaction({ txs: [], goal: null }, form('expense', '10', 'Travel', d(1)), d(1), 'x', 1);
    expect(r.ok).toBe(true); // a date that was "future" yesterday is accepted after midnight
  });

  test('weekly comparison with no previous spending gives no percentage', () => {
    const l = add({ txs: [], goal: null }, form('expense', '100', 'Travel', T));
    const ins = insightsView(RV.summary(l.txs), { state: 'none' }, null, RV.weekly(l.txs, T));
    expect(ins.weekCalc).toBe('Previous period total is ₹0, so a percentage change is not calculated.');
    expect(ins.weekLead).not.toMatch(/%/);
  });

  test('the simulator reads the ledger and goal but never changes them', () => {
    const l = scenarioA();
    const snapshot = JSON.stringify(l);
    const gs = RV.goalState(l.goal, RV.summary(l.txs).balance, T);
    const sim = simView({ daily: 100, cut: 20, days: 10 }, l.goal, gs);
    expect(sim?.projText).toBe('₹3,650'); // ₹2,450 + (₹100 + ₹20) × 10
    expect(sim?.gapText).toBe('₹1,350');
    expect(sim?.reachText).toBe('22 days'); // ₹2,550 ÷ ₹120 = 21.25 → 22
    expect(JSON.stringify(l)).toBe(snapshot);
  });
});

describe('Sample data, import and backup', () => {
  test('sample records: added once, own records kept, removal keeps own records and the user goal', () => {
    let l: Ledger = { txs: [], goal: null };
    l = add(l, form('income', '100', 'Gifts', T, 'mine'));
    const first = addSamples(l, T);
    expect(first?.ledger.txs).toHaveLength(14);
    expect(first?.keptGoal).toBe(false);
    // RUVIA-005C: the sample goal is recognised by its saved source, not by an id link to sample records.
    expect(isSampleGoal(first!.ledger.goal)).toBe(true);
    expect(first!.ledger.goal?.source).toBe('sample');
    expect(addSamples(first!.ledger, T)).toBeNull(); // second load is refused
    const removed = removeSamples(first!.ledger).ledger;
    expect(removed.txs.map((t) => t.note)).toEqual(['mine']);
    expect(removed.goal).toBeNull();
    // A user's own goal named like the sample goal is not removed.
    const own: Goal = { id: 'g-own', name: 'Wireless headphones', targetPaise: 100, targetDate: d(5) };
    const withOwn = addSamples({ txs: l.txs, goal: own }, T)!;
    expect(withOwn.keptGoal).toBe(true);
    expect(removeSamples(withOwn.ledger).ledger.goal).toEqual(own);
  });

  test('CSV import: duplicates flagged and unticked, only ticked valid rows imported', () => {
    const existing = add({ txs: [], goal: null }, form('expense', '60', 'Food and snacks', d(-5), 'Vada pav and chai'));
    const csv = 'date,type,category,amount,note\n' +
      `${d(-5)},expense,Food and snacks,60,Vada pav and chai\n${d(-3)},expense,Travel,40,Auto\n${d(-3)},expense,Travel,40,Auto\n${d(-2)},expense,Subscriptions,-99,App\n${d(-1)},income,Rewards,100,"Prize, school"`;
    const p = RV.importPreview(csv, existing.txs, T);
    if (!p.rows) throw new Error('preview failed');
    expect(p.rows.map((r) => [r.valid, r.dup, r.include])).toEqual([
      [true, 'Already in your records', false], [true, '', true], [true, 'Repeated in this file', false], [false, '', false], [true, '', true],
    ]);
    const r = importRows(existing, p.rows, 1000);
    expect(r.added.map((t) => [t.note, t.amountPaise, t.source])).toEqual([['Auto', 4000, 'csv'], ['Prize, school', 10000, 'csv']]);
    expect(r.ledger.txs).toHaveLength(3);
  });

  test('backup: invalid files are rejected, invalid records counted', () => {
    expect(RV.validateBackup({ app: 'Other', transactions: [] }).error).toBe('This is not a RUVIA backup file.');
    expect(RV.validateBackup(null).error).toBeDefined();
    const v = RV.validateBackup({ app: 'RUVIA', version: 1, transactions: [{ id: 'a', type: 'expense', date: T, category: 'Travel', amountPaise: 100 }, { id: 'b', type: 'expense', date: '2026-13-01', category: 'Travel', amountPaise: 100 }, { id: 'c', type: 'expense', date: T, category: 'Travel', amountPaise: 1.5 }], goal: null });
    expect(v.txs?.map((t) => t.id)).toEqual(['a']);
    expect(v.bad).toBe(2);
  });
});

describe('LedgerStore persistence', () => {
  const tx1 = form('income', '500', 'Pocket money');

  test('saves the V2.1 record shape and reloads it', () => {
    const st = new MemoryStorage();
    const store = new LedgerStore(st, () => new Date('2026-12-14T05:00:00Z'));
    const r = store.commit((l) => add(l, tx1));
    expect(r).toEqual({ saved: true });
    const saved = JSON.parse(st.getItem(LEDGER_KEY)!);
    expect(Object.keys(saved)).toEqual(['app', 'version', 'savedAt', 'transactions', 'goal']);
    expect(saved).toMatchObject({ app: 'RUVIA', version: 1, savedAt: '2026-12-14T05:00:00.000Z', goal: null });
    const reopened = new LedgerStore(st);
    expect(reopened.getSnapshot().txs).toEqual(store.getSnapshot().txs);
  });

  test('a refused write (storage full) is reported, kept in memory and retried on the next change', () => {
    const st = new MemoryStorage();
    const store = new LedgerStore(st);
    st.failWrites = true;
    expect(store.commit((l) => add(l, tx1))).toEqual({ saved: false, reason: 'failed' });
    expect(store.getSnapshot()).toMatchObject({ status: 'failed', unsaved: true });
    expect(store.getSnapshot().txs).toHaveLength(1);
    expect(st.getItem(LEDGER_KEY)).toBeNull();
    st.failWrites = false;
    expect(store.commit((l) => add(l, tx1))).toEqual({ saved: true });
    expect(JSON.parse(st.getItem(LEDGER_KEY)!).transactions).toHaveLength(2);
    expect(store.getSnapshot()).toMatchObject({ status: 'ok', unsaved: false });
  });

  test('no storage at all: never reports a save', () => {
    const store = new LedgerStore(null);
    expect(store.getSnapshot().status).toBe('unavailable');
    expect(store.commit((l) => add(l, tx1))).toEqual({ saved: false, reason: 'unavailable' });
    expect(store.getSnapshot().txs).toHaveLength(1);
  });

  test('corrupt saved data is kept until the user chooses Start fresh', () => {
    const st = new MemoryStorage();
    st.setItem(LEDGER_KEY, '{"app":"RUVIA","transactions":[broken');
    const store = new LedgerStore(st);
    expect(store.getSnapshot()).toMatchObject({ status: 'corrupt', corruptRaw: '{"app":"RUVIA","transactions":[broken' });
    expect(store.commit((l) => add(l, tx1))).toEqual({ saved: false, reason: 'corrupt' });
    expect(st.getItem(LEDGER_KEY)).toBe('{"app":"RUVIA","transactions":[broken');
    expect(store.commit(() => ({ txs: [], goal: null }), { overwriteCorrupt: true })).toEqual({ saved: true });
    expect(store.getSnapshot().status).toBe('ok');
    expect(JSON.parse(st.getItem(LEDGER_KEY)!).transactions).toEqual([]);
  });

  test('invalid saved records are skipped and the original text stays downloadable', () => {
    const st = new MemoryStorage();
    const raw = JSON.stringify({ app: 'RUVIA', version: 1, savedAt: 'x', transactions: [{ id: 'a', type: 'expense', date: T, category: 'Travel', amountPaise: 100 }, { id: 'b', type: 'expense', date: T, category: 'Nope', amountPaise: 100 }], goal: null });
    st.setItem(LEDGER_KEY, raw);
    const store = new LedgerStore(st);
    expect(store.getSnapshot()).toMatchObject({ status: 'ok', skipped: 1, skippedRaw: raw });
    store.commit((l) => add(l, tx1));
    expect(store.getSnapshot().skippedRaw).toBe(raw);
  });

  test('another tab saved first: the change is applied on top, nothing from the other tab is lost', () => {
    const st = new MemoryStorage();
    const tabA = new LedgerStore(st), tabB = new LedgerStore(st);
    tabB.commit((l) => add(l, form('income', '100', 'Gifts', T, 'from tab B')));
    tabA.commit((l) => add(l, form('expense', '30', 'Travel', T, 'from tab A')));
    const notes = JSON.parse(st.getItem(LEDGER_KEY)!).transactions.map((t: { note: string }) => t.note);
    expect(notes.sort()).toEqual(['from tab A', 'from tab B']);
    expect(tabB.syncFromStorage()).toBe(true);
    expect(tabB.getSnapshot().txs).toHaveLength(2);
    expect(tabB.syncFromStorage()).toBe(false);
  });

  test('clear all writes an empty ledger and leaves other keys (theme) alone', () => {
    const st = new MemoryStorage();
    st.setItem('ruvia.theme', 'dark');
    const store = new LedgerStore(st);
    store.commit((l) => add(l, tx1));
    store.commit(() => ({ txs: [], goal: null }));
    expect(st.getItem('ruvia.theme')).toBe('dark');
    expect(JSON.parse(st.getItem(LEDGER_KEY)!)).toMatchObject({ transactions: [], goal: null });
  });
});

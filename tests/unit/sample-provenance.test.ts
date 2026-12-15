// RUVIA-005C: sample-data provenance. Samples are recognised only by what is saved with them (transaction
// source 'sample', goal source 'sample'), never by name, amount, date, category or note. Removing sample data
// must keep every record and goal the user owns.
import { describe, expect, test } from 'vitest';
import {
  categoryView, filterView, importView, removeSamplesConfirm, revalidateImportRow, sampleNotice, samplesRemovedMessage,
  NO_FILTERS,
} from '../../src/features/workspace/viewModels.ts';
import { filterTx, sampleData, summary } from '../../src/lib/finance/ledger.ts';
import { addDays } from '../../src/lib/dates/dates.ts';
import { importPreview, toCSVExport } from '../../src/lib/import/csv.ts';
import { LedgerStore } from '../../src/lib/ledger/ledgerStore.ts';
import {
  addSamples, addTransaction, deleteTransaction, importRows, isSampleGoal, keepAsOwn, legacySampleGoal, removeSamples,
  samplePlan, setGoal, undoDelete, updateTransaction, type Ledger, type TxFormState,
} from '../../src/lib/ledger/operations.ts';
import { restoreProblems, validateBackup } from '../../src/lib/storage/backup.ts';
import { LEDGER_KEY, loadLedger, serializeLedger, type StorageLike } from '../../src/lib/storage/ledgerStorage.ts';
import type { Goal } from '../../src/types/ledger.ts';

const T = '2026-12-15';
const d = (k: number) => addDays(T, k);
const form = (type: 'income' | 'expense', amount: string, category: string, date = T, note = ''): TxFormState => ({ type, amount, category, date, note });
let seq = 0;
function add(l: Ledger, f: TxFormState): Ledger {
  const r = addTransaction(l, f, T, 'u' + (++seq), 1_000_000 + seq);
  if (!r.ok) throw new Error('rejected: ' + JSON.stringify(r.errors));
  return r.ledger;
}
const loaded = (l: Ledger = { txs: [], goal: null }) => addSamples(l, T)!.ledger;
const myGoal = (name = 'Cycle'): Omit<Goal, 'id' | 'source'> => ({ name, targetPaise: 300000, targetDate: d(40) });

class MemoryStorage implements StorageLike {
  data = new Map<string, string>();
  failWrites = false;
  getItem(k: string) { return this.data.has(k) ? (this.data.get(k) as string) : null; }
  setItem(k: string, v: string) { if (this.failWrites) throw new Error('QuotaExceededError'); this.data.set(k, v); }
  removeItem(k: string) { this.data.delete(k); }
}

describe('removal keeps everything the user owns', () => {
  test('manual records before and after loading, CSV imports, restored and kept-as-own records stay; objects untouched', () => {
    let l = add({ txs: [], goal: null }, form('income', '200', 'Gifts', d(-3), 'before samples'));
    l = loaded(l);
    l = add(l, form('expense', '40', 'Travel', T, 'while samples active'));
    const pv = importPreview('date,type,category,amount,note\n' + d(-1) + ',expense,food,25,csv row', l.txs, T);
    l = importRows(l, pv.rows!, 2_000_000).ledger;
    const pizza = l.txs.find((t) => t.note === 'Pizza night share')!;
    l = keepAsOwn(l, pizza.id)!;
    const mine = l.txs.filter((t) => t.source !== 'sample');
    expect(mine.map((t) => t.source).sort()).toEqual(['csv', 'manual', 'manual', 'manual']);
    const plan = samplePlan(l);
    expect(plan).toMatchObject({ samples: 12, own: 4, any: true });
    const r = removeSamples(l);
    expect(r.ledger.txs).toEqual(mine);
    r.ledger.txs.forEach((t, i) => expect(t).toBe(mine[i])); // the very same objects: nothing rewritten
    expect(r.plan.samples).toBe(12);
  });

  test('an edited sample stays a sample (and is removed) unless explicitly kept', () => {
    let l = loaded();
    const s = l.txs[3];
    const e = updateTransaction(l, s.id, { ...form('expense', '999', 'Shopping', s.date, 'I changed this') }, T);
    expect(e.ok && e.tx.source).toBe('sample');
    l = e.ledger!;
    expect(removeSamples(l).ledger.txs.some((t) => t.id === s.id)).toBe(false);
  });

  test('keep as my own: id, values and creation kept; survives storage and backup; only for samples', () => {
    const l0 = loaded();
    const s = l0.txs[0];
    const l = keepAsOwn(l0, s.id)!;
    const kept = l.txs.find((t) => t.id === s.id)!;
    expect(kept).toEqual({ ...s, source: 'manual' });
    expect(keepAsOwn(l, s.id)).toBeNull(); // already own
    expect(keepAsOwn(l, 'missing')).toBeNull();
    const st = new MemoryStorage();
    st.setItem(LEDGER_KEY, serializeLedger(l.txs, l.goal));
    const back = loadLedger(st);
    expect(back.status === 'ok' && back.txs.find((t) => t.id === s.id)?.source).toBe('manual');
    expect(removeSamples(back.status === 'ok' ? { txs: back.txs, goal: back.goal } : l).ledger.txs.map((t) => t.id)).toEqual([s.id]);
  });

  test('load → remove → load again → remove: no duplicates, own records identical each time', () => {
    let l = add({ txs: [], goal: null }, form('income', '1000', 'Pocket money'));
    const own = l.txs.slice();
    l = loaded(l);
    expect(addSamples(l, T)).toBeNull(); // loading twice is refused
    l = removeSamples(l).ledger;
    expect(l.txs).toEqual(own);
    const again = removeSamples(l);
    expect(again.plan.any).toBe(false); // removing twice changes nothing
    expect(again.ledger.txs).toEqual(own);
    l = loaded(l);
    expect(l.txs.filter((t) => t.source === 'sample')).toHaveLength(13);
    expect(new Set(l.txs.map((t) => t.id)).size).toBe(l.txs.length);
    expect(removeSamples(l).ledger.txs).toEqual(own);
  });

  test('deleting every sample by hand leaves nothing to remove but the untouched sample goal', () => {
    let l = loaded();
    for (const t of l.txs.slice()) l = deleteTransaction(l, t.id).ledger;
    expect(samplePlan(l)).toMatchObject({ samples: 0, any: true });
    expect(samplePlan(l).goalRemoved?.name).toBe('Wireless headphones');
    expect(removeSamples(l).ledger.goal).toBeNull();
  });
});

describe('goal ownership (brief §07, rules 1–6)', () => {
  test('1. loading samples keeps an existing user goal, and removing them keeps it', () => {
    const g = setGoal({ txs: [], goal: null }, myGoal(), 'g1', false);
    const r = addSamples(g, T)!;
    expect(r.keptGoal).toBe(true);
    expect(r.ledger.goal).toEqual(g.goal);
    expect(removeSamples(r.ledger).ledger.goal).toEqual(g.goal);
  });
  test('2. an untouched sample goal is removed', () => {
    const l = loaded();
    expect(isSampleGoal(l.goal)).toBe(true);
    expect(removeSamples(l).ledger.goal).toBeNull();
  });
  test('3. a goal the user created is kept', () => {
    const l = setGoal(loaded({ txs: [], goal: null }), myGoal(), 'g9', false); // created (replacing the sample goal)
    expect(l.goal).toMatchObject({ id: 'g9', source: 'user' });
    expect(removeSamples(l).ledger.goal).toEqual(l.goal);
  });
  test('4. a personalised sample goal becomes the user\'s own; saving it unchanged keeps it a sample', () => {
    const l = loaded();
    const g = l.goal!;
    const same = setGoal(l, { name: g.name, targetPaise: g.targetPaise, targetDate: g.targetDate }, 'x', true);
    expect(same.goal).toEqual(g);
    for (const change of [{ name: 'My new cycle' }, { targetPaise: 450000 }, { targetDate: d(30) }]) {
      const p = setGoal(l, { name: g.name, targetPaise: g.targetPaise, targetDate: g.targetDate, ...change }, 'x', true);
      expect(p.goal).toMatchObject({ id: g.id, source: 'user', ...change });
      expect(removeSamples(p).ledger.goal).toEqual(p.goal);
    }
  });
  test('5. the sample goal stays identifiable after its sample records are deleted one by one', () => {
    let l = loaded();
    l = { txs: l.txs.slice(0, 2), goal: l.goal };
    l = deleteTransaction(deleteTransaction(l, l.txs[0].id).ledger, l.txs[1].id).ledger;
    expect(isSampleGoal(l.goal)).toBe(true);
  });
  test('6. a user goal with the sample goal\'s name is never removed', () => {
    const own = setGoal({ txs: [], goal: null }, { name: 'Wireless headphones', targetPaise: 500000, targetDate: d(25) }, 'g5', false).goal!;
    const l = addSamples({ txs: [], goal: own }, T)!.ledger;
    expect(removeSamples(l).ledger.goal).toEqual(own);
  });
  test('legacy goal (no source) linked to sample records by id is kept, and the plan says why', () => {
    const sd = sampleData(T);
    const legacy: Goal = { id: sd.goal.id, name: sd.goal.name, targetPaise: sd.goal.targetPaise, targetDate: sd.goal.targetDate };
    const l = { txs: sd.txs, goal: legacy };
    expect(legacySampleGoal(legacy, sd.txs)).toBe(true);
    const plan = samplePlan(l);
    expect(plan).toMatchObject({ goalRemoved: null, goalKeptLegacy: true });
    expect(removeSamples(l).ledger.goal).toEqual(legacy);
    expect(removeSamplesConfirm(plan).body).toContain('set before RUVIA labelled sample goals');
  });
});

describe('stale Undo cannot bring back removed sample data', () => {
  test('a sample deleted, then samples removed: Undo restores nothing', () => {
    let l = loaded();
    const del = deleteTransaction(l, l.txs[5].id);
    l = removeSamples(del.ledger).ledger;
    const u = undoDelete(l, del.deleted!, true);
    expect(u.restored).toBe(false);
    expect(u.ledger).toBe(l);
  });
  test('the last sample record deleted while the sample goal remains, then removal: not restored', () => {
    let l = loaded();
    for (const t of l.txs.slice(1)) l = deleteTransaction(l, t.id).ledger;
    const del = deleteTransaction(l, l.txs[0].id);
    l = removeSamples(del.ledger).ledger;
    expect(undoDelete(l, del.deleted!, true).restored).toBe(false);
  });
  test('ordinary Undo still works for own and sample records', () => {
    let l = add(loaded(), form('expense', '15', 'Food and snacks', T, 'mine'));
    const mine = deleteTransaction(l, l.txs[13].id);
    expect(undoDelete(mine.ledger, mine.deleted!, true)).toMatchObject({ restored: true });
    const smp = deleteTransaction(l, l.txs[0].id);
    l = add(smp.ledger, form('income', '5', 'Gifts')); // added before undoing
    const u = undoDelete(l, smp.deleted!, true);
    expect(u.restored).toBe(true);
    expect(u.ledger.txs).toHaveLength(15);
  });
});

describe('storage, backups and older data', () => {
  test('goal provenance survives saving and loading; older goals without it still load', () => {
    const l = loaded();
    const st = new MemoryStorage();
    st.setItem(LEDGER_KEY, serializeLedger(l.txs, l.goal));
    const back = loadLedger(st);
    expect(back.status === 'ok' && back.goal?.source).toBe('sample');
    const old = { app: 'RUVIA', version: 1, savedAt: 'x', transactions: [], goal: { id: 'g1', name: 'Old', targetPaise: 100, targetDate: T } };
    st.setItem(LEDGER_KEY, JSON.stringify(old));
    const o = loadLedger(st);
    expect(o.status === 'ok' && o.goal).toEqual({ id: 'g1', name: 'Old', targetPaise: 100, targetDate: T });
    expect(isSampleGoal(o.status === 'ok' ? o.goal : null)).toBe(false);
  });
  test('an unknown owner value is dropped on load and refused on restore', () => {
    const file = (source: unknown) => ({ app: 'RUVIA', version: 1, exportedAt: 'x', transactions: [], goal: { id: 'g1', name: 'G', targetPaise: 100, targetDate: T, source } });
    expect(validateBackup(file('robot')).goal).toEqual({ id: 'g1', name: 'G', targetPaise: 100, targetDate: T });
    expect(restoreProblems(file('robot'), T)).toEqual(['the goal has an unknown owner']);
    expect(restoreProblems(file('sample'), T)).toEqual([]);
    expect(restoreProblems(file('user'), T)).toEqual([]);
    expect(restoreProblems(file(undefined), T)).toEqual([]);
  });
  test('a backup of mixed data restores with every record\'s and the goal\'s ownership intact', () => {
    let l = add(loaded(), form('income', '1000', 'Pocket money', T, 'mine'));
    l = setGoal(l, { ...myGoal('My new cycle') }, 'x', true);
    const backup = JSON.parse(JSON.stringify({ app: 'RUVIA', version: 1, exportedAt: 'x', transactions: l.txs, goal: l.goal }));
    expect(restoreProblems(backup, T)).toEqual([]);
    const v = validateBackup(backup);
    expect(v.goal).toEqual(l.goal);
    const after = removeSamples({ txs: v.txs!, goal: v.goal! }).ledger;
    expect(after.txs.map((t) => t.note)).toEqual(['mine']);
    expect(after.goal?.name).toBe('My new cycle');
  });
  test('cross-tab: removal in a tab that has not seen a new record keeps that record', () => {
    const st = new MemoryStorage();
    const tabA = new LedgerStore(st), tabB = new LedgerStore(st);
    tabA.commit((l) => loaded(l));
    tabB.syncFromStorage();
    tabA.commit((l) => add(l, form('expense', '30', 'Travel', T, 'added in tab A')));
    // Tab B still shows the old ledger, then removes samples.
    expect(tabB.getSnapshot().txs.some((t) => t.note === 'added in tab A')).toBe(false);
    tabB.commit((l) => removeSamples(l).ledger);
    const saved = loadLedger(st);
    expect(saved.status === 'ok' && saved.txs.map((t) => t.note)).toEqual(['added in tab A']);
  });
  test('failed write during removal: nothing saved, the screen says so, the next change saves it', () => {
    const st = new MemoryStorage();
    const store = new LedgerStore(st);
    store.commit((l) => add(loaded(l), form('income', '50', 'Gifts', T, 'mine')));
    const before = st.getItem(LEDGER_KEY);
    st.failWrites = true;
    const r = store.commit((l) => removeSamples(l).ledger);
    expect(r).toEqual({ saved: false, reason: 'failed' });
    expect(st.getItem(LEDGER_KEY)).toBe(before);
    expect(store.getSnapshot()).toMatchObject({ unsaved: true, status: 'failed' });
    st.failWrites = false;
    store.commit((l) => l);
    const saved = loadLedger(st);
    expect(saved.status === 'ok' && saved.txs.map((t) => t.note)).toEqual(['mine']);
  });
});

describe('messages, notice, filters and CSV', () => {
  test('confirmation and result use the live counts and goal fate', () => {
    let l = loaded();
    l = deleteTransaction(l, l.txs[0].id).ledger; // the user already deleted one sample
    for (const n of ['a', 'b', 'c', 'd', 'e']) l = add(l, form('expense', '10', 'Travel', T, n));
    const p = samplePlan(l);
    expect(removeSamplesConfirm(p)).toMatchObject({ title: 'Remove sample data?', label: 'Remove sample data', danger: true });
    expect(removeSamplesConfirm(p).body).toMatch(/^12 fictional sample transactions will be removed\. Your 5 own transactions stay exactly as they are\. The unchanged sample goal “Wireless headphones” will be removed too\./);
    expect(samplesRemovedMessage(removeSamples(l).plan)).toBe('12 sample transactions removed. Your 5 own transactions are unchanged. The unchanged sample goal “Wireless headphones” was removed too.');
    const kept = setGoal(l, myGoal('My new cycle'), 'x', true);
    expect(samplesRemovedMessage(removeSamples(kept).plan)).toContain('Your savings goal “My new cycle” is kept.');
    expect(samplesRemovedMessage(samplePlan({ txs: [], goal: null }))).toBe('There was no sample data left to remove. Nothing was changed.');
  });
  test('notice: only while sample data is active, mixed state stated plainly', () => {
    expect(sampleNotice(samplePlan({ txs: [], goal: null }))).toBeNull();
    expect(sampleNotice(samplePlan(loaded()))!.text).toBe('Your totals include 13 fictional example records, labelled SAMPLE.');
    const mixed = sampleNotice(samplePlan(add(loaded(), form('income', '1', 'Gifts'))))!;
    expect(mixed).toMatchObject({ mixed: true, text: 'Your totals include 13 fictional sample records and 1 record of your own.' });
  });
  test('source filter shows own or sample records only, and counts as a filter', () => {
    const l = add(loaded(), form('income', '1', 'Gifts', T, 'mine'));
    expect(filterTx(l.txs, { source: 'own' }, T).map((t) => t.note)).toEqual(['mine']);
    expect(filterTx(l.txs, { source: 'sample' }, T)).toHaveLength(13);
    const fv = filterView({ ...NO_FILTERS, source: 'own' }, 1, 14);
    expect(fv).toMatchObject({ active: true, countText: 'Showing 1 of 14 records' });
    expect(fv.chips[0]).toMatchObject({ label: 'Your records only', clear: { source: 'all' } });
  });
  test('CSV: own export has the usual columns; the full export marks samples and they come back unticked', () => {
    const l = add(loaded(), form('expense', '120', 'Food and snacks', T, 'my lunch'));
    const own = toCSVExport(l.txs.filter((t) => t.source !== 'sample'));
    expect(own.split('\n')).toEqual(['date,type,category,amount,note', T + ',expense,Food and snacks,120.00,my lunch']);
    const all = toCSVExport(l.txs, { withSource: true });
    expect(all.split('\n')[0]).toBe('date,type,category,amount,note,source');
    expect(all.split('\n').filter((x) => x.endsWith(',sample'))).toHaveLength(13);
    const pv = importPreview(all, [], T);
    const rows = pv.rows!;
    expect(rows.filter((r) => r.sample).every((r) => !r.include)).toBe(true);
    expect(rows.filter((r) => !r.sample).map((r) => r.include)).toEqual([true]);
    expect(importView(rows).rows.find((r) => r.status === 'Sample record')?.detail).toMatch(/marked as a fictional sample/);
    // Ticking one explicitly imports it as the user's own; editing another keeps it unticked.
    const i = rows.findIndex((r) => r.sample);
    const ticked = revalidateImportRow(rows, i, { include: true }, [], T);
    expect(ticked[i].include).toBe(true);
    const edited = revalidateImportRow(rows, i + 1, { note: 'edited' }, [], T);
    expect(edited[i + 1].include).toBe(false);
    // Rows equal to a loaded sample are flagged as such, not as the user's records.
    const again = importPreview(all, l.txs, T).rows!;
    expect(again.find((r) => r.form.note === 'my lunch')?.dup).toBe('Already in your records');
    expect(again.filter((r) => r.sample).every((r) => r.dup === 'Matches a sample record')).toBe(true);
  });
  test('rounded shares: the chart says when whole percentages do not add up to 100', () => {
    let l: Ledger = { txs: [], goal: null };
    for (const c of ['Travel', 'Shopping', 'Entertainment']) l = add(l, form('expense', '100', c));
    expect(categoryView(summary(l.txs), null).roundNote).toBe('Shares are rounded to whole percentages, so they add up to 99% here. The rupee amounts are exact.');
    l = add({ txs: [], goal: null }, form('expense', '120', 'Food and snacks'));
    l = add(l, form('expense', '80', 'Travel'));
    expect(categoryView(summary(l.txs), null).roundNote).toBe('');
  });
});

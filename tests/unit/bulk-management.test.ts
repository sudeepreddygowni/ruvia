// RUVIA-005E: bulk deletion, safe Undo, Clear history, import batches and the large-statement review model.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { filterTx, sampleData } from '../../src/lib/finance/ledger';
import { importPreview } from '../../src/lib/import/csv';
import {
  addSamples, batchList, clearHistory, deleteMany, importRows, removeBatch, removeSamples, restoreMany, safeImportName, setGoal,
  updateTransaction, type Ledger,
} from '../../src/lib/ledger/operations';
import { backupText, batchRef, restoreProblems, validateBackup } from '../../src/lib/storage/backup';
import { serializeLedger } from '../../src/lib/storage/ledgerStorage';
import {
  bulkDeleteConfirm, bulkDeletedMessage, eligibleRow, impact, importMatches, importStatus, importView, restoredMessage, revalidateImportRow,
  selectImportRows,
} from '../../src/features/workspace/viewModels';
import type { Transaction } from '../../src/types/ledger';

const TODAY = '2026-12-15';
const STRESS = readFileSync(new URL('../fixtures/RUVIA_Stress_Test_Statement.csv', import.meta.url), 'utf8');

const tx = (id: string, over: Partial<Transaction> = {}): Transaction =>
  ({ id, date: '2026-12-10', type: 'expense', category: 'Travel', amountPaise: 5000, note: 'Bus', source: 'manual', created: 1, ...over });
const L = (txs: Transaction[], goal: Ledger['goal'] = null): Ledger => ({ txs, goal });
const userGoal = { id: 'g1', name: 'New cycle', targetPaise: 500000, targetDate: '2027-06-01', source: 'user' as const };

function importStress(l: Ledger, now = 1797000000000, id = 'bstress') {
  const p = importPreview(STRESS, l.txs, TODAY);
  if (!p.rows) throw new Error('no rows');
  return importRows(l, p.rows, now, { id, name: 'RUVIA_Stress_Test_Statement.csv' });
}

describe('owner stress statement (independently recalculated)', () => {
  it('is the owner’s file, unchanged', () => {
    expect(createHash('sha256').update(readFileSync(new URL('../fixtures/RUVIA_Stress_Test_Statement.csv', import.meta.url))).digest('hex'))
      .toBe('3cd73a5a93d11f08242e4f5cd4d6886ca3d6bb16ffdfaa1ee6ce3b2e4276a73e');
  });
  it('148 rows: 120 selected, 12 need a fix, 12 duplicates, 4 excluded samples; the four statuses add up to every row', () => {
    const p = importPreview(STRESS, [], TODAY);
    const v = importView(p.rows!, 0);
    expect([v.nRows, v.nOk, v.nBad, v.nDup]).toEqual([148, 120, 12, 12]);
    expect(v.count).toEqual({ ready: 120, bad: 12, dup: 12, sample: 4 });
    expect(v.count.ready + v.count.bad + v.count.dup + v.count.sample).toBe(v.nRows);
    expect(v.nExcluded).toBe(28);
    expect(v.money).toEqual({ inP: 2651120, outP: 1815984, net: 835136, before: 0, after: 835136 });
  });
  it('importing the default selection adds exactly 120 records with one batch', () => {
    const r = importStress(L([]));
    expect(r.added).toHaveLength(120);
    expect(r.skipped).toBe(0);
    const m = impact(r.ledger.txs);
    expect([m.inP, m.outP, m.net]).toEqual([2651120, 1815984, 835136]);
    expect(new Set(r.ledger.txs.map((t) => t.batch!.id))).toEqual(new Set(['bstress']));
    expect(r.ledger.txs[0].batch).toEqual({ id: 'bstress', name: 'RUVIA_Stress_Test_Statement.csv', at: 1797000000000, n: 120 });
    // Multiline, quoted, Unicode notes arrive as plain text, unchanged.
    expect(r.ledger.txs.map((t) => t.note)).toEqual(expect.arrayContaining(['Cinema booking\nFictional reference: DEMO-11', 'Auto ride — తెలుగు', 'Movie, snacks and "special" ticket']));
  });
});

describe('import review model', () => {
  const rows = importPreview(STRESS, [], TODAY).rows!;
  it('bulk select never ticks a row that needs a fix, a duplicate or a sample', () => {
    const none = selectImportRows(rows, 'none');
    expect(none.filter((r) => r.include)).toHaveLength(0);
    const all = selectImportRows(none, 'eligible');
    expect(all.filter((r) => r.include)).toHaveLength(120);
    expect(all.filter((r) => r.include && !eligibleRow(r))).toHaveLength(0);
  });
  it('select eligible in the current view touches only those rows and keeps explicit overrides', () => {
    let r = selectImportRows(rows, 'none');
    r = revalidateImportRow(r, rows.findIndex((x) => x.sample), { include: true }, [], TODAY); // explicit sample override
    const within = new Set(r.map((x, i) => [x, i] as const).filter(([x]) => importMatches(x, 'metro')).map(([, i]) => i));
    const after = selectImportRows(r, 'eligibleIn', within);
    expect(after.filter((x) => x.include && !x.sample).every((x) => importMatches(x, 'metro'))).toBe(true);
    expect(after.filter((x) => x.include && x.sample)).toHaveLength(1);
    expect(after.filter((x) => x.include && !x.valid)).toHaveLength(0);
  });
  it('a corrected row changes status and the money preview at once; editing a duplicate’s original frees it', () => {
    const bad = rows.findIndex((x) => x.line === 135); // zero amount
    expect(importStatus(rows[bad])).toBe('bad');
    const fixed = revalidateImportRow(rows, bad, { amount: '12.50' }, [], TODAY);
    expect(importStatus(fixed[bad])).toBe('ready');
    expect(fixed[bad].include).toBe(true);
    expect(importView(fixed).money.outP).toBe(1815984 + 1250);
    // Line 123 repeats line 2; changing line 2's amount makes 123 a normal row again.
    const orig = rows.findIndex((x) => x.line === 2), dup = rows.findIndex((x) => x.line === 123);
    const moved = revalidateImportRow(rows, orig, { amount: '501' }, [], TODAY);
    expect(moved[dup].dup).toBe('');
  });
  it('rows report the file line they start on, also after a note spanning two lines', () => {
    expect(rows.find((x) => x.form.note.startsWith('Cinema booking'))!.line).toBe(95);
    expect(rows.find((x) => x.form.note === 'Practice workbook / EXP-87')!.line).toBe(111); // was 110 before RUVIA-005E
    expect(rows.find((x) => x.form.note === 'INVALID 01 - zero')!.line).toBe(135);
    expect(rows.find((x) => x.form.note === 'Fictional prize test')!.line).toBe(150);
  });
  it('search covers note, category, date and type words', () => {
    const r = rows.find((x) => x.line === 30)!; // 2026-12-15, DR, Food and snacks, "Lunch, chai, and samosa"
    for (const q of ['samosa', 'food and', '2026-12-15', 'money out', 'expense']) expect(importMatches(r, q)).toBe(true);
    expect(importMatches(r, 'quiz')).toBe(false);
  });
});

describe('import against the latest ledger', () => {
  it('skips a row that another tab saved meanwhile; an explicit duplicate override is still imported', () => {
    const p = importPreview(STRESS, [], TODAY).rows!;
    // Meanwhile another tab saved the same record as line 2.
    const other: Transaction = { id: 'other', date: '2026-12-03', type: 'income', category: 'Other income', amountPaise: 50050, note: 'Refund from school club / INC-24', source: 'manual' };
    const r = importRows(L([other]), p, 5, { id: 'b1', name: 'x.csv' });
    expect(r.added).toHaveLength(119);
    expect(r.skipped).toBe(1);
    const override = revalidateImportRow(p, p.findIndex((x) => x.line === 123), { include: true }, [], TODAY);
    expect(importRows(L([]), override, 5).added).toHaveLength(121);
  });
  it('file names are stored without folders or control characters, at most 80 characters', () => {
    expect(safeImportName('C:\\Users\\a\\statement.csv')).toBe('statement.csv');
    expect(safeImportName('/tmp/x/\u0007bad\nname.csv')).toBe('badname.csv');
    expect(safeImportName('')).toBe('CSV statement');
    expect(safeImportName('a'.repeat(200))).toHaveLength(80);
  });
});

describe('bulk deletion and Undo', () => {
  it('removes exactly the chosen ids, never look-alike records', () => {
    const twin = tx('b'); // same date, type, category, amount and note as "a"
    const r = deleteMany(L([tx('a'), twin, tx('c', { amountPaise: 1 })]), ['a', 'gone']);
    expect(r.ledger.txs.map((t) => t.id)).toEqual(['b', 'c']);
    expect(r.removed.map((t) => t.id)).toEqual(['a']);
  });
  it('owner example: delete 120, add ₹500, Undo → the 120 return and the ₹500 record stays', () => {
    const imported = importStress(L([], userGoal)).ledger;
    const del = deleteMany(imported, imported.txs.map((t) => t.id));
    expect(del.ledger.txs).toHaveLength(0);
    expect(del.ledger.goal).toEqual(userGoal);
    const added = L([tx('new500', { type: 'income', category: 'Gifts', amountPaise: 50000 })], userGoal);
    const u = restoreMany(added, del.removed, del.guard);
    expect(u.restored).toBe(120);
    expect(u.ledger.txs).toHaveLength(121);
    expect(u.ledger.txs[0].id).toBe('new500');
    // Every field, including creation time and import provenance, comes back exactly.
    const byId = new Map(u.ledger.txs.map((t) => [t.id, t]));
    for (const t of imported.txs) expect(byId.get(t.id)).toEqual(t);
  });
  it('never duplicates ids, refuses after the ledger was replaced, skips samples after sample removal', () => {
    const base = L([tx('a'), tx('b'), tx('c')]);
    const del = deleteMany(base, ['a']);
    expect(restoreMany(L([tx('a'), tx('b')]), del.removed, del.guard)).toMatchObject({ restored: 0, present: 1, refused: false });
    // Backup restore / Delete all elsewhere: none of the survivors b, c exist any more.
    expect(restoreMany(L([tx('z')]), del.removed, del.guard)).toMatchObject({ refused: true, restored: 0 });
    // Samples deleted together with own records while other samples stayed; then "Remove sample data".
    const withSamples = addSamples(L([tx('own1')]), TODAY)!.ledger;
    const sampleIds = withSamples.txs.filter((t) => t.source === 'sample').map((t) => t.id);
    const d2 = deleteMany(withSamples, [sampleIds[0], 'own1']);
    const later = removeSamples(d2.ledger).ledger;
    const u = restoreMany(later, d2.removed, d2.guard);
    expect(u.restored).toBe(1);
    expect(u.skippedSamples).toBe(1);
    expect(restoredMessage(u)).toBe('1 transaction restored. 1 sample record was not restored because sample data was removed since.');
  });
  it('confirmation states counts, money, samples and what is kept', () => {
    const sel = [tx('a', { type: 'income', category: 'Gifts', amountPaise: 100000 }), tx('b', { amountPaise: 20000 }), tx('s', { source: 'sample', amountPaise: 3000 })];
    const c = bulkDeleteConfirm(sel);
    expect(c.title).toBe('Delete 3 selected transactions?');
    expect(c.label).toBe('Delete 3 transactions');
    expect(c.body).toBe('1 money-in record (₹1,000.00) and 2 money-out records (₹230.00). Your balance goes down by ₹770.00. 1 of them is a fictional sample record. Only the selected records are removed; every other record stays exactly as it is. Your savings goal and appearance settings are kept. You can undo straight after.');
    expect(c.backup).toBe(false);
    expect(bulkDeleteConfirm(Array.from({ length: 10 }, (_, i) => tx('x' + i))).backup).toBe(true);
    expect(bulkDeletedMessage(118, 120)).toBe('118 transactions deleted. 2 selected records were already gone. Every total was recalculated.');
  });
});

describe('Clear transaction history', () => {
  it('keeps or removes the goal by choice, keeps records added after the dialog opened, Undo brings the goal back', () => {
    const l = L([tx('a'), tx('b')], userGoal);
    const keep = clearHistory(l, ['a', 'b'], false);
    expect(keep.ledger).toEqual({ txs: [], goal: userGoal });
    const late = L([tx('a'), tx('b'), tx('late')], userGoal);
    const rm = clearHistory(late, ['a', 'b'], true);
    expect(rm.ledger).toEqual({ txs: [tx('late')], goal: null });
    expect(rm.kept).toBe(1);
    const u = restoreMany(rm.ledger, rm.removed, rm.guard, rm.goalRemoved);
    expect(u.ledger.goal).toEqual(userGoal);
    expect(u.ledger.txs.map((t) => t.id)).toEqual(['late', 'a', 'b']);
    // A goal set since is never replaced by the Undo.
    const other = { ...userGoal, id: 'g2', name: 'Other' };
    expect(restoreMany({ txs: rm.ledger.txs, goal: other }, rm.removed, rm.guard, rm.goalRemoved).ledger.goal).toEqual(other);
  });
});

describe('import batches', () => {
  it('scenario B: two imports and two manual records; removing each import keeps everything else', () => {
    const csv = (n: string) => 'date,type,category,amount,note\n2026-12-01,expense,Travel,10,' + n + ' one\n2026-12-02,income,Gifts,20,' + n + ' two';
    const p1 = importPreview(csv('first'), [], TODAY).rows!;
    let l = importRows(L([], userGoal), p1, 100, { id: 'b1', name: 'first.csv' }).ledger;
    l = L(l.txs.concat([tx('m1', { type: 'income', category: 'Pocket money', amountPaise: 100000, note: 'Pocket money' }), tx('m2', { amountPaise: 20000, note: 'Lunch' })]), l.goal);
    l = addSamples(l, TODAY)!.ledger;
    const p2 = importPreview(csv('second'), l.txs, TODAY).rows!;
    l = importRows(l, p2, 200, { id: 'b2', name: 'second.csv' }).ledger;
    expect(batchList(l.txs).map((b) => [b.name, b.present])).toEqual([['second.csv', 2], ['first.csv', 2]]);
    const r1 = removeBatch(l, 'b1');
    expect(r1.removed.map((t) => t.note)).toEqual(['first one', 'first two']);
    expect(r1.ledger.goal).toEqual(userGoal);
    expect(r1.ledger.txs.filter((t) => t.source === 'sample')).toHaveLength(13);
    const r2 = removeBatch(removeSamples(r1.ledger).ledger, 'b2');
    expect(r2.ledger.txs.map((t) => t.id)).toEqual(['m1', 'm2']);
    expect(impact(r2.ledger.txs)).toMatchObject({ inP: 100000, outP: 20000, net: 80000 });
  });
  it('an edited imported record is marked and can be kept when its import is removed', () => {
    const p = importPreview('date,type,category,amount,note\n2026-12-01,expense,Travel,10,a\n2026-12-02,expense,Travel,20,b', [], TODAY).rows!;
    let l = importRows(L([]), p, 1, { id: 'b1', name: 'x.csv' }).ledger;
    const id = l.txs[0].id;
    const same = updateTransaction(l, id, { type: 'expense', amount: '10', category: 'Travel', date: '2026-12-01', note: 'a' }, TODAY);
    expect(same.ok && same.tx.batch!.edited).toBeUndefined(); // saving unchanged is not an edit
    const ed = updateTransaction(l, id, { type: 'expense', amount: '12', category: 'Travel', date: '2026-12-01', note: 'a' }, TODAY);
    if (!ed.ok) throw new Error('edit failed');
    l = ed.ledger;
    const b = batchList(l.txs)[0];
    expect([b.edited, b.editedIds]).toEqual([1, [id]]);
    expect(removeBatch(l, 'b1', b.editedIds).ledger.txs.map((t) => t.id)).toEqual([id]);
    expect(removeBatch(l, 'b1').ledger.txs).toHaveLength(0);
  });
  it('records imported before RUVIA-005E have no batch and are never given one', () => {
    const old = tx('c1', { source: 'csv' });
    expect(batchList([old])).toEqual([]);
    const loaded = validateBackup(JSON.parse(serializeLedger([old], null)));
    expect(loaded.txs![0].batch).toBeUndefined();
    expect(Object.keys(JSON.parse(serializeLedger([old], null)))).toEqual(['app', 'version', 'savedAt', 'transactions', 'goal']);
  });
  it('filters Transactions by import', () => {
    const a = tx('a', { batch: { id: 'b1', name: 'x', at: 1, n: 1 } });
    expect(filterTx([a, tx('b')], { batch: 'b1' }, TODAY).map((t) => t.id)).toEqual(['a']);
  });
});

describe('storage and backups keep import provenance', () => {
  const b = { id: 'b1', name: 'x.csv', at: 5, n: 2 };
  it('saved and backed-up records keep their batch; malformed details are dropped on load and refused on restore', () => {
    const txs = [tx('a', { batch: b }), tx('b', { batch: { ...b, edited: true } })];
    const back = validateBackup(JSON.parse(backupText(txs, userGoal)));
    expect(back.txs).toEqual(txs);
    expect(restoreProblems(JSON.parse(backupText(txs, userGoal)), TODAY)).toEqual([]);
    const evil = JSON.parse(backupText([tx('a', { batch: { id: '<script>', name: 'x', at: 1, n: 1 } })], null));
    expect(validateBackup(evil).txs![0].batch).toBeUndefined();
    expect(restoreProblems(evil, TODAY)).toEqual(['record 1 has invalid import details']);
    expect(batchRef({ ...b, n: 0 })).toBeNull();
    expect(batchRef({ ...b, edited: 'yes' })).toBeNull();
  });
  it('a backup made before RUVIA-005E still restores unchanged', () => {
    const sd = sampleData(TODAY);
    const legacy = { app: 'RUVIA', version: 1, exportedAt: '2026-12-01T00:00:00Z', transactions: sd.txs, goal: { ...sd.goal, source: undefined } };
    expect(restoreProblems(legacy, TODAY)).toEqual([]);
    expect(validateBackup(legacy).txs).toEqual(sd.txs.map((t) => ({ ...t, created: t.created || 0 }))); // unchanged V2.1 rule: missing created → 0
  });
  it('the goal is never touched by bulk deletion or import removal', () => {
    const g = setGoal(L([]), { name: 'Cycle', targetPaise: 1000, targetDate: '2027-01-01' }, 'g9', false).goal;
    const l = L([tx('a', { batch: b }), tx('b')], g);
    expect(deleteMany(l, ['a', 'b']).ledger.goal).toBe(g);
    expect(removeBatch(l, 'b1').ledger.goal).toBe(g);
  });
});

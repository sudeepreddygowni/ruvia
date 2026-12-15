// RUVIA-005F: an Undo never brings deleted records back into a ledger that was replaced or emptied since, in this
// tab or another. Two LedgerStore instances over one storage stand for two browser tabs (each commit re-reads what
// the other saved, as in the browser). The first test reproduces the RUVIA-005E defect with the old guard alone.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { importPreview } from '../../src/lib/import/csv';
import { LedgerStore, type CommitOptions } from '../../src/lib/ledger/ledgerStore';
import {
  addSamples, clearHistory, deleteMany, deleteTransaction, importRows, removeBatch, removeSamples, restoreMany, undoDelete,
  type Ledger, type UndoGuard,
} from '../../src/lib/ledger/operations';
import { backupText } from '../../src/lib/storage/backup';
import { LEDGER_KEY, RESET_KEY, type StorageLike } from '../../src/lib/storage/ledgerStorage';
import type { Goal, Transaction } from '../../src/types/ledger';

class MemoryStorage implements StorageLike {
  data = new Map<string, string>();
  failWrites = false;
  getItem(k: string) { return this.data.has(k) ? (this.data.get(k) as string) : null; }
  setItem(k: string, v: string) { if (this.failWrites) throw new Error('QuotaExceededError'); this.data.set(k, v); }
  removeItem(k: string) { this.data.delete(k); }
}

const STRESS = readFileSync(new URL('../fixtures/RUVIA_Stress_Test_Statement.csv', import.meta.url), 'utf8');
const goal: Goal = { id: 'g1', name: 'Fictional laptop', targetPaise: 500000, targetDate: '2027-03-01', source: 'user' };
const tx = (id: string, over: Partial<Transaction> = {}): Transaction =>
  ({ id, date: '2026-12-10', type: 'income', category: 'Gifts', amountPaise: 50000, note: 'Fictional ' + id, source: 'manual', created: 1, ...over });
const backup: Transaction[] = [tx('bk1', { note: 'Backup gift' }), tx('bk2', { type: 'expense', category: 'Travel', amountPaise: 2000, note: 'Backup bus' })];

/** Two tabs over one browser storage, with the stress statement imported in tab A. */
function twoTabs() {
  const st = new MemoryStorage();
  const a = new LedgerStore(st), b = new LedgerStore(st);
  a.commit((l) => importRows(l, importPreview(STRESS, [], '2026-12-15').rows!, 1797000000000, { id: 'bstress', name: 'stress.csv' }).ledger);
  a.commit((l) => ({ txs: l.txs, goal }));
  return { st, a, b };
}
/** A bulk deletion the way LedgerProvider records it: removed records, guard and reset marker. */
function bulkDelete(s: LedgerStore, pick: (l: Ledger) => string[]) {
  let removed: Transaction[] = [], guard: UndoGuard = { survivors: [], sampleLeft: false };
  const result = s.commit((l) => { const r = deleteMany(l, pick(l)); removed = r.removed; guard = r.guard; return r.ledger; });
  return { removed, guard, marker: s.resetMarker(), result };
}
function undo(s: LedgerStore, d: ReturnType<typeof bulkDelete>, opts: CommitOptions = { expectMarker: d.marker }) {
  let restored = 0;
  const result = s.commit((l) => { const r = restoreMany(l, d.removed, d.guard); restored = r.restored; return r.ledger; }, opts);
  return { result, restored };
}
const restoreBackupIn = (s: LedgerStore) => s.commit(() => ({ txs: backup, goal: null }), { reset: true });
const saved = (st: MemoryStorage) => JSON.parse(st.getItem(LEDGER_KEY)!);

describe('RUVIA-005E defect: delete everything, restore a backup in another tab, Undo', () => {
  it('without the reset marker (the RUVIA-005E guard alone) the deleted records were merged into the restored backup', () => {
    const { st, a, b } = twoTabs();
    const d = bulkDelete(a, (l) => l.txs.map((t) => t.id));
    expect(d.guard.survivors).toEqual([]); // nothing survived, so the old guard had nothing to compare
    restoreBackupIn(b);
    const u = undo(a, d, {}); // the RUVIA-005E check: no marker
    expect(u.restored).toBe(120);
    expect(saved(st).transactions).toHaveLength(122); // the defect: 120 old records mixed into the 2-record backup
  });

  it('with the reset marker the Undo is refused and the restored backup stays exactly as restored', () => {
    const { st, a, b } = twoTabs();
    const d = bulkDelete(a, (l) => l.txs.map((t) => t.id));
    restoreBackupIn(b);
    const before = st.getItem(LEDGER_KEY);
    const u = undo(a, d);
    expect(u.result).toEqual({ saved: false, reason: 'stale' });
    expect(u.restored).toBe(0);
    expect(st.getItem(LEDGER_KEY)).toBe(before);
    expect(saved(st).transactions).toEqual(backup);
    expect(a.getSnapshot().txs).toEqual(backup); // tab A now shows the restored backup, not a mixture
  });
});

describe('owner scenarios', () => {
  it('A: delete 120, add ₹500 in another tab, Undo → 121 with the ₹500 kept (ordinary changes keep Undo valid)', () => {
    const { st, a, b } = twoTabs();
    const d = bulkDelete(a, (l) => l.txs.map((t) => t.id));
    b.commit((l) => ({ txs: l.txs.concat(tx('new500')), goal: l.goal }));
    const u = undo(a, d);
    expect(u.result).toEqual({ saved: true });
    const txs: Transaction[] = saved(st).transactions;
    expect(txs).toHaveLength(121);
    expect(txs.filter((t) => t.id === 'new500')).toHaveLength(1);
    expect(new Set(txs.map((t) => t.id)).size).toBe(121);
    expect(saved(st).goal).toEqual(goal);
  });

  it('B: delete all in tab A, restore a different backup in tab B, Undo in A → refused, backup unchanged', () => {
    const { st, a, b } = twoTabs();
    const d = bulkDelete(a, (l) => l.txs.map((t) => t.id));
    expect(restoreBackupIn(b)).toEqual({ saved: true });
    const restored = st.getItem(LEDGER_KEY);
    expect(undo(a, d).result).toEqual({ saved: false, reason: 'stale' });
    expect(st.getItem(LEDGER_KEY)).toBe(restored);
  });

  for (const [name, op] of [
    ['Clear history (goal kept)', (l: Ledger) => clearHistory(l, l.txs.map((t) => t.id), false).ledger],
    ['Delete all data', () => ({ txs: [], goal: null })],
  ] as const) {
    it('C: delete some in tab A, ' + name + ' in tab B, Undo in A → nothing deleted comes back', () => {
      const { st, a, b } = twoTabs();
      const d = bulkDelete(a, (l) => l.txs.filter((t) => t.type === 'expense').map((t) => t.id));
      expect(d.removed).toHaveLength(96);
      b.commit(op, { reset: true });
      const after = st.getItem(LEDGER_KEY);
      expect(undo(a, d).result).toEqual({ saved: false, reason: 'stale' });
      expect(st.getItem(LEDGER_KEY)).toBe(after);
      expect(saved(st).transactions).toEqual([]);
    });
  }
});

describe('Undo safety in every path', () => {
  it('the same tab: a backup restore after a deletion makes that deletion’s Undo stale', () => {
    const { a } = twoTabs();
    const d = bulkDelete(a, (l) => l.txs.slice(0, 5).map((t) => t.id));
    restoreBackupIn(a);
    expect(undo(a, d).result).toEqual({ saved: false, reason: 'stale' });
    expect(a.getSnapshot().txs).toEqual(backup);
  });

  it('single-record Undo is protected the same way', () => {
    const st = new MemoryStorage();
    const a = new LedgerStore(st), b = new LedgerStore(st);
    a.commit(() => ({ txs: [tx('only')], goal: null }));
    let deleted: Transaction | null = null;
    a.commit((l) => { const r = deleteTransaction(l, 'only'); deleted = r.deleted; return r.ledger; });
    const marker = a.resetMarker();
    restoreBackupIn(b);
    const r = a.commit((l) => undoDelete(l, deleted!, false).ledger, { expectMarker: marker });
    expect(r).toEqual({ saved: false, reason: 'stale' });
    expect(saved(st).transactions).toEqual(backup);
    // Without a reset in between, single Undo still works across tabs.
    a.commit((l) => { const x = deleteTransaction(l, 'bk1'); deleted = x.deleted; return x.ledger; });
    const m2 = a.resetMarker();
    b.commit((l) => ({ txs: l.txs.concat(tx('other')), goal: l.goal }));
    expect(a.commit((l) => undoDelete(l, deleted!, false).ledger, { expectMarker: m2 })).toEqual({ saved: true });
    expect(saved(st).transactions.map((t: Transaction) => t.id).sort()).toEqual(['bk1', 'bk2', 'other']);
  });

  it('edits and deletions elsewhere do not invalidate a safe Undo; import removal can be undone across tabs', () => {
    const { st, a, b } = twoTabs();
    let removed: Transaction[] = [], guard: UndoGuard = { survivors: [], sampleLeft: false };
    a.commit((l) => { const r = removeBatch(l, 'bstress', l.txs.slice(0, 20).map((t) => t.id)); removed = r.removed; guard = r.guard; return r.ledger; });
    const marker = a.resetMarker();
    expect(removed).toHaveLength(100);
    b.commit((l) => ({ txs: l.txs.map((t, i) => (i === 0 ? { ...t, note: 'edited in tab B' } : t)).slice(0, 15), goal: l.goal }));
    const r = a.commit((l) => restoreMany(l, removed, guard).ledger, { expectMarker: marker });
    expect(r).toEqual({ saved: true });
    expect(saved(st).transactions).toHaveLength(115);
    expect(saved(st).transactions[0].note).toBe('edited in tab B');
  });

  it('sample protection is kept: samples removed since are not brought back', () => {
    const st = new MemoryStorage();
    const a = new LedgerStore(st), b = new LedgerStore(st);
    a.commit((l) => addSamples({ txs: [tx('own1'), tx('own2')], goal: l.goal }, '2026-12-15')!.ledger);
    const d = bulkDelete(a, (l) => [l.txs.find((t) => t.source === 'sample')!.id, 'own1']);
    b.commit((l) => removeSamples(l).ledger); // ordinary removal: the marker is unchanged
    let skipped = 0;
    const r = a.commit((l) => { const x = restoreMany(l, d.removed, d.guard); skipped = x.skippedSamples; return x.ledger; }, { expectMarker: d.marker });
    expect(r).toEqual({ saved: true });
    expect(skipped).toBe(1);
    expect(saved(st).transactions.map((t: Transaction) => t.id).sort()).toEqual(['own1', 'own2']);
  });

  it('Clear history’s own Undo works and brings back the goal it removed', () => {
    const { st, a } = twoTabs();
    let removed: Transaction[] = [], guard: UndoGuard = { survivors: [], sampleLeft: false }, gone: Goal | null = null;
    a.commit((l) => { const r = clearHistory(l, l.txs.map((t) => t.id), true); removed = r.removed; guard = r.guard; gone = r.goalRemoved; return r.ledger; }, { reset: true });
    const marker = a.resetMarker();
    expect(a.commit((l) => restoreMany(l, removed, guard, gone).ledger, { expectMarker: marker })).toEqual({ saved: true });
    expect(saved(st)).toMatchObject({ goal });
    expect(saved(st).transactions).toHaveLength(120);
  });
});

describe('compatibility and storage', () => {
  it('data saved before RUVIA-005F (no marker) loads unchanged and its Undo works; ordinary saves write no marker', () => {
    const st = new MemoryStorage();
    st.setItem(LEDGER_KEY, JSON.stringify({ app: 'RUVIA', version: 1, savedAt: '2026-12-01T00:00:00.000Z', transactions: [tx('old1'), tx('old2')], goal }));
    const a = new LedgerStore(st);
    expect(a.getSnapshot().txs.map((t) => t.id)).toEqual(['old1', 'old2']);
    expect(a.resetMarker()).toBe('');
    const d = bulkDelete(a, () => ['old1']);
    expect(undo(a, d).result).toEqual({ saved: true });
    expect(st.getItem(RESET_KEY)).toBeNull();
    expect(Object.keys(saved(st))).toEqual(['app', 'version', 'savedAt', 'transactions', 'goal']);
  });

  it('backups never carry the marker, and restoring the same backup twice gives two different markers', () => {
    const { st, a } = twoTabs();
    expect(backupText(a.getSnapshot().txs, goal)).not.toContain(RESET_KEY);
    expect(Object.keys(JSON.parse(backupText(backup, null)))).toEqual(['app', 'version', 'exportedAt', 'transactions', 'goal']);
    restoreBackupIn(a);
    const m1 = st.getItem(RESET_KEY);
    restoreBackupIn(a);
    const m2 = st.getItem(RESET_KEY);
    expect(m1).toBeTruthy();
    expect(m2).toBeTruthy();
    expect(m2).not.toBe(m1);
  });

  it('a refused write is reported and never claimed; a replacement that could not be saved still voids older Undos here', () => {
    const { st, a } = twoTabs();
    const d = bulkDelete(a, (l) => l.txs.slice(0, 3).map((t) => t.id));
    const savedBefore = st.getItem(LEDGER_KEY);
    st.failWrites = true;
    expect(a.commit(() => ({ txs: [], goal: null }), { reset: true })).toEqual({ saved: false, reason: 'failed' });
    expect(st.getItem(LEDGER_KEY)).toBe(savedBefore); // nothing half-written
    expect(undo(a, d).result).toEqual({ saved: false, reason: 'stale' });
    st.failWrites = false;
    // An Undo whose own write fails is reported as not saved.
    const { st: st2, a: a2 } = twoTabs();
    const d2 = bulkDelete(a2, (l) => l.txs.slice(0, 3).map((t) => t.id));
    st2.failWrites = true;
    expect(undo(a2, d2).result).toEqual({ saved: false, reason: 'failed' });
  });
});

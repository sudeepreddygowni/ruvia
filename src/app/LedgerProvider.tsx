// Connects the LedgerStore (src/lib/ledger/ledgerStore.ts) to React. All workspace screens read the same
// snapshot through useLedger(); totals, chart values, goal progress and alerts are recalculated from it on
// every change, so an add, edit or delete shows everywhere at once without a reload.
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { LedgerContext, type LedgerState } from '../hooks/useLedger';
import { today as localToday } from '../lib/dates/dates';
import { goalState, sortTx, summary, weekly } from '../lib/finance/ledger';
import { LedgerStore, type CommitOptions } from '../lib/ledger/ledgerStore';
import {
  addSamples, addTransaction, batchList, clearHistory, deleteMany, deleteTransaction, importRows, isSampleGoal, keepAsOwn, removeBatch,
  removeGoal, removeSamples, restoreMany, restoreTransaction, sampleCount, samplePlan, setGoal, undoDelete, updateTransaction, validateGoal,
  type Ledger, type SamplePlan, type UndoGuard,
} from '../lib/ledger/operations';
import type { Goal, Transaction } from '../types/ledger';
import { LEDGER_KEY, browserStorage } from '../lib/storage/ledgerStorage';

function newId(prefix: string): string {
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

/**
 * Today's local date, re-checked every 30 s and whenever the tab becomes visible or focused, so date-based
 * values (days left, daily savings, "last 7 days") move on after midnight without a reload.
 */
function useLocalToday(): string {
  const [day, setDay] = useState(localToday);
  useEffect(() => {
    const check = () => setDay(localToday());
    const id = window.setInterval(check, 30000);
    const onVis = () => { if (document.visibilityState === 'visible') check(); };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('focus', check);
    return () => { window.clearInterval(id); document.removeEventListener('visibilitychange', onVis); window.removeEventListener('focus', check); };
  }, []);
  return day;
}

export function LedgerProvider({ children, store: given }: { children: ReactNode; store?: LedgerStore }) {
  const [store] = useState(() => given || new LedgerStore(browserStorage()));
  const snap = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  const today = useLocalToday();

  // Another tab saved: pick up its records (V2.1 listened for the same event).
  useEffect(() => {
    const onStorage = (e: StorageEvent) => { if (e.key === LEDGER_KEY || e.key === null) store.syncFromStorage(); };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [store]);

  const derived = useMemo(() => {
    const sum = summary(snap.txs);
    return {
      sorted: sortTx(snap.txs), summary: sum, goalState: goalState(snap.goal, sum.balance, today), weekly: weekly(snap.txs, today),
      sampleCount: sampleCount(snap.txs), sampleGoal: isSampleGoal(snap.goal), samples: samplePlan({ txs: snap.txs, goal: snap.goal }),
      batches: batchList(snap.txs),
    };
  }, [snap.txs, snap.goal, today]);

  // Operations read today's date at call time, so a form saved just after midnight uses the new date.
  const run = useCallback((op: (l: Ledger) => Ledger, opts?: CommitOptions) => store.commit(op, opts), [store]);
  // RUVIA-005F: whole-ledger replacements (backup restore, Delete all, Start fresh, Clear history) save a new reset
  // marker; every Undo carries the marker of the ledger it was made in and is refused, in any tab, once it changed.

  const ops = useMemo(() => ({
    addTx: (form: Parameters<LedgerState['addTx']>[0]) => {
      const pre = addTransaction(store.getSnapshot(), form, localToday(), 'x', 0);
      if (!pre.ok) return pre;
      const id = newId('t'), created = Date.now();
      let tx = pre.tx;
      const result = run((l) => { const r = addTransaction(l, form, localToday(), id, created); if (!r.ok) return l; tx = r.tx; return r.ledger; });
      return { ok: true as const, tx, result };
    },
    updateTx: (id: string, form: Parameters<LedgerState['updateTx']>[1], opts?: { keepAsOwn?: boolean }) => {
      const pre = updateTransaction(store.getSnapshot(), id, form, localToday());
      if (!pre.ok) return pre;
      let tx = pre.tx;
      const result = run((l) => {
        const r = updateTransaction(l, id, form, localToday());
        if (!r.ok) return l;
        const owned = opts?.keepAsOwn ? keepAsOwn(r.ledger, id) : null;
        const next = owned || r.ledger;
        tx = next.txs.find((t) => t.id === id) || r.tx;
        return next;
      });
      return { ok: true as const, tx, result };
    },
    deleteTx: (id: string) => {
      let deleted = null as ReturnType<typeof deleteTransaction>['deleted'];
      const result = run((l) => { const r = deleteTransaction(l, id); deleted = r.deleted; return r.ledger; });
      return { deleted, result, marker: store.resetMarker() };
    },
    restoreTx: (tx: Parameters<LedgerState['restoreTx']>[0]) => run((l) => restoreTransaction(l, tx)),
    undoDelete: (tx: Parameters<LedgerState['undoDelete']>[0], left: boolean, marker?: string) => {
      let restored = false;
      const result = run((l) => { const r = undoDelete(l, tx, left); restored = r.restored; return r.ledger; }, marker === undefined ? undefined : { expectMarker: marker });
      return { result, restored, stale: !result.saved && result.reason === 'stale' };
    },
    keepAsOwn: (id: string) => {
      if (!keepAsOwn(store.getSnapshot(), id)) return null;
      return run((l) => keepAsOwn(l, id) || l);
    },
    saveGoal: (form: Parameters<LedgerState['saveGoal']>[0], editing: boolean) => {
      const v = validateGoal(form, localToday(), store.getSnapshot().goal, editing);
      if (!v.ok) return v;
      let goal = null as ReturnType<typeof setGoal>['goal'];
      const result = run((l) => { const n = setGoal(l, v.goal, 'g' + Date.now(), editing); goal = n.goal; return n; });
      return { ok: true as const, result, goal };
    },
    removeGoal: () => run(removeGoal),
    loadSample: () => {
      if (sampleCount(store.getSnapshot().txs) > 0) return null;
      let keptGoal = false;
      const result = run((l) => { const r = addSamples(l, localToday()); if (!r) return l; keptGoal = r.keptGoal; return r.ledger; });
      return { result, keptGoal };
    },
    removeSamples: () => {
      let plan: SamplePlan = samplePlan(store.getSnapshot());
      const result = run((l) => { const r = removeSamples(l); plan = r.plan; return r.ledger; });
      return { result, plan };
    },
    importRows: (rows: Parameters<LedgerState['importRows']>[0], name?: string) => {
      let added = 0, skipped = 0;
      const now = Date.now();
      const batch = { id: newId('b'), name: name || 'CSV statement' };
      const result = run((l) => { const r = importRows(l, rows, now, batch); added = r.added.length; skipped = r.skipped; return r.ledger; });
      return { added, skipped, result };
    },
    deleteMany: (ids: string[]) => {
      let removed: Transaction[] = [], guard: UndoGuard = { survivors: [], sampleLeft: false };
      const result = run((l) => { const r = deleteMany(l, ids); removed = r.removed; guard = r.guard; return r.ledger; });
      return { removed, guard, marker: store.resetMarker(), result };
    },
    clearHistory: (ids: string[], removeGoalToo: boolean) => {
      let removed: Transaction[] = [], guard: UndoGuard = { survivors: [], sampleLeft: false }, goalRemoved: Goal | null = null, kept = 0;
      const result = run((l) => { const r = clearHistory(l, ids, removeGoalToo); removed = r.removed; guard = r.guard; goalRemoved = r.goalRemoved; kept = r.kept; return r.ledger; }, { reset: true });
      return { removed, guard, marker: store.resetMarker(), result, goalRemoved, kept };
    },
    removeBatch: (batchId: string, keep: string[] = []) => {
      let removed: Transaction[] = [], guard: UndoGuard = { survivors: [], sampleLeft: false };
      const result = run((l) => { const r = removeBatch(l, batchId, keep); removed = r.removed; guard = r.guard; return r.ledger; });
      return { removed, guard, marker: store.resetMarker(), result };
    },
    restoreMany: (removal: { removed: Transaction[]; guard: UndoGuard; marker: string }, goal: Goal | null = null) => {
      const none = { restored: 0, present: 0, skippedSamples: 0, goalRestored: false, refused: false, result: null };
      let out = { ...none } as Omit<ReturnType<typeof restoreMany>, 'ledger'>;
      let changed = false;
      // Checked against the newest saved ledger and marker at the moment of restoring (LedgerStore.commit).
      const result = run((l) => { const r = restoreMany(l, removal.removed, removal.guard, goal); const { ledger: next, ...rest } = r; out = rest; changed = next !== l; return next; }, { expectMarker: removal.marker });
      if (!result.saved && result.reason === 'stale') return { ...none, stale: true };
      return { ...out, result: changed ? result : null, stale: false };
    },
    restoreBackup: (txs: Parameters<LedgerState['restoreBackup']>[0], goal: Parameters<LedgerState['restoreBackup']>[1]) => run(() => ({ txs, goal }), { reset: true }),
    clearAll: () => run(() => ({ txs: [], goal: null }), { reset: true }),
    startFresh: () => run(() => ({ txs: [], goal: null }), { overwriteCorrupt: true, reset: true }),
  }), [store, run]);

  const value: LedgerState = useMemo(() => ({ ...snap, today, derived, ...ops }), [snap, today, derived, ops]);
  return <LedgerContext.Provider value={value}>{children}</LedgerContext.Provider>;
}

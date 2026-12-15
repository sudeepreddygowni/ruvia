// Provides WorkspaceUI (dialogs, toast, filters, simulator) and renders the open dialog/drawer and the
// toast inside the .rv design scope. Actions follow V2.1 workspace-logic.js; every data change goes
// through useLedger(), so the screens update together.
import { useCallback, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { Toast, type ToastMessage } from '../../components/ui/Feedback';
import { focusMainIfLost } from '../../components/ui/focus';
import { useLedger } from '../../hooks/useLedger';
import { addDays } from '../../lib/dates/dates';
import type { CommitResult } from '../../lib/ledger/ledgerStore';
import { emptyForm, formFromTx } from '../../lib/ledger/operations';
import type { Transaction } from '../../types/ledger';
import type { BulkRemoval } from '../../hooks/useLedger';
import type { Goal } from '../../types/ledger';
import {
  NO_FILTERS, REMOVE_GOAL_CONFIRM, SIM_DEFAULT, START_FRESH_CONFIRM, addSamplesConfirm, batchRemovedMessage, bulkDeleteConfirm, bulkDeletedMessage,
  categoryFilter, clearedMessage, deleteAllConfirm, deleteConfirm, removeSamplesConfirm, restoredMessage, samplesRemovedMessage,
  type ConfirmText, type Filters, type SimState,
} from './viewModels';
import { ClearHistoryDialog, ConfirmDialog, DetailDrawer, GoalDialog, HelpDialog, RemoveBatchDialog, TxDialog } from './WorkspaceDialogs';
import { WorkspaceUIContext, savedMessage, type Modal, type WorkspaceUI } from './workspaceUi';

export function WorkspaceUIProvider({ children }: { children: ReactNode }) {
  const ledger = useLedger();
  const navigate = useNavigate();
  const path = useLocation().pathname;
  const [modal, setModal] = useState<Modal>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [newId, setNewId] = useState<string | null>(null);
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [sim, setSim] = useState<SimState>(SIM_DEFAULT);
  const toastSeq = useRef(0);
  // Actions below read the newest ledger through this ref, so callbacks created earlier never act on old data.
  const L = useRef(ledger);
  useLayoutEffect(() => { L.current = ledger; });

  const notify = useCallback((msg: string, result?: CommitResult, undo?: () => void) => {
    const m = savedMessage(msg, result);
    setToast({ id: ++toastSeq.current, msg: m.msg, kind: m.kind, undo });
  }, []);
  const closeModal = useCallback(() => setModal(null), []);
  const confirm = useCallback((text: ConfirmText, go: () => void, cancel?: () => void) => setModal({ kind: 'confirm', text, go, cancel }), []);
  // RUVIA-005E: Undo of a bulk removal puts back exactly the removed records into the ledger as it is then.
  const bulkUndo = useCallback((removal: BulkRemoval, goal: Goal | null = null) => () => {
    const u = L.current.restoreMany(removal, goal);
    notify(restoredMessage(u), u.result || undefined);
  }, [notify]);

  const ui: WorkspaceUI = useMemo(() => {
    const doLoadSample = () => {
      const r = L.current.loadSample();
      setModal(null);
      if (!r) { notify('Sample data is already loaded.'); return; }
      notify('Loaded 13 fictional sample records' + (r.keptGoal ? '. Your goal was kept.' : ' and a sample goal.') + ' Remove them any time with “Remove sample data”.', r.result);
      if (!path.startsWith('/app/settings')) navigate('/app');
    };
    return {
      modal, closeModal, toast, hideToast: () => setToast(null), newId, setNewId, filters, sim, setSim, notify, confirm,
      openAdd: () => setModal({ kind: 'tx', editingId: null, form: emptyForm(L.current.today) }),
      openEdit: (t: Transaction) => setModal({ kind: 'tx', editingId: t.id, form: formFromTx(t) }),
      openDetail: (id: string) => setModal({ kind: 'detail', id }),
      openHelp: () => setModal({ kind: 'help' }),
      askDelete: (t: Transaction) => confirm(deleteConfirm(t), () => {
        const before = L.current.derived.samples;
        const r = L.current.deleteTx(t.id);
        setModal(null);
        const deleted = r.deleted;
        if (!deleted) return;
        // Sample data still present after this deletion (other sample records or the sample goal).
        const left = deleted.source === 'sample' ? before.samples > 1 || !!before.goalRemoved : before.any;
        // Undo puts back only this record, into the ledger as it is when Undo is pressed; a sample record is not
        // brought back if sample data has been removed since (RUVIA-005C, also across tabs).
        notify('Transaction deleted. Every total was recalculated.', r.result, () => {
          const u = L.current.undoDelete(deleted, left, r.marker);
          notify(u.stale ? restoredMessage({ restored: 0, present: 0, skippedSamples: 0, goalRestored: false, refused: true }) : u.restored ? 'Transaction restored.' : 'Not restored: sample data was removed after this sample record was deleted.', u.restored ? u.result : undefined);
        });
      }),
      openGoalNew: () => setModal({ kind: 'goal', editing: false, form: { name: '', target: '', date: addDays(L.current.today, 30) } }),
      openGoalEdit: () => {
        const g = L.current.goal;
        if (g) setModal({ kind: 'goal', editing: true, form: { name: g.name, target: String(g.targetPaise / 100), date: g.targetDate } });
      },
      askRemoveGoal: () => confirm(REMOVE_GOAL_CONFIRM, () => { setModal(null); notify('Goal removed.', L.current.removeGoal()); }),
      loadSample: () => {
        const l = L.current;
        if (l.derived.sampleCount > 0) { setModal(null); notify('Sample data is already loaded.'); }
        else if (l.txs.length) confirm(addSamplesConfirm(l.txs.length), doLoadSample);
        else doLoadSample();
      },
      // RUVIA-005C: the one "Remove sample data" flow for Overview, Transactions and Settings. The dialog shows the
      // counts at the moment it opens; the message reports what the removal actually did.
      askRemoveSamples: () => {
        const p = L.current.derived.samples;
        if (!p.any) { notify('There is no sample data to remove.'); return; }
        confirm(removeSamplesConfirm(p), () => {
          const r = L.current.removeSamples();
          setModal(null);
          setFilters((f) => (f.source === 'sample' ? { ...f, source: 'all' } : f));
          notify(samplesRemovedMessage(r.plan), r.plan.any ? r.result : undefined);
          // The button that opened the dialog is gone (Overview, Transactions) or disabled (Settings) now, so
          // focus would be left on nothing: keyboard users continue from the main content instead.
          window.setTimeout(focusMainIfLost, 0);
        });
      },
      keepAsOwn: (t: Transaction) => {
        const r = L.current.keepAsOwn(t.id);
        if (!r) { notify('That record is no longer a sample, or it was deleted in another tab.'); return; }
        notify('Kept as your own transaction. It stays when you remove sample data.', r);
      },
      askDeleteMany: (ids: string[], after?: () => void) => {
        const want = new Set(ids);
        const sel = L.current.txs.filter((t) => want.has(t.id));
        if (!sel.length) { notify('Nothing to delete: the selected records no longer exist.'); after?.(); return; }
        // The dialog lists the records selected now; the deletion removes those ids only (never records added since).
        confirm(bulkDeleteConfirm(sel), () => {
          const r = L.current.deleteMany(sel.map((t) => t.id));
          setModal(null);
          after?.();
          notify(bulkDeletedMessage(r.removed.length, sel.length), r.removed.length ? r.result : undefined, r.removed.length ? bulkUndo(r) : undefined);
          window.setTimeout(focusMainIfLost, 0);
        });
      },
      askClearHistory: () => setModal({ kind: 'clearHistory' }),
      clearHistory: (ids: string[], removeGoal: boolean) => {
        const r = L.current.clearHistory(ids, removeGoal);
        setModal(null);
        setFilters(NO_FILTERS);
        notify(clearedMessage(r.removed.length, !!r.goalRemoved, r.kept, L.current.goal), r.result, r.removed.length || r.goalRemoved ? bulkUndo(r, r.goalRemoved) : undefined);
        window.setTimeout(focusMainIfLost, 0);
      },
      askRemoveBatch: (batchId: string) => setModal({ kind: 'removeBatch', id: batchId }),
      removeBatch: (batchId: string, keep: string[]) => {
        const b = L.current.derived.batches.find((x) => x.id === batchId);
        const r = L.current.removeBatch(batchId, keep);
        setModal(null);
        setFilters((f) => (f.batch === batchId ? { ...f, batch: '' } : f));
        notify(batchRemovedMessage(r.removed.length, b ? b.name : 'this import'), r.removed.length ? r.result : undefined, r.removed.length ? bulkUndo(r) : undefined);
        window.setTimeout(focusMainIfLost, 0);
      },
      viewBatch: (batchId: string) => { setFilters({ ...NO_FILTERS, batch: batchId }); navigate('/app/transactions'); },
      askDeleteAll: () => confirm(deleteAllConfirm(L.current.txs.length), () => { setModal(null); notify('All data deleted from this browser.', L.current.clearAll()); }),
      askStartFresh: () => confirm(START_FRESH_CONFIRM, () => { setModal(null); notify('Started a fresh ledger.', L.current.startFresh()); }),
      setFilter: (patch: Partial<Filters>) => setFilters((f) => ({ ...f, ...patch })),
      clearFilters: () => setFilters(NO_FILTERS),
      goCategory: (name: string) => { setFilters(categoryFilter(name)); navigate('/app/transactions'); },
      go: (to: string) => navigate(to),
      goTxAll: () => { setFilters(NO_FILTERS); navigate('/app/transactions'); },
    };
  }, [modal, closeModal, toast, newId, filters, sim, notify, confirm, bulkUndo, navigate, path]);

  return (
    <WorkspaceUIContext.Provider value={ui}>
      {children}
      {modal?.kind === 'detail' && <DetailDrawer id={modal.id} />}
      {modal?.kind === 'tx' && <TxDialog key={modal.editingId || 'new'} editingId={modal.editingId} initial={modal.form} />}
      {modal?.kind === 'confirm' && <ConfirmDialog text={modal.text} go={modal.go} cancel={modal.cancel} />}
      {modal?.kind === 'clearHistory' && <ClearHistoryDialog />}
      {modal?.kind === 'removeBatch' && <RemoveBatchDialog id={modal.id} />}
      {modal?.kind === 'goal' && <GoalDialog editing={modal.editing} initial={modal.form} />}
      {modal?.kind === 'help' && <HelpDialog />}
      {toast && <Toast toast={toast} onDismiss={ui.hideToast} behindModal={modal !== null} />}
    </WorkspaceUIContext.Provider>
  );
}

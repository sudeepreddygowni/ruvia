// Workspace interface state that several screens share but that is not financial data: which dialog is
// open, the toast, the Transactions filters (so Overview and Insights can open a filtered list), the
// Savings Studio simulator values and the just-added record highlight. None of it is saved.
import { createContext, useContext } from 'react';
import type { ToastMessage } from '../../components/ui/Feedback';
import type { CommitResult } from '../../lib/ledger/ledgerStore';
import type { GoalFormState, TxFormState } from '../../lib/ledger/operations';
import type { Transaction } from '../../types/ledger';
import type { ConfirmText, Filters, SimState } from './viewModels';

export type Modal =
  | { kind: 'tx'; editingId: string | null; form: TxFormState }
  | { kind: 'detail'; id: string }
  | { kind: 'confirm'; text: ConfirmText; go: () => void; cancel?: () => void }
  /** RUVIA-005E: Clear transaction history (with the keep / remove goal choice). */
  | { kind: 'clearHistory' }
  /** RUVIA-005E: remove one CSV import's records. */
  | { kind: 'removeBatch'; id: string }
  | { kind: 'goal'; editing: boolean; form: GoalFormState }
  | { kind: 'help' }
  | null;

export interface WorkspaceUI {
  modal: Modal;
  closeModal: () => void;
  openAdd: () => void;
  openEdit: (t: Transaction) => void;
  openDetail: (id: string) => void;
  openHelp: () => void;
  /** `cancel` runs when the dialog is closed without confirming (Cancel, Escape, backdrop). */
  confirm: (text: ConfirmText, go: () => void, cancel?: () => void) => void;
  /** RUVIA-005E: "Delete selected" for exactly these ids; `after` runs once the dialog closes with a deletion. */
  askDeleteMany: (ids: string[], after?: () => void) => void;
  askClearHistory: () => void;
  /** Called by the Clear history dialog with the ids it showed. */
  clearHistory: (ids: string[], removeGoal: boolean) => void;
  askRemoveBatch: (batchId: string) => void;
  /** Called by the remove-import dialog. */
  removeBatch: (batchId: string, keep: string[]) => void;
  /** Transactions showing only one import's records. */
  viewBatch: (batchId: string) => void;
  askDelete: (t: Transaction) => void;
  openGoalNew: () => void;
  openGoalEdit: () => void;
  askRemoveGoal: () => void;
  loadSample: () => void;
  /** RUVIA-005C: shared "Remove sample data" (confirmation with live counts, then one ledger operation). */
  askRemoveSamples: () => void;
  /** RUVIA-005C: "Keep as my own transaction" for a sample record. */
  keepAsOwn: (t: Transaction) => void;
  askDeleteAll: () => void;
  askStartFresh: () => void;
  /** Shows the V2.1 toast; a failed save turns it into the warning with the reason appended. */
  notify: (msg: string, result?: CommitResult, undo?: () => void) => void;
  toast: ToastMessage | null;
  hideToast: () => void;
  /** Id of the record added last (V2.1 highlights it with .rv-new). */
  newId: string | null;
  setNewId: (id: string | null) => void;
  filters: Filters;
  setFilter: (patch: Partial<Filters>) => void;
  clearFilters: () => void;
  /** V2.1 goCategory(): Transactions with money out in that category. */
  goCategory: (name: string) => void;
  /** Router navigation for in-screen links (V2.1 go('savings') etc.). */
  go: (path: string) => void;
  /** V2.1 "View all": Transactions with every filter cleared. */
  goTxAll: () => void;
  sim: SimState;
  setSim: (s: SimState) => void;
}

export const WorkspaceUIContext = createContext<WorkspaceUI | null>(null);

export function useWorkspaceUI(): WorkspaceUI {
  const ui = useContext(WorkspaceUIContext);
  if (!ui) throw new Error('useWorkspaceUI must be used inside the workspace layout');
  return ui;
}

/** V2.1 commit() toast text, extended with the reason when nothing was saved. */
export function savedMessage(msg: string, result?: CommitResult): { msg: string; kind: 'ok' | 'warn' } {
  if (!result || result.saved) return { msg, kind: 'ok' };
  const why = {
    unavailable: ' Not saved: browser storage is unavailable, so this change lasts only for this visit.',
    failed: ' Not saved: this browser refused to store it (storage may be full), so this change lasts only for this visit. Download a backup in Settings to keep it.',
    corrupt: ' Not saved: the unreadable saved data is kept until you choose what to do with it above.',
    stale: ' Not saved: your records were replaced or cleared after this, so nothing was changed.',
  }[result.reason];
  return { msg: msg + why, kind: 'warn' };
}

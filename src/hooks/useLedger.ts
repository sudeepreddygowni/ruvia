import { createContext, useContext } from 'react';
import type { GoalState, Summary, Weekly } from '../lib/finance/ledger';
import type { CommitResult, LedgerSnapshot } from '../lib/ledger/ledgerStore';
import type { BatchInfo, GoalErrors, GoalFormState, RestoreResult, SamplePlan, TxFormState, UndoGuard } from '../lib/ledger/operations';
import type { ImportRow } from '../lib/import/csv';
import type { TxErrors } from '../lib/validation/transaction';
import type { Goal, Transaction } from '../types/ledger';

/** Values calculated from the ledger on every change. Never stored. */
export interface LedgerDerived {
  /** Newest first (F2). */
  sorted: Transaction[];
  summary: Summary;
  goalState: GoalState;
  weekly: Weekly;
  sampleCount: number;
  /** The goal was created by "Load sample data" and is unchanged (removed with the sample records). */
  sampleGoal: boolean;
  /** RUVIA-005C: what "Remove sample data" would remove and keep right now. samples.any: sample data is active. */
  samples: SamplePlan;
  /** RUVIA-005E: CSV imports that still have records, newest first. */
  batches: BatchInfo[];
}

/** RUVIA-005E: what one bulk removal did, with what its Undo needs. */
export interface BulkRemoval {
  removed: Transaction[];
  guard: UndoGuard;
  /** RUVIA-005F: the saved reset marker of the ledger the records were removed from; Undo requires it unchanged. */
  marker: string;
  result: CommitResult;
}

export type TxResult = { ok: true; tx: Transaction; result: CommitResult } | { ok: false; errors: TxErrors; missing?: boolean };

export interface LedgerState extends LedgerSnapshot {
  /** Today's local calendar date (YYYY-MM-DD). Updates after midnight and when the tab returns to view. */
  today: string;
  derived: LedgerDerived;
  addTx: (form: TxFormState) => TxResult;
  /** keepAsOwn: also make a sample record the user's own in the same save (explicit choice in the edit dialog). */
  updateTx: (id: string, form: TxFormState, opts?: { keepAsOwn?: boolean }) => TxResult;
  /** `marker`: the ledger's reset marker after the deletion, for undoDelete (RUVIA-005F). */
  deleteTx: (id: string) => { deleted: Transaction | null; result: CommitResult; marker: string };
  restoreTx: (tx: Transaction) => CommitResult;
  /** goal: the goal as saved (its source says whether an edit made a sample goal the user's own). */
  saveGoal: (form: GoalFormState, editing: boolean) => { ok: true; result: CommitResult; goal: Goal | null } | { ok: false; errors: GoalErrors };
  removeGoal: () => CommitResult;
  /** Null when sample records are already loaded. */
  loadSample: () => { result: CommitResult; keptGoal: boolean } | null;
  /** Removes sample data; `plan` says what was actually removed and kept at that moment. */
  removeSamples: () => { result: CommitResult; plan: SamplePlan };
  /** "Keep as my own transaction" for a sample record. Null when it no longer exists or is not a sample. */
  keepAsOwn: (id: string) => CommitResult | null;
  /** Undo of a deletion that will not bring back a sample after sample data was removed (see undoDelete). */
  undoDelete: (tx: Transaction, sampleDataLeftAfterDelete: boolean, marker?: string) => { result: CommitResult; restored: boolean; stale: boolean };
  /** RUVIA-005E: `name` (the file name) labels the import so it can be listed and removed later. */
  importRows: (rows: ImportRow[], name?: string) => { added: number; skipped: number; result: CommitResult };
  /** RUVIA-005E: removes exactly these records (ids that are gone already are ignored). */
  deleteMany: (ids: string[]) => BulkRemoval;
  /** RUVIA-005E: removes the records that existed when the user confirmed; the goal only if asked. */
  clearHistory: (ids: string[], removeGoal: boolean) => BulkRemoval & { goalRemoved: Goal | null; kept: number };
  /** RUVIA-005E: removes one CSV import's records, except `keep`. */
  removeBatch: (batchId: string, keep?: string[]) => BulkRemoval;
  /** RUVIA-005E: Undo of any of the three above. */
  restoreMany: (removal: Pick<BulkRemoval, 'removed' | 'guard' | 'marker'>, goal?: Goal | null) => Omit<RestoreResult, 'ledger'> & { result: CommitResult | null; stale: boolean };
  restoreBackup: (txs: Transaction[], goal: Goal | null) => CommitResult;
  clearAll: () => CommitResult;
  /** Replaces unreadable saved data with an empty ledger (explicit user choice). */
  startFresh: () => CommitResult;
}

export const LedgerContext = createContext<LedgerState | null>(null);

/** The shared ledger: one transaction list and one goal for every workspace screen. */
export function useLedger(): LedgerState {
  const l = useContext(LedgerContext);
  if (!l) throw new Error('useLedger must be used inside <LedgerProvider>');
  return l;
}

import { createContext, useContext } from 'react';
import type { GoalState, Summary, Weekly } from '../lib/finance/ledger';
import type { CommitResult, LedgerSnapshot } from '../lib/ledger/ledgerStore';
import type { GoalErrors, GoalFormState, SamplePlan, TxFormState } from '../lib/ledger/operations';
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
}

export type TxResult = { ok: true; tx: Transaction; result: CommitResult } | { ok: false; errors: TxErrors; missing?: boolean };

export interface LedgerState extends LedgerSnapshot {
  /** Today's local calendar date (YYYY-MM-DD). Updates after midnight and when the tab returns to view. */
  today: string;
  derived: LedgerDerived;
  addTx: (form: TxFormState) => TxResult;
  /** keepAsOwn: also make a sample record the user's own in the same save (explicit choice in the edit dialog). */
  updateTx: (id: string, form: TxFormState, opts?: { keepAsOwn?: boolean }) => TxResult;
  deleteTx: (id: string) => { deleted: Transaction | null; result: CommitResult };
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
  undoDelete: (tx: Transaction, sampleDataLeftAfterDelete: boolean) => { result: CommitResult; restored: boolean };
  importRows: (rows: ImportRow[]) => { added: number; result: CommitResult };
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

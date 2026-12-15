// Ledger types, taken from the shapes used by the approved V2.1 engine (finance-engine.js) and
// workspace logic (workspace-logic.js). Amounts are always integer paise (₹1 = 100 paise).

export type TxType = 'income' | 'expense';

/** Where a record came from. 'ocr' exists in the V2.1 labels but receipt OCR is not built. */
export type TxSource = 'manual' | 'csv' | 'sample' | 'ocr';

export interface Transaction {
  id: string;
  /** Calendar date, YYYY-MM-DD, local time. */
  date: string;
  type: TxType;
  category: string;
  /** Positive integer paise, at most MAX_PAISE. */
  amountPaise: number;
  note?: string;
  source?: TxSource | string;
  /** Creation timestamp (ms) used to order records that share a date. */
  created?: number;
  /**
   * RUVIA-005E: the CSV import this record came from. Additive and optional: records imported before RUVIA-005E,
   * added by hand, restored or loaded as samples have none, and none is ever invented for them.
   */
  batch?: ImportBatchRef;
}

/**
 * RUVIA-005E: import-batch provenance, stored with each record of one confirmed CSV import (no extra storage key,
 * no file contents). `n` is how many records that import added; `edited` is set when one of them is changed later.
 */
export interface ImportBatchRef {
  /** Stable id of the import, e.g. "b<time36><rand>". */
  id: string;
  /** Safe display name: the file name without any path, control characters removed, at most 80 characters. */
  name: string;
  /** Import time (ms). */
  at: number;
  /** Records added by that import. */
  n: number;
  /** This record was changed after it was imported (it still belongs to the import). */
  edited?: boolean;
}

/** RUVIA-005C: who owns the savings goal. Absent on goals saved before RUVIA-005C (treated as the user's own). */
export type GoalSource = 'sample' | 'user';

export interface Goal {
  id: string;
  name: string;
  targetPaise: number;
  /** YYYY-MM-DD */
  targetDate: string;
  /**
   * 'sample': created by "Load sample data" and not changed since, so "Remove sample data" removes it.
   * 'user': created or changed by the user; never removed with sample data. Additive field (RUVIA-005C):
   * older saved data and backups without it still load, and such a goal is kept (see isSampleGoal).
   */
  source?: GoalSource;
}

/** The exact object V2.1 writes to localStorage under `ruvia.v1`. */
export interface LedgerFile {
  app: 'RUVIA';
  version: 1;
  savedAt: string;
  transactions: Transaction[];
  goal: Goal | null;
}

/** The JSON backup downloaded from Settings (same records, `exportedAt` instead of `savedAt`). */
export interface BackupFile {
  app: 'RUVIA';
  version: 1;
  exportedAt: string;
  transactions: Transaction[];
  goal: Goal | null;
}

/** Fields of the add/edit transaction form, as typed by the user (amount is still text). */
export interface TxForm {
  type: TxType | '';
  amount: string;
  category: string;
  date: string;
  note?: string;
}

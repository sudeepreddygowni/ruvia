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

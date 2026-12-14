// Ledger operations: pure functions that take the current ledger and return the next one.
// They hold the rules from V2.1 workspace-logic.js (saveTx, deleteTx, saveGoal, loadSample, importConfirm, …)
// without any React or storage code, so every rule is unit-tested on its own. LedgerStore applies them and
// saves the result; screens never edit transactions or the goal directly.
import type { Goal, Transaction, TxType } from '../../types/ledger';
import { parseDate } from '../dates/dates';
import { sampleData } from '../finance/ledger';
import type { ImportRow } from '../import/csv';
import { parseAmount, validateTx, type TxErrors } from '../validation/transaction';

export interface Ledger {
  txs: Transaction[];
  goal: Goal | null;
}

/** The add/edit form as the user typed it (amount is still text). */
export interface TxFormState {
  type: TxType | '';
  amount: string;
  category: string;
  date: string;
  note: string;
}

export type TxOpResult =
  | { ok: true; ledger: Ledger; tx: Transaction }
  | { ok: false; errors: TxErrors; ledger?: undefined; tx?: undefined; missing?: boolean };

/** V2.1 emptyForm(): money out, today's local date. */
export function emptyForm(today: string): TxFormState {
  return { type: 'expense', amount: '', category: '', date: today, note: '' };
}

/** Pre-fills the edit form from a saved record ("150.5" → "150.50", "150.00" → "150"), as V2.1 did. */
export function formFromTx(t: Transaction): TxFormState {
  return { type: t.type, amount: (t.amountPaise / 100).toFixed(2).replace(/\.00$/, ''), category: t.category, date: t.date, note: t.note || '' };
}

/** F1: validates with the shared engine rules and appends a manual record. */
export function addTransaction(l: Ledger, form: TxFormState, today: string, id: string, created: number): TxOpResult {
  const v = validateTx(form, today);
  if (!v.ok || v.paise === undefined) return { ok: false, errors: v.errors };
  const tx: Transaction = { id, date: form.date, type: form.type as TxType, category: form.category, amountPaise: v.paise, note: form.note.trim(), source: 'manual', created };
  return { ok: true, ledger: { txs: l.txs.concat([tx]), goal: l.goal }, tx };
}

/** F3: same validation as adding; keeps the record's id, creation time and source (no duplicate record). */
export function updateTransaction(l: Ledger, id: string, form: TxFormState, today: string): TxOpResult {
  const v = validateTx(form, today);
  if (!v.ok || v.paise === undefined) return { ok: false, errors: v.errors };
  const old = l.txs.find((t) => t.id === id);
  if (!old) return { ok: false, errors: {}, missing: true };
  const tx: Transaction = { ...old, type: form.type as TxType, amountPaise: v.paise, category: form.category, date: form.date, note: form.note.trim() };
  return { ok: true, ledger: { txs: l.txs.map((t) => (t.id === id ? tx : t)), goal: l.goal }, tx };
}

/** F3: removes one record and returns it so the caller can offer Undo. */
export function deleteTransaction(l: Ledger, id: string): { ledger: Ledger; deleted: Transaction | null } {
  const deleted = l.txs.find((t) => t.id === id) || null;
  if (!deleted) return { ledger: l, deleted: null };
  return { ledger: { txs: l.txs.filter((t) => t.id !== id), goal: l.goal }, deleted };
}

/**
 * Undo for one deletion: puts that single record back into the *current* ledger. Records added or changed
 * after the deletion are kept (V2.1 did the same: state.txs.concat([t])). If the record is somehow already
 * present it is not added twice.
 */
export function restoreTransaction(l: Ledger, tx: Transaction): Ledger {
  if (l.txs.some((t) => t.id === tx.id)) return l;
  return { txs: l.txs.concat([tx]), goal: l.goal };
}

// ---------- goal ----------

export interface GoalFormState {
  name: string;
  target: string;
  date: string;
}
export type GoalErrors = Partial<Record<'name' | 'target' | 'date', string>>;

/**
 * V2.1 saveGoal() rules: a name, a positive amount, a real date that is today or later. When editing, the
 * goal's existing date is still accepted even if it has passed, so an expired goal stays editable.
 */
export function validateGoal(gf: GoalFormState, today: string, existing: Goal | null, editing: boolean):
  { ok: true; goal: Omit<Goal, 'id'> } | { ok: false; errors: GoalErrors } {
  const errors: GoalErrors = {};
  const a = parseAmount(gf.target);
  if (!gf.name || !gf.name.trim()) errors.name = 'Give your goal a name.';
  if (a.error) errors.target = a.error;
  if (!gf.date) errors.date = 'Choose a target date.';
  else if (!parseDate(gf.date)) errors.date = 'That date does not exist.';
  else if (gf.date < today && !(existing && editing && gf.date === existing.targetDate)) errors.date = 'Choose today or a later date.';
  if (Object.keys(errors).length || a.paise === undefined) return { ok: false, errors };
  return { ok: true, goal: { name: gf.name.trim().slice(0, 40), targetPaise: a.paise, targetDate: gf.date } };
}

/** One active goal: creating replaces it, editing keeps its id. */
export function setGoal(l: Ledger, goal: Omit<Goal, 'id'>, newId: string): Ledger {
  return { txs: l.txs, goal: { id: (l.goal && l.goal.id) || newId, ...goal } };
}

export function removeGoal(l: Ledger): Ledger {
  return { txs: l.txs, goal: null };
}

// ---------- sample data ----------

export function sampleCount(txs: Transaction[]): number {
  return txs.filter((t) => t.source === 'sample').length;
}

/**
 * True when the goal is the one sampleData() created. sampleData() gives the goal id "g<stamp>" and its
 * records ids "s<stamp>_<n>", so the link is exact. (V2.1 matched the goal *name* "Wireless headphones",
 * which would also remove a user's own goal with that name.)
 */
export function isSampleGoal(goal: Goal | null, txs: Transaction[]): boolean {
  if (!goal || !/^g\d+$/.test(goal.id)) return false;
  const prefix = 's' + goal.id.slice(1) + '_';
  return txs.some((t) => t.source === 'sample' && t.id.startsWith(prefix));
}

/**
 * Adds the 13 fictional records (and the sample goal only when there is no goal). Returns null when sample
 * records are already loaded, so repeated loading never duplicates them.
 */
export function addSamples(l: Ledger, today: string): { ledger: Ledger; keptGoal: boolean } | null {
  if (sampleCount(l.txs) > 0) return null;
  const sd = sampleData(today);
  return { ledger: { txs: l.txs.concat(sd.txs), goal: l.goal || sd.goal }, keptGoal: !!l.goal };
}

/** Removes records labelled sample; the user's own records stay. The sample goal goes with them. */
export function removeSamples(l: Ledger): Ledger {
  const goal = isSampleGoal(l.goal, l.txs) ? null : l.goal;
  return { txs: l.txs.filter((t) => t.source !== 'sample'), goal };
}

// ---------- import ----------

/** V2.1 importConfirm(): only rows that are ticked and valid become records (source "csv"). */
export function importRows(l: Ledger, rows: ImportRow[], now: number): { ledger: Ledger; added: Transaction[] } {
  const use = rows.filter((r) => r.include && r.valid && r.paise !== undefined);
  const added: Transaction[] = use.map((r, i) => ({
    id: 'c' + now.toString(36) + '_' + i, date: r.form.date, type: r.form.type as TxType, category: r.form.category,
    amountPaise: r.paise as number, note: r.form.note, source: 'csv', created: now + i,
  }));
  return { ledger: { txs: l.txs.concat(added), goal: l.goal }, added };
}

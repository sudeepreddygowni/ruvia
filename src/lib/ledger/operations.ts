// Ledger operations: pure functions that take the current ledger and return the next one.
// They hold the rules from V2.1 workspace-logic.js (saveTx, deleteTx, saveGoal, loadSample, importConfirm, …)
// without any React or storage code, so every rule is unit-tested on its own. LedgerStore applies them and
// saves the result; screens never edit transactions or the goal directly.
import type { Goal, ImportBatchRef, Transaction, TxType } from '../../types/ledger';
import { parseDate } from '../dates/dates';
import { sampleData } from '../finance/ledger';
import { dupKey, type ImportRow } from '../import/csv';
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
  // RUVIA-005E: an imported record that is really changed still belongs to its import, marked as edited, so removing
  // that import can say so (and offer to keep it).
  const changed = tx.type !== old.type || tx.amountPaise !== old.amountPaise || tx.category !== old.category || tx.date !== old.date || (tx.note || '') !== (old.note || '');
  if (old.batch && changed && !old.batch.edited) tx.batch = { ...old.batch, edited: true };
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

/**
 * One active goal: editing keeps its id, creating gives a new one. RUVIA-005C: the goal records who owns it.
 * A new goal is the user's. An edit that changes the sample goal makes it the user's own (it is then kept when
 * sample data is removed); saving it unchanged leaves it a sample. Creating while another goal exists (for
 * example one set in another tab) replaces it, as before, with a new id.
 */
export function setGoal(l: Ledger, goal: Omit<Goal, 'id' | 'source'>, newId: string, editing = true): Ledger {
  const old = l.goal;
  if (!old || !editing) return { txs: l.txs, goal: { id: newId, ...goal, source: 'user' } };
  const same = old.name === goal.name && old.targetPaise === goal.targetPaise && old.targetDate === goal.targetDate;
  const source = old.source === 'sample' && same ? 'sample' : 'user';
  return { txs: l.txs, goal: { id: old.id, ...goal, source } };
}

export function removeGoal(l: Ledger): Ledger {
  return { txs: l.txs, goal: null };
}

// ---------- sample data ----------
//
// RUVIA-005C ownership rules. Samples are recognised only by provenance saved with the record, never by name,
// amount, date, category or note:
//   - a transaction is a sample when source === 'sample' (set by "Load sample data", kept through edits and
//     backups, cleared only by the explicit "Keep as my own" action);
//   - the goal is a sample when goal.source === 'sample' (set by "Load sample data", cleared by changing it).
// A goal saved before RUVIA-005C has no source. Even when its id points at the sample records it may have been
// personalised, so it is treated as the user's own and kept; the confirmation says so (legacySampleGoal).

export function sampleCount(txs: Transaction[]): number {
  return txs.filter((t) => t.source === 'sample').length;
}

/** True only for a goal that "Load sample data" created and the user has not changed. */
export function isSampleGoal(goal: Goal | null): boolean {
  return !!goal && goal.source === 'sample';
}

/**
 * A goal from before RUVIA-005C whose id links it to sample records ("g<stamp>" ↔ "s<stamp>_n"). It was created
 * by sample loading but could have been edited since (edits kept the id), so it is never removed automatically.
 */
export function legacySampleGoal(goal: Goal | null, txs: Transaction[]): boolean {
  if (!goal || goal.source !== undefined || !/^g\d+$/.test(goal.id)) return false;
  const prefix = 's' + goal.id.slice(1) + '_';
  return txs.some((t) => t.source === 'sample' && t.id.startsWith(prefix));
}

/** What "Remove sample data" would do to this ledger. Used for the confirmation and for the result message. */
export interface SamplePlan {
  /** Sample transactions that would be removed. */
  samples: number;
  /** Transactions that are not samples (added by hand, imported, restored or kept as own). They all stay. */
  own: number;
  /** The goal that would be removed with the samples (an unchanged sample goal), or null. */
  goalRemoved: Goal | null;
  /** The goal that stays, or null. */
  goalKept: Goal | null;
  /** The kept goal is an older, unlabelled goal created by sample loading (see legacySampleGoal). */
  goalKeptLegacy: boolean;
  /** Anything to remove at all. */
  any: boolean;
}

export function samplePlan(l: Ledger): SamplePlan {
  const samples = sampleCount(l.txs);
  const goalRemoved = isSampleGoal(l.goal) ? l.goal : null;
  const goalKept = goalRemoved ? null : l.goal;
  return { samples, own: l.txs.length - samples, goalRemoved, goalKept, goalKeptLegacy: legacySampleGoal(goalKept, l.txs), any: samples > 0 || !!goalRemoved };
}

/**
 * Adds the 13 fictional records, and the sample goal only when there is no goal (a goal of the user's is never
 * replaced). Returns null when sample records are already loaded, so repeated loading never duplicates them.
 */
export function addSamples(l: Ledger, today: string): { ledger: Ledger; keptGoal: boolean } | null {
  if (sampleCount(l.txs) > 0) return null;
  const sd = sampleData(today);
  return { ledger: { txs: l.txs.concat(sd.txs), goal: l.goal || sd.goal }, keptGoal: !!l.goal };
}

/**
 * The one removal used by Overview, Transactions and Settings. Removes every transaction whose saved source is
 * 'sample' and the goal only if it is an unchanged sample goal. Every other record and goal is returned untouched
 * (same objects, same order). Returns what was actually removed, which may differ from an earlier confirmation
 * if another tab changed the ledger in between.
 */
export function removeSamples(l: Ledger): { ledger: Ledger; plan: SamplePlan } {
  const plan = samplePlan(l);
  return { ledger: { txs: l.txs.filter((t) => t.source !== 'sample'), goal: plan.goalRemoved ? null : l.goal }, plan };
}

/**
 * "Keep as my own transaction": an explicit choice that turns a sample record into the user's own (source
 * 'manual', the label for records added by hand). Id, amount, date, category, note and creation time are kept.
 * Returns null when the record no longer exists or is not a sample.
 */
export function keepAsOwn(l: Ledger, id: string): Ledger | null {
  const t = l.txs.find((x) => x.id === id);
  if (!t || t.source !== 'sample') return null;
  return { txs: l.txs.map((x) => (x.id === id ? { ...x, source: 'manual' } : x)), goal: l.goal };
}

/**
 * Undo of a deleted record, made safe against a later "Remove sample data" (in this tab or another one): a
 * sample record is not brought back when sample data existed after it was deleted and none exists now, because
 * the user has removed the samples since. Other records are restored exactly as restoreTransaction does.
 */
export function undoDelete(l: Ledger, tx: Transaction, sampleDataLeftAfterDelete: boolean): { ledger: Ledger; restored: boolean } {
  if (tx.source === 'sample' && sampleDataLeftAfterDelete && !samplePlan(l).any) return { ledger: l, restored: false };
  const next = restoreTransaction(l, tx);
  return { ledger: next, restored: next !== l };
}

// ---------- import ----------

/** RUVIA-005E: a file name made safe to show and store: no folders, no control characters, at most 80 characters. */
export function safeImportName(name: string): string {
  // eslint-disable-next-line no-control-regex -- removing control characters is the point
  const base = String(name || '').split(/[\\/]/).pop()!.replace(/[\u0000-\u001f\u007f]/g, '').trim();
  return (base || 'CSV statement').slice(0, 80);
}

/**
 * V2.1 importConfirm(): only rows that are ticked and valid become records (source "csv").
 * RUVIA-005E: the rows are checked again against the ledger as it is at this moment (it may have changed in another
 * tab while the statement was reviewed). A row that was not flagged as a duplicate during the review but now equals
 * a saved record is skipped and counted; a row the user ticked although it was flagged stays the user's explicit
 * choice. Every added record carries the import's batch details when `batch` is given.
 */
export function importRows(l: Ledger, rows: ImportRow[], now: number, batch?: { id: string; name: string }): { ledger: Ledger; added: Transaction[]; skipped: number } {
  const saved = new Set(l.txs.map((t) => dupKey(t)));
  let skipped = 0;
  const use = rows.filter((r) => {
    if (!(r.include && r.valid && r.paise !== undefined)) return false;
    if (!r.dup && saved.has(dupKey({ date: r.form.date, type: r.form.type, amountPaise: r.paise, note: r.form.note }))) { skipped++; return false; }
    return true;
  });
  const ref: ImportBatchRef | null = batch && use.length ? { id: batch.id, name: safeImportName(batch.name), at: now, n: use.length } : null;
  const added: Transaction[] = use.map((r, i) => {
    const t: Transaction = {
      id: 'c' + now.toString(36) + '_' + i, date: r.form.date, type: r.form.type as TxType, category: r.form.category,
      amountPaise: r.paise as number, note: r.form.note, source: 'csv', created: now + i,
    };
    if (ref) t.batch = { ...ref };
    return t;
  });
  return { ledger: { txs: l.txs.concat(added), goal: l.goal }, added, skipped };
}

// ---------- bulk operations (RUVIA-005E) ----------
//
// Every bulk removal works on exact transaction ids chosen by the user (or, for an import, on the import's batch
// id). Nothing is ever matched by amount, note, category or date. Undo puts back only the removed records, into
// the ledger as it is when Undo is pressed, so anything added or changed since is kept.

/** What an Undo needs to know about the moment of the removal. */
export interface UndoGuard {
  /** Ids of records that are not samples and were still there after the removal. */
  survivors: string[];
  /** Sample data was still present after the removal. */
  sampleLeft: boolean;
}

function guardAfter(next: Ledger): UndoGuard {
  return { survivors: next.txs.filter((t) => t.source !== 'sample').map((t) => t.id), sampleLeft: samplePlan(next).any };
}

/** Removes the records with these ids that still exist. Ids that are gone already are simply not found. */
export function deleteMany(l: Ledger, ids: Iterable<string>): { ledger: Ledger; removed: Transaction[]; guard: UndoGuard } {
  const want = new Set(ids);
  const removed = l.txs.filter((t) => want.has(t.id));
  if (!removed.length) return { ledger: l, removed, guard: guardAfter(l) };
  const next = { txs: l.txs.filter((t) => !want.has(t.id)), goal: l.goal };
  return { ledger: next, removed, guard: guardAfter(next) };
}

export interface RestoreResult {
  ledger: Ledger;
  /** Records put back. */
  restored: number;
  /** Removed records that were already present again (never duplicated). */
  present: number;
  /** Sample records not brought back because sample data was removed after the deletion. */
  skippedSamples: number;
  /** The goal removed with the records was put back (only when no goal has been set since). */
  goalRestored: boolean;
  /** Nothing was restored: the ledger was replaced or cleared since (backup restore, Clear history, Delete all). */
  refused: boolean;
}

/**
 * Undo of a bulk removal. Restores exactly the removed records (same ids, amounts, dates, creation times, notes,
 * sample and import provenance) that are not present now. Refuses when none of the user's records that survived
 * the removal still exist, because then the ledger has been replaced or cleared since and bringing old records
 * back into it would be a surprise. Sample records are not brought back if sample data has been removed since.
 */
export function restoreMany(l: Ledger, removed: Transaction[], guard: UndoGuard, goal: Goal | null = null): RestoreResult {
  const ids = new Set(l.txs.map((t) => t.id));
  const none = { ledger: l, restored: 0, present: 0, skippedSamples: 0, goalRestored: false };
  if (guard.survivors.length && !guard.survivors.some((id) => ids.has(id))) return { ...none, refused: true };
  const samplesGone = guard.sampleLeft && !samplePlan(l).any;
  let present = 0, skippedSamples = 0;
  const back = removed.filter((t) => {
    if (ids.has(t.id)) { present++; return false; }
    if (samplesGone && t.source === 'sample') { skippedSamples++; return false; }
    ids.add(t.id);
    return true;
  });
  const goalRestored = !!goal && !l.goal && !(samplesGone && goal.source === 'sample');
  if (!back.length && !goalRestored) return { ...none, present, skippedSamples, refused: false };
  return { ledger: { txs: l.txs.concat(back), goal: goalRestored ? goal : l.goal }, restored: back.length, present, skippedSamples, goalRestored, refused: false };
}

/**
 * Clear transaction history: removes the records that existed when the user confirmed (their ids), never records
 * added since (for example in another tab), and the goal only when the user chose to. The theme and every other
 * stored value are untouched (only `ruvia.v1` is written).
 */
export function clearHistory(l: Ledger, ids: Iterable<string>, removeTheGoal: boolean): { ledger: Ledger; removed: Transaction[]; goalRemoved: Goal | null; kept: number; guard: UndoGuard } {
  const r = deleteMany(l, ids);
  const goalRemoved = removeTheGoal ? l.goal : null;
  const next = { txs: r.ledger.txs, goal: removeTheGoal ? null : l.goal };
  return { ledger: next, removed: r.removed, goalRemoved, kept: next.txs.length, guard: guardAfter(next) };
}

/** One CSV import as listed in Capture, worked out from the records that still carry its batch details. */
export interface BatchInfo {
  id: string;
  name: string;
  at: number;
  /** Records the import added. */
  imported: number;
  /** Of those, still in the ledger. */
  present: number;
  /** Of those, changed after the import. */
  edited: number;
  ids: string[];
  editedIds: string[];
}

/** Imports that still have records in the ledger, newest first. Records without batch details are never listed. */
export function batchList(txs: Transaction[]): BatchInfo[] {
  const map = new Map<string, BatchInfo>();
  for (const t of txs) {
    if (!t.batch) continue;
    let b = map.get(t.batch.id);
    if (!b) { b = { id: t.batch.id, name: t.batch.name, at: t.batch.at, imported: t.batch.n, present: 0, edited: 0, ids: [], editedIds: [] }; map.set(b.id, b); }
    b.present++; b.ids.push(t.id);
    if (t.batch.edited) { b.edited++; b.editedIds.push(t.id); }
  }
  return Array.from(map.values()).sort((a, b) => b.at - a.at);
}

/** Removes the records of one import (by batch id), except the ids the user chose to keep. */
export function removeBatch(l: Ledger, batchId: string, keep: Iterable<string> = []): { ledger: Ledger; removed: Transaction[]; guard: UndoGuard } {
  const k = new Set(keep);
  return deleteMany(l, l.txs.filter((t) => t.batch && t.batch.id === batchId && !k.has(t.id)).map((t) => t.id));
}

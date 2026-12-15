// Backup / stored-ledger validation, ported unchanged from V2.1 finance-engine.js (validateBackup).
// Used both for restoring a downloaded backup and for loading `ruvia.v1` from localStorage.
import type { Goal, ImportBatchRef, Transaction } from '../../types/ledger';
import { parseDate } from '../dates/dates';
import { EXPENSE_CATS, INCOME_CATS, MAX_PAISE } from '../finance/categories';

export type BackupValidation =
  | { txs: Transaction[]; goal: Goal | null; bad: number; error?: undefined }
  | { error: string; txs?: undefined; goal?: undefined; bad?: undefined };

/**
 * RUVIA-005E: the import-batch details saved with a record, or null when they are missing or not well formed.
 * A record with malformed details still loads (without them); a backup restore refuses them (restoreProblems).
 */
export function batchRef(v: unknown): ImportBatchRef | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const b = v as Record<string, unknown>;
  if (typeof b.id !== 'string' || !/^[A-Za-z0-9_-]{1,40}$/.test(b.id)) return null;
  if (typeof b.name !== 'string' || b.name.length > 80) return null;
  if (!Number.isInteger(b.at) || (b.at as number) < 0) return null;
  if (!Number.isInteger(b.n) || (b.n as number) < 1 || (b.n as number) > 100000) return null;
  if (b.edited !== undefined && typeof b.edited !== 'boolean') return null;
  const out: ImportBatchRef = { id: b.id, name: b.name, at: b.at as number, n: b.n as number };
  if (b.edited) out.edited = true;
  return out;
}

/** Keeps every well-formed record, counts the rest in `bad`; rejects files that are not RUVIA data. */
export function validateBackup(obj: unknown): BackupValidation {
  const o = obj as { app?: unknown; transactions?: unknown; goal?: unknown } | null | undefined;
  if (!o || o.app !== 'RUVIA' || !Array.isArray(o.transactions)) return { error: 'This is not a RUVIA backup file.' };
  let bad = 0;
  const txs: Transaction[] = [];
  (o.transactions as unknown[]).forEach((raw) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- untrusted JSON, checked field by field below
    const t = raw as any;
    const ok = t && typeof t.id === 'string' && (t.type === 'income' || t.type === 'expense') && parseDate(t.date) &&
      Number.isInteger(t.amountPaise) && t.amountPaise > 0 && t.amountPaise <= MAX_PAISE &&
      (t.type === 'income' ? INCOME_CATS : EXPENSE_CATS).indexOf(t.category) >= 0;
    if (ok) {
      const tx: Transaction = { id: t.id, date: t.date, type: t.type, category: t.category, amountPaise: t.amountPaise, note: String(t.note || '').slice(0, 120), source: t.source || 'manual', created: t.created || 0 };
      // RUVIA-005E: keep well-formed import-batch details; anything else is dropped (the record itself still loads).
      const b = batchRef(t.batch);
      if (b) tx.batch = b;
      txs.push(tx);
    }
    else bad++;
  });
  let goal: Goal | null = null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- untrusted JSON, checked field by field below
  const g = o.goal as any;
  if (g && typeof g.name === 'string' && Number.isInteger(g.targetPaise) && g.targetPaise > 0 && parseDate(g.targetDate)) goal = { id: g.id || 'g' + Date.now(), name: g.name.slice(0, 40), targetPaise: g.targetPaise, targetDate: g.targetDate };
  // RUVIA-005C: keep the goal's owner (sample / user). Unknown values are dropped, so the goal counts as the user's own.
  if (goal && (g.source === 'sample' || g.source === 'user')) goal.source = g.source;
  return { txs, goal, bad };
}

/**
 * RUVIA-005: the stricter check for restoring a backup file from Settings, run before validateBackup and before
 * anything is replaced. validateBackup stays lenient (it also loads `ruvia.v1` at start-up, where skipping one bad
 * record is better than refusing the whole ledger); a restore instead refuses the whole file if any record or the
 * goal breaks the rules the app's own forms enforce, so a hand-edited file can never bring in data the app could
 * not have created. Past goal dates (expired goals) and records without `created` (older backups) stay valid.
 * Returns a list of readable problems, empty when the file can be restored.
 */
export function restoreProblems(obj: unknown, todayS: string): string[] {
  const o = obj as { app?: unknown; transactions?: unknown; goal?: unknown } | null | undefined;
  if (!o || o.app !== 'RUVIA' || !Array.isArray(o.transactions)) return ['it is not a RUVIA backup file'];
  const problems: string[] = [];
  const seen = new Map<string, number>();
  (o.transactions as unknown[]).forEach((raw, i) => {
    const n = 'record ' + (i + 1);
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) { problems.push(n + ' is not a transaction'); return; }
    const t = raw as Record<string, unknown>;
    if (typeof t.id !== 'string' || !t.id.trim()) problems.push(n + ' has no id');
    else if (seen.has(t.id)) problems.push(n + ' repeats the id of record ' + seen.get(t.id));
    else seen.set(t.id, i + 1);
    if (t.type !== 'income' && t.type !== 'expense') problems.push(n + ' is neither money in nor money out');
    else if ((t.type === 'income' ? INCOME_CATS : EXPENSE_CATS).indexOf(t.category as string) < 0) problems.push(n + ' has a category that does not match its type');
    if (!parseDate(t.date)) problems.push(n + ' has an invalid date');
    else if ((t.date as string) < '2000-01-01') problems.push(n + ' is dated before 2000');
    else if ((t.date as string) > todayS) problems.push(n + ' is dated in the future');
    if (!Number.isInteger(t.amountPaise) || (t.amountPaise as number) <= 0 || (t.amountPaise as number) > MAX_PAISE) problems.push(n + ' has an amount outside ₹0.01 to ₹10,00,000');
    if (t.note !== undefined && t.note !== null && (typeof t.note !== 'string' || t.note.length > 120)) problems.push(n + ' has a note that is not text of up to 120 characters');
    if (t.created !== undefined && t.created !== null && !(Number.isInteger(t.created) && (t.created as number) >= 0)) problems.push(n + ' has an invalid creation time');
    if (t.source !== undefined && t.source !== null && typeof t.source !== 'string') problems.push(n + ' has an invalid source');
    if (t.batch !== undefined && t.batch !== null && !batchRef(t.batch)) problems.push(n + ' has invalid import details');
  });
  const g = o.goal;
  if (g !== undefined && g !== null) {
    if (typeof g !== 'object' || Array.isArray(g)) problems.push('the goal is not valid');
    else {
      const goal = g as Record<string, unknown>;
      if (typeof goal.name !== 'string' || !goal.name.trim()) problems.push('the goal has no name');
      else if (goal.name.length > 40) problems.push('the goal name is longer than 40 characters');
      if (!Number.isInteger(goal.targetPaise) || (goal.targetPaise as number) <= 0 || (goal.targetPaise as number) > MAX_PAISE) problems.push('the goal target is outside ₹0.01 to ₹10,00,000');
      if (!parseDate(goal.targetDate)) problems.push('the goal has an invalid target date');
      if (goal.id !== undefined && goal.id !== null && typeof goal.id !== 'string') problems.push('the goal has an invalid id');
      if (goal.source !== undefined && goal.source !== null && goal.source !== 'sample' && goal.source !== 'user') problems.push('the goal has an unknown owner');
    }
  }
  return problems;
}

/** One sentence for the Settings message, e.g. "This backup has 2 problems: record 3 …; the goal has no name." */
export function restoreProblemMessage(problems: string[]): string {
  const shown = problems.slice(0, 3).join('; ');
  const more = problems.length > 3 ? '; and ' + (problems.length - 3) + ' more' : '';
  return 'This backup has ' + problems.length + (problems.length === 1 ? ' problem' : ' problems') + ': ' + shown + more + '.';
}

/** The JSON backup downloaded from Settings (and offered before large removals, RUVIA-005E). */
export function backupText(txs: Transaction[], goal: Goal | null, now: Date = new Date()): string {
  return JSON.stringify({ app: 'RUVIA', version: 1, exportedAt: now.toISOString(), transactions: txs, goal }, null, 2);
}

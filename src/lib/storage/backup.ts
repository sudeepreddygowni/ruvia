// Backup / stored-ledger validation, ported unchanged from V2.1 finance-engine.js (validateBackup).
// Used both for restoring a downloaded backup and for loading `ruvia.v1` from localStorage.
import type { Goal, Transaction } from '../../types/ledger';
import { parseDate } from '../dates/dates';
import { EXPENSE_CATS, INCOME_CATS, MAX_PAISE } from '../finance/categories';

export type BackupValidation =
  | { txs: Transaction[]; goal: Goal | null; bad: number; error?: undefined }
  | { error: string; txs?: undefined; goal?: undefined; bad?: undefined };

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
    if (ok) txs.push({ id: t.id, date: t.date, type: t.type, category: t.category, amountPaise: t.amountPaise, note: String(t.note || '').slice(0, 120), source: t.source || 'manual', created: t.created || 0 });
    else bad++;
  });
  let goal: Goal | null = null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- untrusted JSON, checked field by field below
  const g = o.goal as any;
  if (g && typeof g.name === 'string' && Number.isInteger(g.targetPaise) && g.targetPaise > 0 && parseDate(g.targetDate)) goal = { id: g.id || 'g' + Date.now(), name: g.name.slice(0, 40), targetPaise: g.targetPaise, targetDate: g.targetDate };
  return { txs, goal, bad };
}

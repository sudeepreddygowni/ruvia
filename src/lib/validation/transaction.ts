// Amount and transaction validation, ported unchanged from V2.1 finance-engine.js.
// Messages are user-facing copy from the approved prototype.
import type { TxForm } from '../../types/ledger';
import { parseDate, today } from '../dates/dates';
import { EXPENSE_CATS, INCOME_CATS, MAX_PAISE } from '../finance/categories';

export type AmountResult = { paise: number; error?: undefined } | { error: string; paise?: undefined };

/** Parses user-typed rupees ("1,000", "₹150.50") into integer paise without floating-point maths. */
export function parseAmount(str: unknown): AmountResult {
  const s = String(str == null ? '' : str).trim().replace(/,/g, '').replace(/^₹\s*/, '');
  if (s === '') return { error: 'Enter an amount.' };
  if (/^-/.test(s)) return { error: 'Amount must be positive. Choose Money in or Money out instead of a minus sign.' };
  if (!/^\d+(\.\d+)?$/.test(s)) return { error: 'Use numbers only, like 150 or 150.50.' };
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return { error: 'Use at most two decimal places.' };
  const parts = s.split('.');
  if (parts[0].length > 9) return { error: 'That amount is beyond the supported range (up to ₹10,00,000).' };
  const paise = parseInt(parts[0], 10) * 100 + (parts[1] ? parseInt((parts[1] + '0').slice(0, 2), 10) : 0);
  if (paise <= 0) return { error: 'Amount must be more than ₹0.' };
  if (paise > MAX_PAISE) return { error: 'That amount is beyond the supported range (up to ₹10,00,000).' };
  return { paise };
}

export type TxErrors = Partial<Record<'type' | 'amount' | 'category' | 'date' | 'note', string>>;

export interface TxValidation {
  ok: boolean;
  errors: TxErrors;
  paise: number | undefined;
}

/** F1 validation: type, positive amount, matching category, real non-future date from 2000, note ≤ 120. */
export function validateTx(f: TxForm, todayS?: string): TxValidation {
  const t = todayS || today();
  const errors: TxErrors = {};
  if (f.type !== 'income' && f.type !== 'expense') errors.type = 'Choose Money in or Money out.';
  const a = parseAmount(f.amount);
  if (a.error) errors.amount = a.error;
  const cats = f.type === 'income' ? INCOME_CATS : EXPENSE_CATS;
  if (!f.category) errors.category = 'Choose a category.';
  else if (cats.indexOf(f.category) < 0) errors.category = 'Choose a category that matches the transaction type.';
  if (!f.date) errors.date = 'Choose a date.';
  else if (!parseDate(f.date)) errors.date = 'That date does not exist. Check the day and month.';
  else if (f.date > t) errors.date = 'Completed transactions cannot be in the future.';
  else if (f.date < '2000-01-01') errors.date = 'Choose a date from 2000 onwards.';
  if (f.note && f.note.length > 120) errors.note = 'Keep the note under 120 characters.';
  const ok = Object.keys(errors).length === 0;
  return { ok, errors, paise: a.paise };
}

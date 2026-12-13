// Public interface of the RUVIA finance engine.
//
// `RV` keeps the exact member names of the V2.1 engine object (src/finance-engine.js in the reference),
// so Phase 2 can move workspace logic across with `RV.summary(...)`, `RV.inr(...)` etc. unchanged.
// The implementation is a line-by-line TypeScript port; tests/unit/finance-parity.test.ts checks it
// against the original JavaScript on generated inputs.
import { addDays, daysBetween, fmtDate, parseDate, today } from '../dates/dates';
import { importPreview, parseCSV, toCSV } from '../import/csv';
import { validateBackup } from '../storage/backup';
import { parseAmount, validateTx } from '../validation/transaction';
import { CAT_COLORS, CAT_ICON, EXPENSE_CATS, INCOME_CATS, MAX_PAISE } from './categories';
import { filterTx, goalState, sampleData, sortTx, summary, weekly } from './ledger';
import { inr } from './money';

export const RV = {
  INCOME_CATS, EXPENSE_CATS, CAT_COLORS, CAT_ICON, MAX_PAISE,
  today, addDays, daysBetween, parseDate, inr, fmtDate,
  parseAmount, validateTx, summary, goalState, weekly,
  sampleData, sortTx, filterTx, parseCSV, importPreview,
  toCSV, validateBackup,
} as const;

export * from './categories';
export * from './ledger';
export * from './money';

// CSV parsing, import preview and export, ported unchanged from V2.1 finance-engine.js.
// The parser is self-contained (quoted fields, "" escapes, CRLF, BOM); no third-party library.
import type { Transaction, TxForm, TxType } from '../../types/ledger';
import { pad } from '../dates/dates';
import { EXPENSE_CATS, INCOME_CATS } from '../finance/categories';
import { sortTx } from '../finance/ledger';
import { validateTx, type TxErrors } from '../validation/transaction';

/**
 * `lines`, when given, receives the file line on which each returned row starts (1-based). RUVIA-005E: a quoted
 * note can span several lines, so the row number is not the line number; the review shows the real line.
 */
export function parseCSV(text: unknown, lines?: number[]): string[][] {
  const rows: string[][] = [], starts: number[] = [];
  let row: string[] = [], cell = '', i = 0, q = false, line = 1, start = 1;
  const s = String(text).replace(/^\uFEFF/, '');
  while (i < s.length) {
    const c = s[i];
    if (q) {
      if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else { cell += c; if (c === '\n' || (c === '\r' && s[i + 1] !== '\n')) line++; }
    } else {
      if (c === '"') q = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && s[i + 1] === '\n') i++;
        row.push(cell); rows.push(row); starts.push(start); row = []; cell = '';
        line++; start = line;
      } else cell += c;
    }
    i++;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); starts.push(start); }
  const keep = rows.map((r) => r.some((x) => x.trim() !== ''));
  if (lines) starts.forEach((n, k) => { if (keep[k]) lines.push(n); });
  return rows.filter((_, k) => keep[k]);
}

export function normType(s: unknown): TxType | '' {
  const v = String(s || '').trim().toLowerCase();
  if (['income', 'in', 'money in', 'credit', 'cr'].indexOf(v) >= 0) return 'income';
  if (['expense', 'out', 'money out', 'debit', 'dr', 'spent'].indexOf(v) >= 0) return 'expense';
  return '';
}

export function normCat(s: unknown, type: TxType | ''): string {
  const v = String(s || '').trim().toLowerCase();
  const list = type === 'income' ? INCOME_CATS : type === 'expense' ? EXPENSE_CATS : [];
  for (let i = 0; i < list.length; i++) if (list[i].toLowerCase() === v) return list[i];
  const alias: Record<string, string> = { food: 'Food and snacks', snacks: 'Food and snacks', books: 'Books and education', education: 'Books and education', other: type === 'income' ? 'Other income' : 'Other expenses', gift: 'Gifts', reward: 'Rewards', pocket: 'Pocket money' };
  if (alias[v] && list.indexOf(alias[v]) >= 0) return alias[v];
  return '';
}

/** Accepts YYYY-MM-DD, or DD/MM/YYYY (Indian order) with /, - or . separators. */
export function normDate(s: unknown): string {
  let v = String(s || '').trim();
  const m = v.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/);
  if (m) v = m[3] + '-' + pad(+m[2]) + '-' + pad(+m[1]);
  return v;
}

export function dupKey(t: { date: string; type: string; amountPaise: number | undefined; note?: string }): string {
  return t.date + '|' + t.type + '|' + t.amountPaise + '|' + (t.note || '').trim().toLowerCase();
}

/** Duplicate label for where an equal record was found (saved record, fictional sample, or earlier in the file). */
export function dupText(where: string): string {
  return where === 'saved' ? 'Already in your records' : where === 'sample' ? 'Matches a sample record' : 'Repeated in this file';
}

export interface ImportRow {
  line: number;
  raw: string;
  form: TxForm & { type: TxType | ''; note: string };
  errors: TxErrors;
  valid: boolean;
  paise: number | undefined;
  /** '' | 'Already in your records' | 'Matches a sample record' | 'Repeated in this file' */
  dup: string;
  include: boolean;
  /**
   * RUVIA-005C: the row came from a RUVIA export that marked it as a fictional sample (source column). Such rows
   * are listed but not ticked, so importing an export never silently turns samples into the user's own records.
   */
  sample?: boolean;
}

export type ImportPreview =
  | { rows: ImportRow[]; error?: undefined; message?: undefined }
  | { error: 'empty' | 'structure'; message: string; rows?: undefined };

/** Reads a CSV statement into validated rows; duplicates are flagged and unticked, never dropped. */
export function importPreview(text: unknown, existing: Pick<Transaction, 'date' | 'type' | 'amountPaise' | 'note' | 'source'>[] | null | undefined, todayS?: string): ImportPreview {
  const lines: number[] = [];
  const rows = parseCSV(text, lines);
  if (!rows.length) return { error: 'empty', message: 'This file is empty. Add a header row and at least one transaction.' };
  const head = rows[0].map((h) => h.trim().toLowerCase());
  const idx = { date: head.indexOf('date'), type: head.indexOf('type'), category: head.indexOf('category'), amount: head.indexOf('amount'), note: head.indexOf('note'), source: head.indexOf('source') };
  const missing = (['date', 'type', 'category', 'amount'] as const).filter((k) => idx[k] < 0);
  if (missing.length) return { error: 'structure', message: 'The header row is missing: ' + missing.join(', ') + '. Expected columns: date, type, category, amount, note.' };
  if (rows.length < 2) return { error: 'empty', message: 'The file has a header row but no transactions.' };
  const seen: Record<string, string> = {};
  (existing || []).forEach((t) => { const k = dupKey(t); if (seen[k] !== 'saved') seen[k] = t.source === 'sample' ? 'sample' : 'saved'; });
  const out = rows.slice(1).map((r, n) => {
    const type = normType(r[idx.type]);
    const form = { type, date: normDate(r[idx.date]), category: normCat(r[idx.category], type), amount: (r[idx.amount] || '').trim(), note: idx.note >= 0 ? (r[idx.note] || '').trim() : '' };
    const v = validateTx(form, todayS);
    const rec: ImportRow = { line: lines[n + 1], raw: r.join(', '), form, errors: v.errors, valid: v.ok, paise: v.paise, dup: '', include: false };
    if (idx.source >= 0 && (r[idx.source] || '').trim().toLowerCase() === 'sample') rec.sample = true;
    if (v.ok) {
      const k = dupKey({ date: form.date, type, amountPaise: v.paise, note: form.note });
      if (seen[k]) rec.dup = dupText(seen[k]);
      else seen[k] = 'file';
    }
    rec.include = rec.valid && !rec.dup && !rec.sample;
    return rec;
  });
  return { rows: out };
}

/** Export: date,type,category,amount,note with amounts in rupees to 2 places, newest first. */
export function toCSV(txs: Transaction[]): string {
  const esc = (v: unknown) => { const s = String(v == null ? '' : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const lines = ['date,type,category,amount,note'];
  sortTx(txs).forEach((t) => { lines.push([t.date, t.type, t.category, (t.amountPaise / 100).toFixed(2), t.note || ''].map(esc).join(',')); });
  return lines.join('\n');
}

/**
 * CSV for "Export CSV" in Settings. Same columns and order as toCSV(), with two safety changes for files
 * opened in spreadsheet apps: a cell that starts with = + - @ tab or carriage return gets a leading
 * apostrophe, so it is shown as text instead of being run as a formula; and carriage returns are quoted
 * like newlines. Only the exported file changes; the saved record keeps the note exactly as typed.
 */
export function toCSVExport(txs: Transaction[], opts: { withSource?: boolean } = {}): string {
  const cell = (v: unknown) => {
    let s = String(v == null ? '' : v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  // RUVIA-005C: withSource adds a source column (sample / own) so a full export keeps sample provenance.
  const lines = ['date,type,category,amount,note' + (opts.withSource ? ',source' : '')];
  sortTx(txs).forEach((t) => {
    const row = [t.date, t.type, t.category, (t.amountPaise / 100).toFixed(2), t.note || ''];
    if (opts.withSource) row.push(t.source === 'sample' ? 'sample' : 'own');
    lines.push(row.map(cell).join(','));
  });
  return lines.join('\n');
}

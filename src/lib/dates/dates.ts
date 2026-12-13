// Calendar-date helpers ported unchanged from V2.1 finance-engine.js.
// Dates are YYYY-MM-DD strings in the browser's local time zone; day differences use UTC day numbers
// so daylight-saving changes never add or lose a day.

export function pad(n: number): string {
  return (n < 10 ? '0' : '') + n;
}

export function dateStr(d: Date): string {
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
}

export function today(): string {
  return dateStr(new Date());
}

/** Returns a local Date for a real calendar date, or null for malformed or impossible dates (e.g. 2026-02-30). */
export function parseDate(s: unknown): Date | null {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const y = +s.slice(0, 4), m = +s.slice(5, 7), d = +s.slice(8, 10);
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
  return dt;
}

export function dayNum(s: string): number {
  const p = s.split('-');
  return Math.round(Date.UTC(+p[0], +p[1] - 1, +p[2]) / 86400000);
}

/** Adds n calendar days. Expects a valid date string (as the original did). */
export function addDays(s: string, n: number): string {
  const d = parseDate(s) as Date;
  d.setDate(d.getDate() + n);
  return dateStr(d);
}

/** Whole calendar days from a to b (b − a). */
export function daysBetween(a: string, b: string): number {
  return dayNum(b) - dayNum(a);
}

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "12 Dec 2026", or "12 Dec" when withYear is false. Invalid input is returned unchanged. */
export function fmtDate(s: string, withYear?: boolean): string {
  const d = parseDate(s);
  if (!d) return s;
  return d.getDate() + ' ' + MONTHS[d.getMonth()] + (withYear === false ? '' : ' ' + d.getFullYear());
}

import { pad } from '../dates/dates';

export interface InrOptions {
  /** true: always show paise (.00); false: never; unset: only when non-zero. */
  paise?: boolean;
  /** Prefix + or − (U+2212). */
  sign?: boolean;
}

/**
 * Formats integer paise as Indian rupees with lakh grouping: 12345678 → "₹1,23,456.78".
 * Negative values use the true minus sign (U+2212). Ported unchanged from V2.1.
 */
export function inr(paise: number, opts?: InrOptions): string {
  const o = opts || {};
  const neg = paise < 0, abs = Math.abs(paise);
  const rupees = Math.floor(abs / 100), p = abs % 100;
  const s = String(rupees);
  let last3 = s.slice(-3);
  const rest = s.slice(0, -3);
  if (rest) last3 = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + last3;
  const out = '₹' + last3 + ((o.paise || Boolean(p)) && o.paise !== false ? '.' + pad(p) : '');
  if (o.sign) return (neg ? '−' : '+') + out;
  return (neg ? '−' : '') + out;
}

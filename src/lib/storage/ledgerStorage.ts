// Storage contract for the ledger, taken from V2.1 workspace-logic.js load() / persist().
//
//   key:    ruvia.v1 (unchanged; existing browser data stays readable)
//   value:  { app: "RUVIA", version: 1, savedAt, transactions, goal }
//
// Rules carried over from V2.1:
//   - Missing key            -> empty ledger.
//   - Unreadable / not RUVIA -> status "corrupt": nothing is loaded, the raw text is kept so the user can
//                               download it, and nothing is overwritten until they choose "Start fresh".
//   - Invalid single records -> skipped and counted, the rest load.
//   - Storage unavailable    -> status "unavailable"; persist() returns false and the UI must say "Not saved".
//
// Browser storage is per origin. Data saved in the Claude Design preview does not appear on localhost or a
// deployed URL automatically; moving it needs Settings > Download a backup, then Restore on the new origin.
// The workspace reads and writes through LedgerStore (src/lib/ledger/ledgerStore.ts), which uses this module.
import type { Goal, LedgerFile, Transaction } from '../../types/ledger';
import { validateBackup } from './backup';

export const LEDGER_KEY = 'ruvia.v1';
/**
 * RUVIA-005F: the ledger's reset marker. It changes only when the whole ledger is replaced or emptied (backup
 * restore, Clear history, Delete all, Start fresh), never on ordinary additions, edits or deletions. An Undo
 * remembers the marker of the ledger it was made in and is refused if the marker has changed since, in any tab.
 * Kept beside `ruvia.v1` (whose format is unchanged), never part of a backup, and absent ("") for data saved
 * before RUVIA-005F, which therefore loads and undoes exactly as before.
 */
export const RESET_KEY = 'ruvia.v1.reset';

/** The saved reset marker ("" when none was ever written), or null when storage cannot be read. */
export function readResetMarker(storage: StorageLike | null): string | null {
  if (!storage) return null;
  try { return storage.getItem(RESET_KEY) || ''; } catch { return null; }
}

/** A new marker; time plus randomness, so a later reset never repeats an earlier one. */
export function newResetMarker(now: number = Date.now()): string {
  return now.toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export type LedgerLoad =
  | { status: 'ok'; txs: Transaction[]; goal: Goal | null; skipped: number }
  | { status: 'corrupt'; raw: string; txs: []; goal: null; skipped: 0 }
  | { status: 'unavailable'; txs: []; goal: null; skipped: 0 };

/** Returns window.localStorage, or null when the browser blocks access (some private modes throw on access). */
export function browserStorage(): StorageLike | null {
  try { return typeof window !== 'undefined' ? window.localStorage : null; } catch { return null; }
}

export function loadLedger(storage: StorageLike | null = browserStorage()): LedgerLoad {
  if (!storage) return { status: 'unavailable', txs: [], goal: null, skipped: 0 };
  let raw: string | null;
  try { raw = storage.getItem(LEDGER_KEY); } catch { return { status: 'unavailable', txs: [], goal: null, skipped: 0 }; }
  if (!raw) return { status: 'ok', txs: [], goal: null, skipped: 0 };
  let obj: unknown = null;
  try { obj = JSON.parse(raw); } catch { /* treated as corrupt below */ }
  const v = obj ? validateBackup(obj) : { error: 'not JSON' as const };
  if (v.error !== undefined) return { status: 'corrupt', raw, txs: [], goal: null, skipped: 0 };
  return { status: 'ok', txs: v.txs, goal: v.goal, skipped: v.bad };
}

export function ledgerFile(txs: Transaction[], goal: Goal | null, now: Date = new Date()): LedgerFile {
  return { app: 'RUVIA', version: 1, savedAt: now.toISOString(), transactions: txs, goal };
}

/** The exact text stored under `ruvia.v1` (the same JSON.stringify call V2.1 made). */
export function serializeLedger(txs: Transaction[], goal: Goal | null, now: Date = new Date()): string {
  return JSON.stringify(ledgerFile(txs, goal, now));
}

/** Writes the ledger. Returns false (never throws) when storage is missing, blocked or full. */
export function persistLedger(txs: Transaction[], goal: Goal | null, storage: StorageLike | null = browserStorage()): boolean {
  if (!storage) return false;
  try { storage.setItem(LEDGER_KEY, serializeLedger(txs, goal)); return true; } catch { return false; }
}

/** Sample records are labelled source "sample" so they can be removed without touching the user's own records. */
export function withoutSamples(txs: Transaction[]): Transaction[] {
  return txs.filter((t) => t.source !== 'sample');
}

// LedgerStore: the one authoritative copy of the transactions and the goal, and the only code that writes
// `localStorage['ruvia.v1']`. React reads it through useSyncExternalStore (src/app/LedgerProvider.tsx).
//
// Saving rules (V2.1 commit() plus the RUVIA-002 recovery rules):
//   - Every change is an operation applied to the current ledger, then saved at once. The result says
//     whether it was really saved; the UI never reports a save that did not happen.
//   - Storage unavailable (blocked/private mode): changes live in memory for this visit only.
//   - Write refused (e.g. storage full): status "failed"; changes stay in memory, the next change tries again.
//   - Corrupt saved data: kept untouched (download offered) until the user chooses "Start fresh". Until then
//     new changes are in memory only. V2.1 overwrote the damaged data on the first save; that is fixed here.
//   - Another tab saved since we last read: the change is applied on top of that newer ledger, so records
//     added in the other tab are not wiped out.
import type { Goal, Transaction } from '../../types/ledger';
import { LEDGER_KEY, RESET_KEY, loadLedger, newResetMarker, readResetMarker, serializeLedger, type StorageLike } from '../storage/ledgerStorage';
import type { Ledger } from './operations';

export type StorageStatus = 'ok' | 'unavailable' | 'failed' | 'corrupt';

export interface LedgerSnapshot {
  txs: Transaction[];
  goal: Goal | null;
  status: StorageStatus;
  /** Original text of unreadable saved data (status "corrupt"), offered as a download. */
  corruptRaw: string | null;
  /** Saved records that were not valid RUVIA records and were left out on load. */
  skipped: number;
  /** The saved text as it was when records were skipped, so it can still be downloaded. */
  skippedRaw: string | null;
  /** True when the ledger on screen differs from what is saved in the browser. */
  unsaved: boolean;
}

export type CommitResult =
  | { saved: true }
  /** "stale" (RUVIA-005F): an Undo was refused because the ledger was replaced since; nothing was changed. */
  | { saved: false; reason: 'unavailable' | 'failed' | 'corrupt' | 'stale' };

export interface CommitOptions {
  overwriteCorrupt?: boolean;
  /** RUVIA-005F: this operation replaces or empties the whole ledger; a new reset marker is saved first. */
  reset?: boolean;
  /** RUVIA-005F: apply only if the newest saved reset marker is still this one (an Undo); otherwise change nothing. */
  expectMarker?: string;
}

function readRaw(storage: StorageLike | null): { ok: true; raw: string | null } | { ok: false } {
  if (!storage) return { ok: false };
  try { return { ok: true, raw: storage.getItem(LEDGER_KEY) }; } catch { return { ok: false }; }
}

function snapshotFromStorage(storage: StorageLike | null): { snap: LedgerSnapshot; raw: string | null } {
  const r = readRaw(storage);
  if (!r.ok) return { raw: null, snap: { txs: [], goal: null, status: 'unavailable', corruptRaw: null, skipped: 0, skippedRaw: null, unsaved: false } };
  const l = loadLedger(storage);
  if (l.status === 'corrupt') return { raw: r.raw, snap: { txs: [], goal: null, status: 'corrupt', corruptRaw: l.raw, skipped: 0, skippedRaw: null, unsaved: false } };
  if (l.status === 'unavailable') return { raw: null, snap: { txs: [], goal: null, status: 'unavailable', corruptRaw: null, skipped: 0, skippedRaw: null, unsaved: false } };
  return { raw: r.raw, snap: { txs: l.txs, goal: l.goal, status: 'ok', corruptRaw: null, skipped: l.skipped, skippedRaw: l.skipped ? r.raw : null, unsaved: false } };
}

export class LedgerStore {
  private snap: LedgerSnapshot;
  /** The exact text we last read from or wrote to storage; a difference means another tab saved. */
  private lastRaw: string | null;
  private listeners = new Set<() => void>();
  private storage: StorageLike | null;
  private clock: () => Date;
  /** RUVIA-005F: reset marker of the ledger this tab holds (see RESET_KEY). */
  private marker: string;

  constructor(storage: StorageLike | null, clock: () => Date = () => new Date()) {
    this.storage = storage;
    this.clock = clock;
    const s = snapshotFromStorage(storage);
    this.snap = s.snap;
    this.lastRaw = s.raw;
    this.marker = readResetMarker(storage) ?? '';
  }

  getSnapshot = (): LedgerSnapshot => this.snap;

  /** The reset marker of the ledger as last read or written by this tab. An Undo records it (RUVIA-005F). */
  resetMarker = (): string => this.marker;

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  };

  private set(next: LedgerSnapshot) {
    this.snap = next;
    this.listeners.forEach((fn) => fn());
  }

  /**
   * Re-reads storage after another tab changed it (the `storage` event). Ignored while this tab holds
   * unsaved changes, so they are not thrown away; the next save applies them on top of the newer data.
   * Returns true when the ledger changed.
   */
  syncFromStorage(): boolean {
    if (this.snap.unsaved) return false;
    const r = readRaw(this.storage);
    if (r.ok && r.raw === this.lastRaw) return false;
    const s = snapshotFromStorage(this.storage);
    this.lastRaw = s.raw;
    this.marker = readResetMarker(this.storage) ?? this.marker;
    this.set({ ...s.snap, skipped: s.snap.skipped || this.snap.skipped, skippedRaw: s.snap.skippedRaw || this.snap.skippedRaw });
    return true;
  }

  /** Applies one operation to the newest ledger and saves it. */
  commit(op: (l: Ledger) => Ledger, opts: CommitOptions = {}): CommitResult {
    let base = this.snap;
    if (!base.unsaved && base.status !== 'unavailable') {
      const r = readRaw(this.storage);
      if (r.ok && r.raw !== this.lastRaw) {
        const s = snapshotFromStorage(this.storage);
        this.lastRaw = s.raw;
        base = { ...s.snap, skipped: s.snap.skipped || base.skipped, skippedRaw: s.snap.skippedRaw || base.skippedRaw };
      }
      // The newest saved marker: another tab may have replaced the ledger since this tab last looked.
      this.marker = readResetMarker(this.storage) ?? this.marker;
    }
    // RUVIA-005F: an Undo from a ledger that has since been replaced or emptied is refused, with nothing changed.
    if (opts.expectMarker !== undefined && opts.expectMarker !== this.marker) {
      if (base !== this.snap) this.set(base);
      return { saved: false, reason: 'stale' };
    }
    const next = op({ txs: base.txs, goal: base.goal });
    const marker = opts.reset ? newResetMarker(this.clock().getTime()) : this.marker;
    if (opts.reset) this.marker = marker; // also for an unsaved replacement: earlier Undos in this tab no longer apply

    if (base.status === 'corrupt' && !opts.overwriteCorrupt) {
      this.set({ ...base, txs: next.txs, goal: next.goal, unsaved: true });
      return { saved: false, reason: 'corrupt' };
    }
    if (base.status === 'unavailable' || !this.storage) {
      this.set({ ...base, txs: next.txs, goal: next.goal, status: 'unavailable', unsaved: true });
      return { saved: false, reason: 'unavailable' };
    }
    const text = serializeLedger(next.txs, next.goal, this.clock());
    try {
      // The marker is saved before the ledger: if only the marker is saved, an Undo is refused (safe); a
      // replacement ledger is never saved under the old marker.
      if (opts.reset) this.storage.setItem(RESET_KEY, marker);
      this.storage.setItem(LEDGER_KEY, text);
    } catch {
      this.set({ ...base, txs: next.txs, goal: next.goal, status: 'failed', unsaved: true });
      return { saved: false, reason: 'failed' };
    }
    this.lastRaw = text;
    this.set({ ...base, txs: next.txs, goal: next.goal, status: 'ok', corruptRaw: null, unsaved: false });
    return { saved: true };
  }
}

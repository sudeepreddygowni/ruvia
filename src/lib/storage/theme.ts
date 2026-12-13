// Theme preference storage. Key and values are unchanged from V2.1 (shared by landing and workspace).
// index.html contains a copy of readThemePref + resolve logic that runs before first paint.
import type { StorageLike } from './ledgerStorage';
import { browserStorage } from './ledgerStorage';

export const THEME_KEY = 'ruvia.theme';
export type ThemePref = 'light' | 'dark' | 'system';

export function isThemePref(v: unknown): v is ThemePref {
  return v === 'light' || v === 'dark' || v === 'system';
}

/** Missing, blocked or unknown values fall back to "system" (as the V2.1 workspace did). */
export function readThemePref(storage: StorageLike | null = browserStorage()): ThemePref {
  try {
    const v = storage ? storage.getItem(THEME_KEY) : null;
    return isThemePref(v) ? v : 'system';
  } catch { return 'system'; }
}

export function writeThemePref(pref: ThemePref, storage: StorageLike | null = browserStorage()): boolean {
  try { if (!storage) return false; storage.setItem(THEME_KEY, pref); return true; } catch { return false; }
}

export function resolveDark(pref: ThemePref, systemDark: boolean): boolean {
  return pref === 'dark' || (pref === 'system' && systemDark);
}

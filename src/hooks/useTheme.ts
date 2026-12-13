import { createContext, useContext } from 'react';
import type { ThemePref } from '../lib/storage/theme';

export interface ThemeState {
  /** What the user chose: light, dark or system. Saved as `ruvia.theme`. */
  pref: ThemePref;
  /** The theme actually shown, after resolving "system". */
  dark: boolean;
  setPref: (pref: ThemePref) => void;
  /** Header button behaviour from V2.1: switch to the opposite of what is shown and save it. */
  toggle: () => void;
}

export const ThemeContext = createContext<ThemeState | null>(null);

/** Shared theme for the landing page and the workspace (one provider at the app root). */
export function useTheme(): ThemeState {
  const t = useContext(ThemeContext);
  if (!t) throw new Error('useTheme must be used inside <ThemeProvider>');
  return t;
}

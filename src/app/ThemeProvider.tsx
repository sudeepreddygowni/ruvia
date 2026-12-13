import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ThemeContext } from '../hooks/useTheme';
import { THEME_KEY, isThemePref, readThemePref, resolveDark, writeThemePref, type ThemePref } from '../lib/storage/theme';

const DARK_QUERY = '(prefers-color-scheme: dark)';

function systemDark(): boolean {
  try { return window.matchMedia(DARK_QUERY).matches; } catch { return false; }
}

/**
 * Holds the theme for the whole app. Theme changes only flip a class: no reload, no data reset,
 * and the hero renderer is updated in place (so its intro does not replay).
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  // Read synchronously so the first render already matches the pre-paint script in index.html.
  const [pref, setPrefState] = useState<ThemePref>(() => readThemePref());
  const [sysDark, setSysDark] = useState<boolean>(systemDark);
  const dark = resolveDark(pref, sysDark);

  // Follow OS theme changes while "system" is selected.
  useEffect(() => {
    let mq: MediaQueryList;
    try { mq = window.matchMedia(DARK_QUERY); } catch { return; }
    const onChange = (e: MediaQueryListEvent) => setSysDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Keep other open RUVIA tabs in step (V2.1 listened for the same storage event).
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === THEME_KEY) setPrefState(isThemePref(e.newValue) ? e.newValue : 'system');
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Page background and native controls (scrollbars, date pickers) follow the theme.
  useEffect(() => {
    const el = document.documentElement;
    el.classList.toggle('dark', dark);
    el.style.colorScheme = dark ? 'dark' : 'light';
  }, [dark]);

  const setPref = useCallback((next: ThemePref) => {
    writeThemePref(next);
    setPrefState(next);
  }, []);
  const toggle = useCallback(() => setPref(dark ? 'light' : 'dark'), [dark, setPref]);

  const value = useMemo(() => ({ pref, dark, setPref, toggle }), [pref, dark, setPref, toggle]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

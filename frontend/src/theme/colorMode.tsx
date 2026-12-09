/**
 * Colour mode controller supporting Dark (default), Light, and System modes.
 * Persists user preference and syncs `<html data-color-mode>` and `<meta name="theme-color">`.
 */

import {createContext, useCallback, useContext, useEffect, useMemo, useState} from 'react';

export type ColorMode = 'light' | 'dark';
export type ColorPreference = 'dark' | 'light' | 'system';

const PREF_STORAGE_KEY = 'shiftteam.ui.color-pref';

interface ColorModeController {
  mode: ColorMode;
  preference: ColorPreference;
  setPreference: (pref: ColorPreference) => void;
  toggleMode: () => void;
}

const ColorModeContext = createContext<ColorModeController>({
  mode: 'dark',
  preference: 'dark',
  setPreference: () => {},
  toggleMode: () => {},
});

function readStoredPreference(): ColorPreference {
  try {
    const stored = localStorage.getItem(PREF_STORAGE_KEY);
    if (stored === 'light' || stored === 'dark' || stored === 'system') {
      return stored;
    }
  } catch {
    // Private browsing mode fallback
  }
  return 'dark';
}

function readSystemMode(): ColorMode {
  if (typeof window === 'undefined' || !window.matchMedia) {
    return 'dark';
  }
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

export function ColorModeProvider({children}: {children: React.ReactNode}) {
  const [preference, setPreferenceState] = useState<ColorPreference>(() => readStoredPreference());
  const [systemMode, setSystemMode] = useState<ColorMode>(() => readSystemMode());

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) {
      return;
    }
    const query = window.matchMedia('(prefers-color-scheme: light)');
    const onChange = (event: MediaQueryListEvent) => setSystemMode(event.matches ? 'light' : 'dark');
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  const mode: ColorMode = preference === 'system' ? systemMode : preference;

  useEffect(() => {
    document.documentElement.setAttribute('data-color-mode', mode);
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (meta) {
      meta.content = mode === 'dark' ? '#0B0D12' : '#F4F7FC';
    }
    try {
      localStorage.setItem(PREF_STORAGE_KEY, preference);
    } catch {
      // Ignore storage errors
    }
  }, [mode, preference]);

  const setPreference = useCallback((next: ColorPreference) => {
    setPreferenceState(next);
  }, []);

  const toggleMode = useCallback(() => {
    setPreferenceState((prev) => {
      const current = prev === 'system' ? readSystemMode() : prev;
      return current === 'light' ? 'dark' : 'light';
    });
  }, []);

  const value = useMemo(
    () => ({mode, preference, setPreference, toggleMode}),
    [mode, preference, setPreference, toggleMode],
  );

  return <ColorModeContext.Provider value={value}>{children}</ColorModeContext.Provider>;
}

export function useColorMode(): ColorModeController {
  return useContext(ColorModeContext);
}

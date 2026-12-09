/**
 * User preferences for the 3D viewer and instruction detail level.
 */

import {createContext, useCallback, useContext, useEffect, useMemo, useState} from 'react';

export type DetailLevel = 'low' | 'medium' | 'high';
export type InstructionDetail = 'beginner' | 'experienced' | 'pro';

export interface UserPreferences {
  detailLevel: DetailLevel;
  showHints: boolean;
  autoFocusCamera: boolean;
  xrayDefault: boolean;
  instructionDetail: InstructionDetail;
}

const DEFAULT_PREFS: UserPreferences = {
  detailLevel: 'medium',
  showHints: true,
  autoFocusCamera: true,
  xrayDefault: false,
  instructionDetail: 'beginner',
};

const PREFS_KEY = 'shiftteam.ui.prefs';

interface PreferencesContextValue {
  prefs: UserPreferences;
  updatePrefs: (patch: Partial<UserPreferences>) => void;
  resetPrefs: () => void;
}

const PreferencesContext = createContext<PreferencesContextValue>({
  prefs: DEFAULT_PREFS,
  updatePrefs: () => {},
  resetPrefs: () => {},
});

function loadStoredPrefs(): UserPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) {
      return DEFAULT_PREFS;
    }
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    return {...DEFAULT_PREFS, ...parsed};
  } catch {
    return DEFAULT_PREFS;
  }
}

export function PreferencesProvider({children}: {children: React.ReactNode}) {
  const [prefs, setPrefs] = useState<UserPreferences>(() => loadStoredPrefs());

  useEffect(() => {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage errors
    }
  }, [prefs]);

  const updatePrefs = useCallback((patch: Partial<UserPreferences>) => {
    setPrefs((prev) => ({...prev, ...patch}));
  }, []);

  const resetPrefs = useCallback(() => {
    setPrefs(DEFAULT_PREFS);
  }, []);

  const value = useMemo(() => ({prefs, updatePrefs, resetPrefs}), [prefs, updatePrefs, resetPrefs]);

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences(): PreferencesContextValue {
  return useContext(PreferencesContext);
}

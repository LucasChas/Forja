import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { palettes, type Colors, type ThemeName } from '@/lib/theme';

export type ThemePreference = 'system' | 'light' | 'dark';
const STORAGE_KEY = 'forja.theme';

type ThemeState = {
  name: ThemeName;
  colors: Colors;
  preference: ThemePreference;
  setPreference: (p: ThemePreference) => void;
};

const ThemeContext = createContext<ThemeState | null>(null);

function readPreference(): ThemePreference {
  const v = globalThis.localStorage?.getItem(STORAGE_KEY);
  return v === 'light' || v === 'dark' ? v : 'system';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [preference, setPref] = useState<ThemePreference>(readPreference);
  const name: ThemeName = preference === 'system' ? (system === 'dark' ? 'dark' : 'light') : preference;

  const value = useMemo<ThemeState>(() => ({
    name,
    colors: palettes[name],
    preference,
    setPreference: (p) => {
      globalThis.localStorage?.setItem(STORAGE_KEY, p);
      setPref(p);
    },
  }), [name, preference]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const t = useContext(ThemeContext);
  if (!t) throw new Error('useTheme fuera de ThemeProvider');
  return t;
}

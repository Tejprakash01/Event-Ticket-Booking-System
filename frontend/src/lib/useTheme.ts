import { useCallback, useEffect, useState } from 'react';
import {
  applyTheme,
  onSystemThemeChange,
  savedTheme,
  saveTheme,
  systemTheme,
  type Theme,
} from './theme';

/**
 * The active theme. Follows the OS until the user makes a choice; after that
 * the saved choice sticks, including on later visits.
 */
export function useTheme() {
  const [chosen, setChosen] = useState<Theme | null>(savedTheme);
  const [system, setSystem] = useState<Theme>(systemTheme);
  const theme = chosen ?? system;

  useEffect(() => applyTheme(theme), [theme]);
  useEffect(() => (chosen ? undefined : onSystemThemeChange(setSystem)), [chosen]);

  const toggle = useCallback(() => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    saveTheme(next);
    setChosen(next);
  }, [theme]);

  return { theme, toggle };
}

import { useEffect, useState } from 'react';

const THEME_KEY = 'cleancity_theme';

export function useThemeMode() {
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
    window.dispatchEvent(new CustomEvent('theme_changed', { detail: isDark ? 'dark' : 'light' }));
  }, [isDark]);

  useEffect(() => {
    const onThemeEvent = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail === 'dark' || detail === 'light') {
        setIsDark(detail === 'dark');
      }
    };
    window.addEventListener('theme_changed', onThemeEvent);
    return () => window.removeEventListener('theme_changed', onThemeEvent);
  }, []);

  return {
    isDark,
    toggleTheme: () => setIsDark((prev) => !prev),
    setDark: setIsDark,
  };
}

import { useEffect } from 'react';
import type { ThemeMode } from '../lib/types';

/** Applies light/dark. "auto" follows the phone and switches live when the phone does. */
export function useTheme(mode: ThemeMode) {
  useEffect(() => {
    const phone = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = mode === 'dark' || (mode === 'auto' && phone.matches);
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
      document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#10151c' : '#e8e5e8');
    };
    apply();
    phone.addEventListener('change', apply);
    return () => phone.removeEventListener('change', apply);
  }, [mode]);
}

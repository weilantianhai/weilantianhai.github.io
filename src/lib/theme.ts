import type { ThemeMode } from '@/types/index';

export const THEME_STORAGE_KEY = 'lightning-theme';
export const THEME_EVENT = 'lightning:theme-change';
export const DEFAULT_THEME: ThemeMode = 'swiss-light';

export function normalizeTheme(value: string | null | undefined): ThemeMode {
  return value === 'blueprint-dark' ? 'blueprint-dark' : DEFAULT_THEME;
}

export function getTheme(): ThemeMode {
  if (typeof document === 'undefined') return DEFAULT_THEME;
  return normalizeTheme(document.documentElement.dataset.theme);
}

export function setTheme(theme: ThemeMode): void {
  if (typeof document === 'undefined') return;
  const resolved = normalizeTheme(theme);
  document.documentElement.dataset.theme = resolved;
  try {
    localStorage.setItem(THEME_STORAGE_KEY, resolved);
  } catch {
    // Ignore private-mode storage restrictions
  }
  window.dispatchEvent(new CustomEvent<ThemeMode>(THEME_EVENT, { detail: resolved }));
}

export function toggleTheme(): ThemeMode {
  const next: ThemeMode = getTheme() === 'swiss-light' ? 'blueprint-dark' : 'swiss-light';
  setTheme(next);
  return next;
}

export function onThemeChange(callback: (theme: ThemeMode) => void): () => void {
  const handler = (event: Event) => {
    const custom = event as CustomEvent<ThemeMode>;
    callback(normalizeTheme(custom.detail || getTheme()));
  };
  window.addEventListener(THEME_EVENT, handler);
  return () => window.removeEventListener(THEME_EVENT, handler);
}

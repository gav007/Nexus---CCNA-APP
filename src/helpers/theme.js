// theme.js
// Small helper for the app's color themes.
//
// Themes are pure CSS: each one is a block of custom properties keyed off
// `data-theme` on <html> (see styles/main.css). This module only tracks which
// theme is active, persists the choice, and applies it to the document.

const STORAGE_KEY = 'ccna-theme';

// Order matters: the first entry is the default applied on first visit.
export const THEMES = [
  { id: 'tudublin', label: 'TU Dublin' },
  { id: 'graphite', label: 'Graphite' },
  { id: 'tudublin-light', label: 'TU Dublin Light' },
  { id: 'black', label: 'Black' },
];

const DEFAULT_THEME = THEMES[0].id;

export function getStoredTheme() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored && THEMES.some(theme => theme.id === stored)) {
      return stored;
    }
  } catch {
    // localStorage can throw in private mode; fall through to the default.
  }

  return DEFAULT_THEME;
}

export function applyTheme(themeId) {
  document.documentElement.setAttribute('data-theme', themeId);

  try {
    localStorage.setItem(STORAGE_KEY, themeId);
  } catch {
    // Persistence is best-effort only.
  }
}

export function getNextTheme(themeId) {
  const index = THEMES.findIndex(theme => theme.id === themeId);
  const nextIndex = (index + 1) % THEMES.length;
  return THEMES[nextIndex].id;
}

export function getThemeLabel(themeId) {
  return THEMES.find(theme => theme.id === themeId)?.label ?? themeId;
}

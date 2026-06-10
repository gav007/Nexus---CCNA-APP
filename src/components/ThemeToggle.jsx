// ThemeToggle.jsx
// Floating pill that cycles the active color theme.
// Shows the current theme name; tapping switches to the next one.

import { getThemeLabel } from '../helpers/theme';

function ThemeToggle({ theme, onToggle }) {
  return (
    <button
      type="button"
      className="theme-toggle"
      onClick={onToggle}
      aria-label={`Theme: ${getThemeLabel(theme)}. Tap to switch.`}
      title="Switch theme"
    >
      <span className="theme-toggle__dot" aria-hidden="true" />
      <span className="theme-toggle__label">{getThemeLabel(theme)}</span>
    </button>
  );
}

export default ThemeToggle;

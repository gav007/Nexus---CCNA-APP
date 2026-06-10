// MusicToggle.jsx
// Floating control for the background and quiz music system.

function MusicToggle({ enabled, onToggle }) {
  return (
    <button
      type="button"
      className={`music-toggle ${enabled ? 'is-on' : ''}`}
      onClick={onToggle}
      role="switch"
      aria-checked={enabled}
      aria-label={`Music ${enabled ? 'on' : 'off'}. Tap to toggle.`}
      title="Toggle music"
    >
      <span className="music-toggle__bars" aria-hidden="true">
        <span />
        <span />
        <span />
      </span>
      <span className="music-toggle__label">Music {enabled ? 'On' : 'Off'}</span>
    </button>
  );
}

export default MusicToggle;

// haptics.js
// Tiny wrapper around the Vibration API for tactile feedback on mobile.
// Works on Android (Chrome, Samsung Internet, etc.); iOS Safari and desktops
// have no Vibration API, so it no-ops silently there.
//
// Tuning note: on weaker phone motors (e.g. Samsung Galaxy A-series) a single
// short pulse (<~100ms) often can't be felt, but multi-pulse PATTERNS register
// clearly. So every cue here uses a pattern or a long pulse.

function canVibrate() {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}

function vibrate(pattern) {
  if (!canVibrate()) return;
  try {
    navigator.vibrate(pattern);
  } catch {
    // Some browsers throw if called without a user gesture — ignore.
  }
}

export const haptics = {
  tap: () => vibrate([20, 25, 20]), // light double-tick: tab switches
  success: () => vibrate([45, 35, 70]), // correct answer: soft then firm
  error: () => vibrate([60, 50, 60, 50, 60]), // incorrect: sharp triple buzz
  celebrate: () => vibrate([90, 110, 90, 110, 160]), // results / passing score
};

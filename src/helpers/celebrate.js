// celebrate.js
// Confetti burst for a strong quiz result. Uses the brand teal/orange so it
// feels on-theme, and self-disables when the user prefers reduced motion.

import confetti from 'canvas-confetti';

const BRAND_COLORS = ['#12bfb2', '#ff9f1c', '#ffffff'];

export function celebrateScore() {
  if (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  ) {
    return;
  }

  const base = {
    colors: BRAND_COLORS,
    disableForReducedMotion: true,
    zIndex: 60,
  };

  // Centre burst, then two side cannons for a fuller spray.
  confetti({ ...base, particleCount: 90, spread: 72, origin: { y: 0.62 } });
  window.setTimeout(
    () => confetti({ ...base, particleCount: 55, angle: 60, spread: 55, origin: { x: 0, y: 0.7 } }),
    140
  );
  window.setTimeout(
    () => confetti({ ...base, particleCount: 55, angle: 120, spread: 55, origin: { x: 1, y: 0.7 } }),
    280
  );
}

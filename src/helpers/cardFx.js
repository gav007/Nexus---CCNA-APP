// cardFx.js
// Pointer handlers for the space-FX card treatment (see .fx-card in
// styles/space-fx.css): a pointer-tracked radial glow and a subtle 3D tilt
// toward the pointer. Attach to an existing card by adding the `fx-card`
// class and spreading `cardFxProps` — no component restructuring.
//
// Glow works on touch too (pointerdown pulses it under the finger, pointerup
// fades it). Tilt is mouse-only and no-ops under prefers-reduced-motion.

const reducedMotionQuery =
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;

function handleMove(e) {
  const el = e.currentTarget;
  const rect = el.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  el.style.setProperty('--mx', `${x}px`);
  el.style.setProperty('--my', `${y}px`);
  el.style.setProperty('--glow-o', '1');
  if (e.pointerType === 'mouse' && !reducedMotionQuery?.matches) {
    const rx = (y / rect.height - 0.5) * -4.5;
    const ry = (x / rect.width - 0.5) * 5.5;
    el.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
  }
}

function handleLeave(e) {
  const el = e.currentTarget;
  el.style.setProperty('--glow-o', '0');
  el.style.transform = '';
}

export const cardFxProps = {
  onPointerMove: handleMove,
  onPointerDown: handleMove,
  onPointerLeave: handleLeave,
  onPointerUp: handleLeave,
};

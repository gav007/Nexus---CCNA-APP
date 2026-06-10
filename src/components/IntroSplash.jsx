// IntroSplash.jsx
// The launch moment: the NEXUS logo snaps in, spins up slow → fast, then
// "booms" out as a shockwave ring expands and the app settles in behind it.
//
// The spin/scale/boom run as CSS @keyframes (see effects.css) — NOT Framer —
// because the main thread is busiest at launch (React mount + question fetch)
// and JS-driven rAF animations drop frames exactly then. CSS animations run
// off the main thread and stay smooth. Framer is kept only for the overlay's
// exit fade, which happens after launch when the thread is free.
//
// Two nested elements so rotation and scale can use different easings without
// fighting over `transform`: `__spin` rotates (one continuous accelerate, no
// hitch); the `<img>` inside scales/fades/blurs (blur-to-mask on the whirl).
// Plays on every launch, skippable on tap, skipped under reduce-motion.

import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';

// Plays on every fresh page load / app launch (production mounts App once, so
// it shows exactly once per launch). We deliberately do NOT gate it per-session
// — that made it "never replay" while testing reloads. SPA navigations don't
// remount App, so it won't re-fire mid-session.
export function shouldPlayIntro() {
  return typeof window !== 'undefined';
}

// Kept as a no-op so callers don't need to change; nothing to persist anymore.
export function markIntroSeen() {}

function IntroSplash({ onDone }) {
  const doneRef = useRef(false);

  function finish() {
    if (doneRef.current) return;
    doneRef.current = true;
    onDone();
  }

  // Safety net: resolve even if onAnimationComplete never fires.
  useEffect(() => {
    const t = window.setTimeout(finish, 3200);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <motion.div
      className="intro-splash"
      onClick={finish}
      role="presentation"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, filter: 'blur(8px)' }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
    >
      {/* Static starfield behind the mark — pure CSS, no animation (stays smooth
          at launch, reduce-motion safe). */}
      <div className="intro-splash__stars" aria-hidden="true" />
      <div className="intro-splash__stage">
        {/* expanding shockwave on the "boom" — stays small through the spin,
            then bursts outward right at the end (CSS @keyframes introRing) */}
        <span className="intro-splash__ring" />
        {/* rotating wrapper (CSS @keyframes introSpin, continuous accelerate) */}
        <div className="intro-splash__spin">
          <img
            src="/dashboard-icon.png"
            alt="Nexus"
            className="intro-splash__logo"
            onAnimationEnd={finish}
          />
        </div>
      </div>
      <span className="intro-splash__hint">tap to skip</span>
    </motion.div>
  );
}

export default IntroSplash;

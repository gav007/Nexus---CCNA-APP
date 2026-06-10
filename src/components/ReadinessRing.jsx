// ReadinessRing.jsx
// Circular progress donut for the dashboard's exam-readiness score.
// Colour is driven by the `tone` data attribute so each theme can style it.
//
// The percentage counts up from 0 over 1.5s (mirroring ResultsHero) with the
// arc derived from the same animated value, while a small comet orbits the
// ring's stroke (CSS, space-fx.css §4). Both collapse under reduced motion:
// the final value shows immediately and the comet never renders.

import { useEffect, useState } from 'react';
import { animate, useReducedMotion } from 'framer-motion';

const RADIUS = 54;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const COUNT_UP_DURATION = 1.5;
const cubicEaseOut = p => 1 - Math.pow(1 - p, 3);

function ReadinessRing({ percent = 0, label, tone = 'low', hasData = false, subtext }) {
  const reduceMotion = useReducedMotion();
  const clamped = Math.max(0, Math.min(100, percent));
  const [shown, setShown] = useState(() => (reduceMotion ? clamped : 0));

  useEffect(() => {
    if (reduceMotion) {
      setShown(clamped);
      return undefined;
    }
    const controls = animate(0, clamped, {
      duration: COUNT_UP_DURATION,
      ease: cubicEaseOut,
      onUpdate: value => setShown(value),
    });
    return () => controls.stop();
  }, [clamped, reduceMotion]);

  const dashOffset = CIRCUMFERENCE * (1 - shown / 100);

  return (
    <div className="readiness-ring" data-tone={tone} data-empty={!hasData}>
      <svg viewBox="0 0 140 140" className="readiness-ring__svg" aria-hidden="true">
        <circle className="readiness-ring__track" cx="70" cy="70" r={RADIUS} />
        {hasData && (
          <circle
            className="readiness-ring__arc"
            cx="70"
            cy="70"
            r={RADIUS}
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={dashOffset}
          />
        )}
      </svg>

      {hasData && !reduceMotion && (
        <div className="readiness-ring__orbit" aria-hidden="true">
          <span className="readiness-ring__comet" />
        </div>
      )}

      <div className="readiness-ring__center">
        {hasData ? (
          <>
            <span className="readiness-ring__value">{Math.round(shown)}%</span>
            <span className="readiness-ring__label">{label}</span>
          </>
        ) : (
          <>
            <span className="readiness-ring__value readiness-ring__value--empty">—</span>
            <span className="readiness-ring__label">{label}</span>
          </>
        )}
      </div>

      {subtext && <span className="readiness-ring__subtext">{subtext}</span>}
    </div>
  );
}

export default ReadinessRing;

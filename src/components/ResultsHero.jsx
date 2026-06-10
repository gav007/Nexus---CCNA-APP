// ResultsHero.jsx
// The cinematic score moment: an SVG ring that draws to the score while the
// percentage counts up from 0, then — the instant the count LANDS — the ring
// settles, the verdict + breakdown reveal, and (on a strong score) the confetti
// and celebratory haptic fire together. Respects prefers-reduced-motion (snaps
// to the final state, no count-up, confetti self-disables).

import { useEffect, useRef, useState } from 'react';
import { motion, animate, useReducedMotion } from 'framer-motion';
import { celebrateScore } from '../helpers/celebrate';
import { haptics } from '../helpers/haptics';

const RADIUS = 78;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const CELEBRATE_THRESHOLD = 80;

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.09, delayChildren: 0.05 } },
};

const item = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } },
};

function ResultsHero({ score, label }) {
  const reduceMotion = useReducedMotion();
  const [shown, setShown] = useState(reduceMotion ? score.percentage : 0);
  const [landed, setLanded] = useState(reduceMotion);
  const hasCelebrated = useRef(false);

  // Count the percentage up from 0; the ring is derived from the same value so
  // the arc and the number arrive together. The celebration is tied to the
  // animation's completion, not a guessed timer, so confetti + haptic land on
  // the exact beat the number does.
  useEffect(() => {
    function onLand() {
      setLanded(true);
      if (!hasCelebrated.current && score.percentage >= CELEBRATE_THRESHOLD) {
        hasCelebrated.current = true;
        haptics.celebrate();
        celebrateScore();
      }
    }

    if (reduceMotion) {
      setShown(score.percentage);
      onLand();
      return undefined;
    }

    const controls = animate(0, score.percentage, {
      duration: 1.1,
      delay: 0.25,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: value => setShown(value),
      onComplete: onLand,
    });
    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [score.percentage, reduceMotion]);

  const tone = toneFor(score.percentage);
  const verdict = verdictFor(score.percentage);
  const dashoffset = CIRCUMFERENCE * (1 - shown / 100);

  return (
    <motion.section
      className="results-hero"
      data-tone={tone}
      variants={container}
      initial={reduceMotion ? false : 'hidden'}
      animate="show"
    >
      <motion.p className="eyebrow" variants={item}>Session complete</motion.p>

      <motion.div className="results-ring" data-tone={tone} variants={item}>
        {/* Inner wrapper carries the settle pop so it doesn't fight the entrance. */}
        <motion.div
          className="results-ring__inner"
          animate={landed && !reduceMotion ? { scale: [1, 1.03, 1] } : { scale: 1 }}
          transition={{ duration: 0.42, ease: 'easeOut' }}
        >
          <svg viewBox="0 0 180 180" aria-hidden="true">
            <circle className="results-ring__track" cx="90" cy="90" r={RADIUS} />
            <circle
              className="results-ring__arc"
              cx="90"
              cy="90"
              r={RADIUS}
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={dashoffset}
              transform="rotate(-90 90 90)"
            />
          </svg>
          <div className="results-ring__center">
            <strong className="results-ring__pct">
              {Math.round(shown)}<span>%</span>
            </strong>
            <span className="results-ring__sub">{score.correct}/{score.total} correct</span>
          </div>
        </motion.div>
      </motion.div>

      {/* Held back until the count lands, so the score reveals THEN the verdict hits. */}
      {landed && (
        <motion.div
          className="results-hero__reveal"
          initial={reduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        >
          <h1 className="results-verdict">{verdict.title}</h1>
          <p className="results-verdict__sub">
            {verdict.sub}{label ? ` · ${label}` : ''}
          </p>

          <div className="score-breakdown">
            <div className="score-stat">
              <span className="value">{score.total}</span>
              <span className="label">Total</span>
            </div>
            <div className="score-stat correct">
              <span className="value">{score.correct}</span>
              <span className="label">Correct</span>
            </div>
            <div className="score-stat incorrect">
              <span className="value">{score.incorrect}</span>
              <span className="label">Incorrect</span>
            </div>
          </div>
        </motion.div>
      )}
    </motion.section>
  );
}

function toneFor(percentage) {
  if (percentage >= 75) return 'high';
  if (percentage >= 50) return 'mid';
  return 'low';
}

function verdictFor(percentage) {
  if (percentage >= 90) return { title: 'Exam ready', sub: "You're in the zone" };
  if (percentage >= 75) return { title: 'Strong pass', sub: 'On track for the exam' };
  if (percentage >= 50) return { title: 'Solid effort', sub: 'Building, keep drilling' };
  if (percentage >= 30) return { title: 'Keep pushing', sub: 'Review the misses and go again' };
  return { title: 'Early days', sub: 'This is how mastery starts' };
}

export default ResultsHero;

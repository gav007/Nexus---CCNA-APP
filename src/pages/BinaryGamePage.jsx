// BinaryGamePage.jsx
// Pure tap binary challenge for mobile-first practice. No text entry, no form
// fields, just bits, a target number, a countdown, and a score to beat.

import { useEffect, useRef, useState } from 'react';
import { haptics } from '../helpers/haptics';

const BIT_VALUES = [128, 64, 32, 16, 8, 4, 2, 1];
const STORAGE_KEY = 'ccna-binary-game.best-score.v1';
const START_TIME_LIMIT_MS = 60000;
const MIN_TIME_LIMIT_MS = 5000;
const TIME_LIMIT_DROP_MS = 5000;
const ROUNDS_PER_TIME_DROP = 10;
const SOLVE_DELAY_MS = 700;
const STARTER_TARGETS = [5, 6, 9, 10, 12, 17, 18, 20, 24, 33, 34, 40, 48];

function BinaryGamePage({ onBackToTools }) {
  const [phase, setPhase] = useState('ready');
  const [level, setLevel] = useState(1);
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(() => loadBestScore());
  const [roundsCleared, setRoundsCleared] = useState(0);
  const [target, setTarget] = useState(() => makeTarget(1));
  const [bits, setBits] = useState(() => makeBits());
  const [deadline, setDeadline] = useState(Date.now());
  const [now, setNow] = useState(Date.now());
  const [message, setMessage] = useState('Tap each bit to build the target number.');
  const [attemptTone, setAttemptTone] = useState('idle');
  const [lastRoundScore, setLastRoundScore] = useState(0);
  const [lastSolveMs, setLastSolveMs] = useState(0);

  const solveLockRef = useRef(false);
  const solveTimerRef = useRef(null);
  const roundStartRef = useRef(Date.now());

  const timeLeftMs = phase === 'playing' ? Math.max(0, deadline - now) : 0;
  const currentValue = bitsToNumber(bits);
  const binaryText = bits.join('');

  useEffect(() => {
    if (score > bestScore) {
      setBestScore(score);
      saveBestScore(score);
    }
  }, [score, bestScore]);

  useEffect(() => {
    if (phase !== 'playing') return undefined;

    const interval = window.setInterval(() => {
      setNow(Date.now());
    }, 100);

    return () => window.clearInterval(interval);
  }, [phase]);

  useEffect(() => {
    return () => {
      if (solveTimerRef.current) window.clearTimeout(solveTimerRef.current);
    };
  }, []);

  function startChallenge() {
    if (solveTimerRef.current) {
      window.clearTimeout(solveTimerRef.current);
      solveTimerRef.current = null;
    }

    solveLockRef.current = false;
    const firstTarget = makeTarget(1);
    const start = Date.now();
    roundStartRef.current = start;

    setPhase('playing');
    setLevel(1);
    setScore(0);
    setRoundsCleared(0);
    setTarget(firstTarget);
    setBits(makeBits());
    setNow(start);
    setDeadline(start + getRoundTimeLimit(1));
    setLastRoundScore(0);
    setLastSolveMs(0);
    setAttemptTone('idle');
    setMessage('Round 1. Tap bits until your value matches the target.');
    haptics.tap();
  }

  function startNextRound(nextLevel) {
    const nextTarget = makeTarget(nextLevel);
    const start = Date.now();

    solveLockRef.current = false;
    roundStartRef.current = start;
    setPhase('playing');
    setLevel(nextLevel);
    setTarget(nextTarget);
    setBits(makeBits());
    setNow(start);
    setDeadline(start + getRoundTimeLimit(nextLevel));
    setAttemptTone('idle');
    setMessage(`Round ${nextLevel}. Build the new target.`);
  }

  function handleSolved() {
    if (phase !== 'playing') return;

    const elapsedMs = Date.now() - roundStartRef.current;
    const remainingMs = Math.max(0, deadline - Date.now());
    const roundScore = calculateRoundScore(level, target, remainingMs, elapsedMs);

    setScore(prev => prev + roundScore);
    setRoundsCleared(prev => prev + 1);
    setLastRoundScore(roundScore);
    setLastSolveMs(elapsedMs);
    setAttemptTone('success');
    setMessage(`Locked in ${target} in ${formatMs(elapsedMs)}.`);
    haptics.success();
    setPhase('solved');

    solveTimerRef.current = window.setTimeout(() => {
      roundStartRef.current = Date.now();
      startNextRound(level + 1);
    }, SOLVE_DELAY_MS);
  }

  function handleTimeOut() {
    if (phase !== 'playing') return;

    solveLockRef.current = true;
    setAttemptTone('wrong');
    setPhase('over');
    setMessage(`Time ran out at level ${level}.`);
    haptics.error();

    if (solveTimerRef.current) {
      window.clearTimeout(solveTimerRef.current);
      solveTimerRef.current = null;
    }
  }

  useEffect(() => {
    if (phase === 'playing' && timeLeftMs <= 0) {
      handleTimeOut();
    }
  }, [phase, timeLeftMs]);

  function toggleBit(index) {
    if (phase !== 'playing') return;

    haptics.tap();
    setAttemptTone('idle');
    setBits(prev => prev.map((bit, bitIndex) => (bitIndex === index ? (bit ? 0 : 1) : bit)));
  }

  function clearBits() {
    if (phase !== 'playing') return;
    haptics.tap();
    setAttemptTone('idle');
    setMessage('Cleared. Tap the tiles that add up to the target.');
    setBits(makeBits());
  }

  function submitAttempt() {
    if (phase !== 'playing') return;

    if (currentValue === target) {
      solveLockRef.current = true;
      handleSolved();
      return;
    }

    haptics.error();
    setAttemptTone('wrong');
    setMessage(`Not yet: your value is ${currentValue}. Target is ${target}.`);
  }

  function restartFromScratch() {
    startChallenge();
  }

  const solvedCount = roundsCleared;
  const completionLine = phase === 'over'
    ? `Final score ${score}. Best score ${bestScore}.`
    : `Beat your best score of ${bestScore}.`;
  const gameActive = phase === 'playing' || phase === 'solved';

  return (
    <main className="screen binary-screen">
      <button className="back-link" type="button" onClick={onBackToTools}>
        <span className="back-chevron">&lt;</span>
        <span>Tools</span>
      </button>

      {phase === 'ready' ? (
        <section className="binary-welcome">
          <div>
            <p className="eyebrow">Binary Sprint</p>
            <h1>Build the number before the timer drops.</h1>
            <p>
              You get a decimal target. Tap the bit values that add up to it,
              then submit before the timer runs out.
            </p>
            <p className="binary-pace-note">
              The first 10 rounds allow 60 seconds. Every 10 rounds after that,
              the limit drops by 5 seconds, with a 5-second minimum.
            </p>
          </div>

          <div className="binary-demo" aria-hidden="true">
            <span>128</span>
            <span>64</span>
            <span>32</span>
            <span>16</span>
            <span>8</span>
            <span>4</span>
            <span>2</span>
            <span>1</span>
          </div>

          <div className="binary-welcome__stats">
            <ResultStat label="Best score" value={bestScore} />
            <ResultStat label="Pace" value="60s to 5s" />
          </div>

          <button className="btn btn-primary btn-wide" type="button" onClick={startChallenge}>
            Start challenge
            <span className="btn-arrow">-&gt;</span>
          </button>
        </section>
      ) : phase === 'over' ? (
        <section className="binary-results-card">
          <div className="binary-results-card__headline">
            <span className="status-chip status-chip--warn">Run finished</span>
            <h2>Your score</h2>
            <strong>{score}</strong>
          </div>
          <div className="binary-results-card__grid">
            <ResultStat label="Rounds cleared" value={roundsCleared} />
            <ResultStat label="Last round" value={lastRoundScore} />
            <ResultStat label="Last solve" value={formatMs(lastSolveMs)} />
            <ResultStat label="Best score" value={bestScore} />
          </div>
          <p className="binary-results-card__copy">{completionLine}</p>
          <div className="binary-results-card__actions">
            <button className="btn btn-primary btn-wide" type="button" onClick={restartFromScratch}>
              Challenge again
              <span className="btn-arrow">-&gt;</span>
            </button>
            <button className="btn btn-secondary btn-wide" type="button" onClick={onBackToTools}>
              Back to tools
            </button>
          </div>
        </section>
      ) : (
        <>
          <header className="binary-play-header">
            <div>
              <p className="eyebrow">Round {level}</p>
              <h1>Target {target}</h1>
              <p className="binary-pace-label">{getPaceLabel(level)}</p>
            </div>
            <div className="binary-clock">
              <span>{formatMs(timeLeftMs)}</span>
            </div>
          </header>

          <section className={`binary-board ${currentValue === target ? 'is-solved' : ''}`}>
            <div className="binary-target-row">
              <div className="binary-target-box">
                <span>Target</span>
                <strong>{target}</strong>
              </div>
              <div className="binary-current-box">
                <span>Your value</span>
                <strong>{currentValue}</strong>
                <small>{binaryText}</small>
              </div>
            </div>

            <div className="binary-bit-grid" aria-label="Bit toggles">
              {BIT_VALUES.map((value, index) => (
                <button
                  key={value}
                  type="button"
                  className={`binary-bit ${bits[index] ? 'is-on' : ''}`}
                  onClick={() => toggleBit(index)}
                  aria-pressed={Boolean(bits[index])}
                  aria-label={`${value} bit ${bits[index] ? 'on' : 'off'}`}
                >
                  <span>{value}</span>
                  <strong>{bits[index]}</strong>
                </button>
              ))}
            </div>

            <div className={`binary-feedback binary-feedback--${attemptTone}`} aria-live="polite">
              {message}
            </div>

            <div className="binary-timer-bar" aria-hidden="true">
              <span
                className="binary-timer-bar__fill"
                style={{ transform: `scaleX(${gameActive ? Math.max(0, timeLeftMs / getRoundTimeLimit(level)) : 0})` }}
              />
            </div>
          </section>

          <section className="binary-controls">
            <button className="btn btn-secondary btn-wide" type="button" onClick={clearBits} disabled={phase !== 'playing'}>
              Clear
            </button>
            <button className="btn btn-primary btn-wide" type="button" onClick={submitAttempt} disabled={phase !== 'playing'}>
              Submit
              <span className="btn-arrow">-&gt;</span>
            </button>
            <button className="btn btn-secondary btn-wide" type="button" onClick={onBackToTools}>
              End run
            </button>
          </section>
        </>
      )}
    </main>
  );
}

function ResultStat({ label, value }) {
  return (
    <div className="binary-results-card__stat">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function makeBits() {
  return Array(8).fill(0);
}

function numberToBits(number) {
  let remaining = clampOctet(number);

  return BIT_VALUES.map(value => {
    if (remaining >= value) {
      remaining -= value;
      return 1;
    }

    return 0;
  });
}

function bitsToNumber(bits) {
  return bits.reduce((sum, bit, index) => sum + (bit ? BIT_VALUES[index] : 0), 0);
}

function makeTarget(level) {
  const safeLevel = Math.max(1, Number(level) || 1);

  if (safeLevel === 1) {
    return STARTER_TARGETS[randInt(0, STARTER_TARGETS.length - 1)];
  }

  const minBits = Math.min(4, 1 + Math.floor((safeLevel - 1) / 4));
  const maxBits = Math.min(6, minBits + Math.floor((safeLevel - 1) / 3) + 1);
  const bitCount = randInt(minBits, Math.max(minBits, maxBits));
  const pool = [...BIT_VALUES];
  const chosen = [];

  while (chosen.length < bitCount && pool.length) {
    const index = randInt(0, pool.length - 1);
    chosen.push(pool.splice(index, 1)[0]);
  }

  return chosen.reduce((sum, bit) => sum + bit, 0) || 1;
}

function getRoundTimeLimit(level) {
  const safeLevel = Math.max(1, Number(level) || 1);
  const completedPaceBands = Math.floor((safeLevel - 1) / ROUNDS_PER_TIME_DROP);

  return Math.max(
    MIN_TIME_LIMIT_MS,
    START_TIME_LIMIT_MS - (completedPaceBands * TIME_LIMIT_DROP_MS)
  );
}

function calculateRoundScore(level, target, remainingMs, elapsedMs) {
  const bitCount = countBits(target);
  const timeLimitMs = getRoundTimeLimit(level);
  const remainingRatio = timeLimitMs > 0 ? remainingMs / timeLimitMs : 0;
  const speedBonus = Math.round(Math.max(0, Math.min(1, remainingRatio)) * 500);
  const levelBonus = level * 30;
  const precisionBonus = bitCount * 20;
  const quickSolveBonus = elapsedMs < 2500 ? 100 : 0;

  return 150 + levelBonus + precisionBonus + speedBonus + quickSolveBonus;
}

function getPaceLabel(level) {
  const limitSeconds = getRoundTimeLimit(level) / 1000;

  if (limitSeconds <= MIN_TIME_LIMIT_MS / 1000) {
    return `${limitSeconds}s limit / minimum pace`;
  }

  const roundInBand = ((Math.max(1, level) - 1) % ROUNDS_PER_TIME_DROP) + 1;
  const clearsUntilDrop = ROUNDS_PER_TIME_DROP - roundInBand + 1;
  const clearLabel = clearsUntilDrop === 1 ? 'clear' : 'clears';

  return `${limitSeconds}s limit / ${clearsUntilDrop} ${clearLabel} to next pace`;
}

function countBits(number) {
  return numberToBits(number).reduce((sum, bit) => sum + bit, 0);
}

function clampOctet(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  return Math.max(0, Math.min(255, Math.trunc(number)));
}

function formatMs(ms) {
  const safe = Math.max(0, Math.trunc(ms));
  const totalSeconds = Math.ceil(safe / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

function randInt(min, max) {
  const lower = Math.min(min, max);
  const upper = Math.max(min, max);
  return Math.floor(Math.random() * (upper - lower + 1)) + lower;
}

function loadBestScore() {
  if (typeof window === 'undefined') return 0;
  const raw = window.localStorage.getItem(STORAGE_KEY);
  const value = Number(raw);
  return Number.isFinite(value) ? value : 0;
}

function saveBestScore(score) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_KEY, String(score));
}

export default BinaryGamePage;

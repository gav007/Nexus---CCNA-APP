// SubnetTrainerPage.jsx
// Tap-only subnetting drill. Every answer is a chip you tap — no typing. Each
// problem is generated (no dataset), graded instantly, then the worked solution
// (magic-number method) is revealed. Styling follows DESIGN.md: teal actions,
// mono data, IP code chips, big tap targets.

import { useRef, useState } from 'react';
import { generateProblem } from '../helpers/subnetEngine';
import { TechText } from '../helpers/techFormat';
import { haptics } from '../helpers/haptics';

const DIFFICULTIES = [
  { key: 'easy', label: 'Easy' },
  { key: 'medium', label: 'Medium' },
  { key: 'hard', label: 'Hard' },
];

const POINTS_BY_DIFFICULTY = {
  easy: 100,
  medium: 150,
  hard: 200,
};
const STREAK_BOOST_INTERVAL = 5;
const STREAK_BOOST_POINTS = 250;
const EMPTY_STATS = { answered: 0, correct: 0, streak: 0, bestStreak: 0, score: 0 };

function SubnetTrainerPage({ onBackToTools }) {
  const [difficulty, setDifficulty] = useState('easy');
  const [problem, setProblem] = useState(() => generateProblem('easy'));
  const [selected, setSelected] = useState(null);
  const [stats, setStats] = useState(EMPTY_STATS);
  const [lastReward, setLastReward] = useState(null);
  const answerLockRef = useRef(false);

  const answered = selected !== null;

  function chooseDifficulty(key) {
    if (key === difficulty) return;
    setDifficulty(key);
    setProblem(generateProblem(key));
    setSelected(null);
    setLastReward(null);
    answerLockRef.current = false;
  }

  function handleChoose(choice) {
    if (answered || answerLockRef.current) return;
    answerLockRef.current = true;
    setSelected(choice);

    if (choice.correct) {
      const nextStreak = stats.streak + 1;
      const basePoints = POINTS_BY_DIFFICULTY[difficulty];
      const boostPoints = nextStreak % STREAK_BOOST_INTERVAL === 0
        ? STREAK_BOOST_POINTS
        : 0;

      setLastReward({
        basePoints,
        boostPoints,
        totalPoints: basePoints + boostPoints,
        streak: nextStreak,
      });
      haptics.success();
    } else {
      setLastReward(null);
      haptics.error();
    }

    setStats(prev => {
      const correct = prev.correct + (choice.correct ? 1 : 0);
      const streak = choice.correct ? prev.streak + 1 : 0;
      const basePoints = choice.correct ? POINTS_BY_DIFFICULTY[difficulty] : 0;
      const boostPoints = choice.correct && streak % STREAK_BOOST_INTERVAL === 0
        ? STREAK_BOOST_POINTS
        : 0;

      return {
        answered: prev.answered + 1,
        correct,
        streak,
        bestStreak: Math.max(prev.bestStreak, streak),
        score: prev.score + basePoints + boostPoints,
      };
    });
  }

  function handleNext() {
    setProblem(generateProblem(difficulty));
    setSelected(null);
    setLastReward(null);
    answerLockRef.current = false;
  }

  const accuracy = stats.answered > 0 ? Math.round((stats.correct / stats.answered) * 100) : 0;

  return (
    <main className="screen subnet-screen">
      <button className="back-link" type="button" onClick={onBackToTools}>
        <span className="back-chevron">&lt;</span>
        <span>Tools</span>
      </button>

      <header className="screen-header">
        <h1>Subnet Trainer</h1>
        <p>Network, broadcast, masks, host ranges. No typing, just tap.</p>
      </header>

      <div className="subnet-difficulty" role="group" aria-label="Difficulty">
        {DIFFICULTIES.map(option => (
          <button
            key={option.key}
            type="button"
            className={`subnet-diff-chip ${difficulty === option.key ? 'is-active' : ''}`}
            onClick={() => chooseDifficulty(option.key)}
          >
            {option.label}
          </button>
        ))}
      </div>

      <p className="subnet-score-note">
        Correct answer: 100 / 150 / 200 points by difficulty. Every fifth
        correct answer in a row adds 250.
      </p>

      <section className="subnet-scorebar" aria-label="Session stats" aria-live="polite">
        <div className="subnet-stat">
          <strong>{stats.correct}/{stats.answered}</strong>
          <span>Correct</span>
        </div>
        <div className="subnet-stat">
          <strong>{accuracy}%</strong>
          <span>Accuracy</span>
        </div>
        <div className="subnet-stat">
          <strong>{stats.streak}</strong>
          <span>Streak</span>
        </div>
        <div className="subnet-stat">
          <strong>{stats.score}</strong>
          <span>Score</span>
        </div>
      </section>

      <article className="subnet-card">
        <span className="status-chip status-chip--accent">{labelForType(problem.type)}</span>
        <p className="subnet-given"><TechText text={problem.given} /></p>
        <p className="subnet-prompt">{problem.prompt}</p>
      </article>

      <div className={`subnet-choices ${problem.yesNo ? 'is-binary' : ''}`}>
        {problem.choices.map((choice, index) => (
          <button
            key={index}
            type="button"
            className={`subnet-choice ${stateFor(choice, selected, answered)}`}
            onClick={() => handleChoose(choice)}
            disabled={answered}
          >
            {choice.label}
          </button>
        ))}
      </div>

      {answered && (
        <section className={`subnet-feedback ${selected.correct ? 'correct' : 'incorrect'}`}>
          <div className="subnet-feedback__result">
            <span className="feedback-dot" aria-hidden="true" />
            <span>{selected.correct ? 'Correct' : 'Not quite'}</span>
            {selected.correct && lastReward && (
              <strong className="subnet-points-earned">+{lastReward.totalPoints} pts</strong>
            )}
          </div>

          {lastReward?.boostPoints > 0 && (
            <div className="subnet-streak-boost">
              <span>{lastReward.streak}-answer streak boost</span>
              <strong>+{lastReward.boostPoints} points</strong>
            </div>
          )}

          <Solution solution={problem.solution} />

          <button className="btn btn-primary btn-wide" type="button" onClick={handleNext}>
            Next question
            <span className="btn-arrow">-&gt;</span>
          </button>
        </section>
      )}
    </main>
  );
}

function Solution({ solution }) {
  return (
    <div className="subnet-solution">
      <SolutionRow label="Mask">
        <span className="subnet-mono">/{solution.prefix}</span> = <TechText text={solution.mask} />
      </SolutionRow>
      <SolutionRow label="Network">
        <TechText text={solution.network} />
      </SolutionRow>
      <SolutionRow label="Broadcast">
        <TechText text={solution.broadcast} />
      </SolutionRow>
      <SolutionRow label="Usable">
        <TechText text={solution.firstHost} /> – <TechText text={solution.lastHost} />{' '}
        <span className="subnet-solution__count">({solution.hostsUsable} hosts)</span>
      </SolutionRow>
      <p className="subnet-magic">
        <span aria-hidden="true">✦</span> {solution.magic}
      </p>
    </div>
  );
}

function SolutionRow({ label, children }) {
  return (
    <div className="subnet-solution__row">
      <span className="subnet-solution__label">{label}</span>
      <span className="subnet-solution__value">{children}</span>
    </div>
  );
}

function stateFor(choice, selected, answered) {
  if (!answered) return '';
  if (choice.correct) return 'is-correct';
  if (choice === selected) return 'is-wrong';
  return 'is-dim';
}

function labelForType(type) {
  switch (type) {
    case 'network': return 'Network address';
    case 'broadcast': return 'Broadcast';
    case 'hosts': return 'Host count';
    case 'mask': return 'Subnet mask';
    case 'firstHost': return 'First host';
    case 'isHost': return 'Valid host?';
    default: return 'Subnetting';
  }
}

export default SubnetTrainerPage;

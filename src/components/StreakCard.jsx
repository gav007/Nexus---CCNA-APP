// StreakCard.jsx
// Current + longest study streak (consecutive days with a quiz). Data comes
// from getStudyStreak. Pure presentation.

import { cardFxProps } from '../helpers/cardFx';

function StreakCard({ streak }) {
  const { current, longest } = streak;
  const isOnAStreak = current > 0;

  return (
    <section className={`streak-card fx-card ${isOnAStreak ? 'is-active' : ''}`} {...cardFxProps}>
      <div className="streak-card__flame" aria-hidden="true">{isOnAStreak ? '🔥' : '○'}</div>

      <div className="streak-card__main">
        <strong className="streak-card__count">
          {current} <span>{current === 1 ? 'day' : 'days'}</span>
        </strong>
        <span className="streak-card__label">
          {isOnAStreak ? 'Current streak' : 'Start a streak today'}
        </span>
      </div>

      <div className="streak-card__best">
        <strong>{longest}</strong>
        <span>best</span>
      </div>
    </section>
  );
}

export default StreakCard;

// AnswerOption.jsx
// One large tap-friendly answer card.

import { TechText } from '../helpers/techFormat';

function AnswerOption({ choice, isSelected, isSubmitted, onSelect }) {
  const state = getAnswerState(choice, isSelected, isSubmitted);

  return (
    <button
      className={`answer-option ${state}`}
      type="button"
      onClick={isSubmitted ? undefined : () => onSelect(choice.text)}
    >
      <span className="answer-indicator" aria-hidden="true">
        {getIndicatorText(state)}
      </span>
      <span className="answer-text"><TechText text={choice.text} /></span>
    </button>
  );
}

function getAnswerState(choice, isSelected, isSubmitted) {
  if (!isSubmitted) {
    return isSelected ? 'selected' : '';
  }

  if (isSelected && choice.is_correct) return 'correct disabled';
  if (isSelected && !choice.is_correct) return 'incorrect disabled';
  if (!isSelected && choice.is_correct) return 'revealed-correct disabled';
  return 'disabled';
}

function getIndicatorText(state) {
  if (state.includes('correct') || state.includes('revealed-correct')) return '✓';
  if (state.includes('incorrect')) return '✕';
  return '';
}

export default AnswerOption;

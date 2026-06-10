// FeedbackPanel.jsx
// Shows the submitted-answer result, answer key, and safe explanation state.

import { buildReview } from '../helpers/buildReview';
import { getExplanationText } from '../helpers/explanationQuality';
import { TechText } from '../helpers/techFormat';
import ExplainButton from './ExplainButton';
import QuestionNotePanel from './QuestionNotePanel';

function FeedbackPanel({
  question,
  isCorrect,
  isMatching,
  selectedAnswers = [],
  questionMeta = {},
  onSaveQuestionMeta,
}) {
  const correctAnswers = question.correct_answers || [];
  const rawQuestionText = question.question || '';
  const cleanedQuestionText = cleanQuestionText(rawQuestionText);
  const imageDescription = getImageDescription(rawQuestionText);
  const choices = (question.choices || []).map(choice => choice.text).filter(Boolean);
  const review = buildReview(question);
  const resultClass = isCorrect ? 'correct' : 'incorrect';

  const explainPayload = {
    id: question.id || question.source?.source_question_id || question.source?.source_id,
    question: cleanedQuestionText,
    questionType: question.question_type || 'single_choice',
    choices,
    correctAnswers,
    wrongAnswers: getWrongAnswers(choices, correctAnswers),
    moduleTitle: question.module_title || '',
    ccnaDomain: question.ccna_domain || '',
    hasImage: Boolean(imageDescription || question.assets?.has_images),
    imageDescription,
    existingExplanation: getExplanationText(question),
    selectedAnswers,
    isCorrect: Boolean(isCorrect),
  };
  const explainCacheBase = question.id || question.source?.source_id || cleanedQuestionText.slice(0, 60);
  const explainCacheKey = `${explainCacheBase}:${cleanedQuestionText.slice(0, 40)}`;

  return (
    <section className={`feedback-panel ${resultClass}`}>
      <div className={`feedback-result ${resultClass}`}>
        <span className="feedback-dot" aria-hidden="true" />
        <span>{getResultText(isCorrect, isMatching)}</span>
      </div>

      {correctAnswers.length > 0 && (
        <div className="feedback-correct-answers">
          <span>Correct answer{correctAnswers.length > 1 ? 's' : ''}</span>
          <strong>
            {correctAnswers.map((answer, index) => (
              <span key={index}>
                {index > 0 && <span className="answer-sep"> / </span>}
                <TechText text={answer} />
              </span>
            ))}
          </strong>
        </div>
      )}

      {review && (
        <div className={`feedback-explanation feedback-review--${review.kind}`}>
          <h2>{review.heading}</h2>
          <p><TechText text={review.text} /></p>
        </div>
      )}

      <QuestionNotePanel
        questionMeta={questionMeta}
        onSave={onSaveQuestionMeta}
      />

      {!isMatching && (
        <ExplainButton payload={explainPayload} cacheKey={explainCacheKey} />
      )}
    </section>
  );
}

function getResultText(isCorrect, isMatching) {
  if (isMatching) return 'Matching answer shown';
  return isCorrect ? 'Correct' : 'Incorrect';
}

function cleanQuestionText(text) {
  const tag = getImageTag(text);
  if (!tag) return (text || '').trim();
  return String(text || '').replace(tag.fullText, '').replace(/\s+/g, ' ').trim();
}

function getWrongAnswers(choices, correctAnswers) {
  const correctSet = new Set(correctAnswers);
  return choices.filter(choice => !correctSet.has(choice));
}

function getImageDescription(text) {
  const tag = getImageTag(text);
  if (!tag) return null;

  return tag.description
    .replace(/^Media Description:\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function getImageTag(text) {
  const source = String(text || '');
  const start = source.indexOf('[IMAGE:');
  if (start === -1) return null;

  const descriptionStart = start + '[IMAGE:'.length;
  const referToExhibit = source.indexOf('] Refer to', descriptionStart);
  const firstClose = source.indexOf(']', descriptionStart);
  const end = referToExhibit >= 0 ? referToExhibit : firstClose;
  if (end === -1) return null;

  return {
    fullText: source.slice(start, end + 1),
    description: source.slice(descriptionStart, end),
  };
}

export default FeedbackPanel;

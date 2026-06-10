// QuestionCard.jsx
// Renders the active question, exhibits, answers, and matching pairs.

import AnswerOption from './AnswerOption';
import PatternPad from './PatternPad';
import QuestionImage from './QuestionImage';
import { TechText } from '../helpers/techFormat';

function QuestionCard({ question, selectedAnswers, isSubmitted, onSelectAnswer }) {
  const sourceId = question.source?.source_id || '';
  const images = question.assets?.images || [];
  const choices = question.choices || [];
  const matchPairs = question.matching_pairs || [];
  const isMatching = question.question_type === 'matching';
  const questionText = cleanQuestionText(question.question);

  return (
    <section className="question-stack">
      <article className="question-card">
        <div className="question-card-top">
          <div className="question-type-badge">
            <span>{getTypeBadgeText(question.question_type)}</span>
          </div>
        </div>

        <p className="question-text"><TechText text={questionText} /></p>

        {images.length > 0 && (
          <div className="question-images">
            {images.map((image, index) => (
              <QuestionImage key={index} image={image} sourceId={sourceId} />
            ))}
          </div>
        )}
      </article>

      <PatternPad question={question} />

      {choices.length > 0 && (
        <div className="answer-options">
          {choices.map(choice => (
            <AnswerOption
              key={choice.id}
              choice={choice}
              isSelected={selectedAnswers.includes(choice.text)}
              isSubmitted={isSubmitted}
              onSelect={onSelectAnswer}
            />
          ))}
        </div>
      )}

      {isMatching && matchPairs.length > 0 && (
        <div className="matching-card">
          <p className="matching-note">Match each item on the left to its pair on the right.</p>
          <div className="matching-pairs">
            {matchPairs.map(pair => (
              <div key={pair.id} className="matching-pair">
                <div className="matching-pair-left"><TechText text={pair.left} /></div>
                <div className="matching-pair-arrow">-&gt;</div>
                <div className="matching-pair-right"><TechText text={pair.right} /></div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

function getTypeBadgeText(questionType) {
  if (questionType === 'matching') return 'Matching';
  if (questionType === 'multiple_choice') return 'Multi answer';
  return 'Single choice';
}

function cleanQuestionText(text) {
  return (text || '').replace(/\[IMAGE:[^\]]*\]/g, '').trim();
}

export default QuestionCard;

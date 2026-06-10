// ResultsPanel.jsx
// Displays the score summary and missed questions after a quiz session.

import { calculateScore, getMissedQuestions, getImageWarnings } from '../helpers/scoreQuiz';
import { TechText } from '../helpers/techFormat';
import ResultsHero from './ResultsHero';

function ResultsPanel({ results, group, summaryControls = null }) {
  const score = calculateScore(results);
  const missed = getMissedQuestions(results);
  const imageWarnings = getImageWarnings(results);

  return (
    <div className="results-panel">
      <ResultsHero score={score} label={formatGroupLabel(group)} />

      {summaryControls}

      {imageWarnings.length > 0 && (
        <section className="image-warnings">
          <h2>Image warnings ({imageWarnings.length})</h2>
          <p>These questions had image assets flagged during extraction.</p>
          {imageWarnings.map((result, index) => (
            <code key={index}>{result.question.assets.missing_images.join(', ')}</code>
          ))}
        </section>
      )}

      {missed.length === 0 && (
        <section className="perfect-score">
          <h2>Perfect score</h2>
          <p>All questions answered correctly. Savage work.</p>
        </section>
      )}

      {missed.length > 0 && (
        <section className="missed-questions">
          <div className="section-header-row">
            <h2>Missed questions</h2>
            <span className="status-chip">{missed.length} to review</span>
          </div>

          {missed.map((result, index) => (
            <article key={index} className="missed-question-item">
              <div className="missed-q-text">
                <TechText text={cleanQuestionText(result.question.question)} />
              </div>

              <div className="answer-compare-row correct">
                <span>Correct</span>
                <strong>
                  {result.question.correct_answers?.length ? (
                    result.question.correct_answers.map((answer, i) => (
                      <span key={i}>
                        {i > 0 && <span className="answer-sep"> / </span>}
                        <TechText text={answer} />
                      </span>
                    ))
                  ) : (
                    'Not listed'
                  )}
                </strong>
              </div>

              <div className="answer-compare-row incorrect">
                <span>Your answer</span>
                <strong>
                  {result.selectedAnswers.length ? (
                    result.selectedAnswers.map((answer, i) => (
                      <span key={i}>
                        {i > 0 && <span className="answer-sep"> / </span>}
                        <TechText text={answer} />
                      </span>
                    ))
                  ) : (
                    'None selected'
                  )}
                </strong>
              </div>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}

function formatGroupLabel(group) {
  if (!group) return 'CCNA study session';

  const courseLabel = (group.course || 'CCNA').replace(/CCNA(\d)/, 'CCNA $1');

  if (group.source_type === 'checkpoint') {
    return `${courseLabel} checkpoint - ${group.module_title}`;
  }

  return `${courseLabel} M${group.module} - ${group.module_title}`;
}

function cleanQuestionText(text) {
  return (text || '').replace(/\[IMAGE:[^\]]*\]/g, '').trim();
}

export default ResultsPanel;

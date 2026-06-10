// ReviewPage.jsx
// Mobile-first performance dashboard backed by local progress.

import { EmptyStateIcon } from '../components/IconPlaceholders';
import ExplainButton from '../components/ExplainButton';
import QuestionNotePanel from '../components/QuestionNotePanel';
import ReadinessRing from '../components/ReadinessRing';
import StreakCard from '../components/StreakCard';
import ActivityHeatmap from '../components/ActivityHeatmap';
import DomainRadar from '../components/DomainRadar';
import {
  getActivityCalendar,
  getDomainPerformance,
  getFlaggedQuestions,
  getProgressSummary,
  getReadiness,
  getRecentMissedQuestions,
  getSourcePerformance,
  getStudyStreak,
  getWeakestModule,
} from '../helpers/progressStore';
import { motion, useReducedMotion } from 'framer-motion';
import { cardFxProps } from '../helpers/cardFx';
import { STAGGER_PAGE, STAGGER_ITEM } from '../helpers/stagger';

function ReviewPage({
  progress,
  groups = [],
  onBackToQuiz,
  onPracticeWeakest,
  onSaveQuestionMeta,
}) {
  const summary = getProgressSummary(progress);
  const readiness = getReadiness(progress, groups);
  const modulePerformance = getSourcePerformance(progress, 'module');
  const checkpointPerformance = getSourcePerformance(progress, 'checkpoint');
  const weakestModule = getWeakestModule(progress);
  const recentMissed = getRecentMissedQuestions(progress, 3);
  const flaggedQuestions = getFlaggedQuestions(progress, 6);
  const streak = getStudyStreak(progress);
  const calendar = getActivityCalendar(progress);
  const domainPerformance = getDomainPerformance(progress, groups);
  const hasProgress = summary.sessionsCompleted > 0 && summary.totalQuestions > 0;
  const hasReviewContent = hasProgress || flaggedQuestions.length > 0;
  const reduceMotion = useReducedMotion();

  return (
    <motion.main
      className="screen review-screen"
      variants={STAGGER_PAGE}
      initial={reduceMotion ? false : 'hidden'}
      animate="show"
    >
      <motion.header className="screen-header" variants={STAGGER_ITEM}>
        <h1>Review</h1>
        <p>How exam-ready you are, and what to drill next.</p>
      </motion.header>

      {!hasReviewContent && (
        <motion.section className="empty-state-card" variants={STAGGER_ITEM}>
          <EmptyStateIcon />
          <h2>Review</h2>
          <p>Complete a few quizzes and your weakest modules will appear here.</p>
          <button className="btn btn-primary" type="button" onClick={onBackToQuiz}>
            Start quizzing
          </button>
        </motion.section>
      )}

      {hasReviewContent && (
        <>
          {hasProgress && (
            <>
              <motion.section
                className="review-readiness fx-card"
                aria-label="Exam readiness"
                variants={STAGGER_ITEM}
                {...cardFxProps}
              >
                <ReadinessRing
                  percent={readiness.percent}
                  label={readiness.label}
                  tone={readiness.tone}
                  hasData={readiness.hasData}
                />

                <div className="review-readiness__factors">
                  <div className="review-readiness__factor">
                    <span className="review-readiness__value">{readiness.averageScore}%</span>
                    <span className="review-readiness__label">Average</span>
                  </div>
                  <div className="review-readiness__factor">
                    <span className="review-readiness__value">{readiness.coveragePercent}%</span>
                    <span className="review-readiness__label">Coverage</span>
                  </div>
                </div>

                <p className="stat-line">
                  <strong>{summary.sessionsCompleted}</strong>{' '}
                  {summary.sessionsCompleted === 1 ? 'quiz' : 'quizzes'}
                  <span className="stat-line__dot">·</span>
                  <strong>{summary.totalQuestions}</strong> questions
                </p>

                <details className="readiness-explainer">
                  <summary className="readiness-explainer__summary">
                    How is this worked out?
                    <span className="readiness-explainer__chevron" aria-hidden="true">▾</span>
                  </summary>
                  <div className="readiness-explainer__body">
                    <p>Your readiness score mixes two things:</p>
                    <ul className="readiness-explainer__list">
                      <li>
                        <strong>Your score</strong>: how many questions you get right (your average
                        is {readiness.averageScore}%).
                      </li>
                      <li>
                        <strong>Your coverage</strong>: how much of the course you've practised
                        ({readiness.coveragePercent}% of all topics so far).
                      </li>
                    </ul>
                    <p className="readiness-explainer__calc">
                      Right now: <strong>{readiness.averageScore}%</strong> average, held back by only{' '}
                      <strong>{readiness.coveragePercent}%</strong> coverage ={' '}
                      <strong>{readiness.percent}%</strong> ready.
                    </p>
                  </div>
                </details>
              </motion.section>

              <motion.div className="section-band" variants={STAGGER_ITEM}>
                <p className="section-band__title">Your progress</p>
                <StreakCard streak={streak} />
                <ActivityHeatmap calendar={calendar} />
                <DomainRadar data={domainPerformance} />
              </motion.div>

              <motion.section
                className="next-drill-card fx-card fx-card--orange"
                variants={STAGGER_ITEM}
                {...cardFxProps}
              >
                <span className="status-chip status-chip--accent">Next best drill</span>
                {weakestModule ? (
                  <>
                    <h2>Your weakest module is {weakestModule.title.replace(/^M\d+:\s*/, '')}.</h2>
                    <p>Drill 10 questions next and pull that score up.</p>
                    <button className="btn btn-primary" type="button" onClick={onPracticeWeakest}>
                      Practice weakest module
                    </button>
                  </>
                ) : (
                  <>
                    <h2>Complete a few quizzes to unlock your weakest module.</h2>
                    <p>Modules need at least 3 attempted questions before they are ranked.</p>
                    <button className="btn btn-secondary" type="button" onClick={onBackToQuiz}>
                      Start quizzing
                    </button>
                  </>
                )}
              </motion.section>

              <PerformanceSection
                title="Module Performance"
                subtitle="Normal modules only. Weakest scores appear first."
                rows={modulePerformance.rows}
                emptyTitle="Needs more module data"
                emptyText="Attempt at least 3 questions in a module before it is ranked."
                needsMoreDataCount={modulePerformance.needsMoreDataCount}
                minAttempts={modulePerformance.minAttempts}
              />

              <PerformanceSection
                title="Checkpoint Performance"
                subtitle="Checkpoint scores are tracked separately from modules."
                rows={checkpointPerformance.rows}
                emptyTitle="Needs more checkpoint data"
                emptyText="Checkpoint sources appear here after 3 attempted questions."
                needsMoreDataCount={checkpointPerformance.needsMoreDataCount}
                minAttempts={checkpointPerformance.minAttempts}
                isCheckpoint
              />
            </>
          )}

          {flaggedQuestions.length > 0 && (
            <section className="flagged-question-panel">
              <div className="section-header-row">
                <div>
                  <h2>Flagged for revisit</h2>
                  <p>Your marked questions and notes for focused exam prep.</p>
                </div>
                <span className="status-chip status-chip--warn">{flaggedQuestions.length} shown</span>
              </div>

              <div className="flagged-question-list">
                {flaggedQuestions.map(question => (
                  <article key={question.questionId} className="flagged-question-card">
                    <div className="recent-missed-meta">
                      <span>{formatRecentSourceLabel(question)}</span>
                      <strong>{question.correctAnswers?.join(' / ') || 'Answer not listed'}</strong>
                    </div>
                    <p>{cleanQuestionText(question.questionText) || 'Question text unavailable.'}</p>
                    <QuestionNotePanel
                      compact
                      questionMeta={question}
                      onSave={meta => onSaveQuestionMeta?.(buildQuestionFromStat(question), meta)}
                    />
                  </article>
                ))}
              </div>
            </section>
          )}

          {hasProgress && recentMissed.length > 0 && (
            <section className="recent-missed-panel compact">
              <div className="section-header-row">
                <h2>Recent misses</h2>
                <span className="status-chip">{recentMissed.length} shown</span>
              </div>

              {recentMissed.map(question => (
                <article key={question.questionId} className="recent-missed-card compact">
                  <div className="recent-missed-meta">
                    <span>{formatRecentSourceLabel(question)}</span>
                    <strong>{question.correctAnswers.join(' / ') || 'Answer not listed'}</strong>
                  </div>
                  <p>{cleanQuestionText(question.questionText)}</p>
                  <ExplainButton
                    cacheKey={question.questionId}
                    payload={{
                      question: cleanQuestionText(question.questionText),
                      choices: [],
                      correctAnswers: question.correctAnswers || [],
                      selectedAnswers: question.selectedAnswers || [],
                      isCorrect: false,
                    }}
                  />
                </article>
              ))}
            </section>
          )}
        </>
      )}
    </motion.main>
  );
}

function PerformanceSection({
  title,
  subtitle,
  rows,
  emptyTitle,
  emptyText,
  needsMoreDataCount,
  minAttempts,
  isCheckpoint = false,
}) {
  return (
    <section className="performance-panel">
      <div className="section-header-row">
        <div>
          <h2>{title}</h2>
          <p>{subtitle}</p>
        </div>
        <span className="status-chip">{minAttempts}+ attempts</span>
      </div>

      {rows.length === 0 && (
        <div className="performance-empty">
          <h3>{emptyTitle}</h3>
          <p>{emptyText}</p>
          {needsMoreDataCount > 0 && (
            <span>{needsMoreDataCount} source{needsMoreDataCount === 1 ? '' : 's'} waiting for more data.</span>
          )}
        </div>
      )}

      {rows.length > 0 && (
        <div className="performance-list">
          {rows.map(row => (
            <PerformanceRow key={row.sourceId} row={row} isCheckpoint={isCheckpoint} />
          ))}
        </div>
      )}
    </section>
  );
}

function PerformanceRow({ row, isCheckpoint }) {
  const scoreClass = getScoreClass(row.scorePercent);

  return (
    <article className="performance-row">
      <div className="performance-row-top">
        <div className="performance-title-block">
          <h3>{row.title}</h3>
          <span>
            {isCheckpoint ? 'Checkpoint' : row.course} - {row.attempts} attempted
          </span>
        </div>
        <div className="performance-score">
          <strong className={scoreClass}>{row.scorePercent}%</strong>
          <span className={`score-tag ${scoreClass}`}>{getScoreLabel(row.scorePercent)}</span>
        </div>
      </div>

      <div className="performance-bar-track" aria-hidden="true">
        <div
          className={`performance-bar-fill ${scoreClass}`}
          style={{ transform: `scaleX(${row.scorePercent / 100})` }}
        />
      </div>
    </article>
  );
}

function getScoreClass(scorePercent) {
  if (scorePercent < 50) return 'weak';
  if (scorePercent < 75) return 'steady';
  return 'strong';
}

// Plain-text tier label so score quality never depends on colour alone (WCAG).
function getScoreLabel(scorePercent) {
  if (scorePercent < 50) return 'Weak';
  if (scorePercent < 75) return 'Steady';
  return 'Strong';
}

function formatRecentSourceLabel(item) {
  const courseLabel = (item.course || 'CCNA').replace(/CCNA(\d)/, 'CCNA $1');
  if (item.sourceType === 'checkpoint') return `${courseLabel} - Checkpoint`;

  const moduleLabel = item.module ? `M${item.module}` : 'Mixed';

  return `${courseLabel} - ${moduleLabel}`;
}

function buildQuestionFromStat(item) {
  return {
    id: item.questionId,
    source: { source_id: item.sourceId },
    course: item.course || 'Mixed',
    module: item.module || '',
    module_title: item.moduleTitle || 'Mixed challenge',
    question: item.questionText || '',
    correct_answers: item.correctAnswers || [],
  };
}

function cleanQuestionText(text) {
  return (text || '').replace(/\[IMAGE:[^\]]*\]/g, '').trim();
}

export default ReviewPage;

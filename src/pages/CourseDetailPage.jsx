// CourseDetailPage.jsx
// Shows one course's module/checkpoint list and session size selector.

import { getSourceProgressMap } from '../helpers/progressStore';
import { cardFxProps } from '../helpers/cardFx';

const SESSION_SIZES = [5, 10, 20, 'All'];

function CourseDetailPage({
  course,
  progress,
  sessionSize,
  onSessionSizeChange,
  onBack,
  onStartQuiz,
}) {
  const sourceProgress = getSourceProgressMap(progress);

  // Slim supporting line for the "Ready to drill" card. Checkpoints are dropped
  // when a course has none, so we never show a "0 checkpoints" stat.
  const statParts = [
    { value: course.moduleCount, label: course.moduleCount === 1 ? 'module' : 'modules' },
    course.checkpointCount > 0
      ? {
          value: course.checkpointCount,
          label: course.checkpointCount === 1 ? 'checkpoint' : 'checkpoints',
        }
      : null,
    { value: course.questionCount, label: 'questions' },
  ].filter(Boolean);

  return (
    <main className="screen course-detail-screen">
      <button className="back-link" type="button" onClick={onBack}>
        <span className="back-chevron">&lt;</span>
        <span>Courses</span>
      </button>

      <header className="screen-header">
        <h1>{course.label}</h1>
        <p>{course.detailSubtitle}</p>
      </header>

      <section className="course-summary-card fx-card" {...cardFxProps}>
        <div>
          <p className="eyebrow">Your progress</p>
          <h2>Ready to drill</h2>
        </div>

        <p className="summary-stat-line">
          {statParts.map((part, i) => (
            <span key={part.label}>
              {i > 0 && <span className="summary-stat__sep" aria-hidden="true">·</span>}
              <strong className="summary-stat-value">{part.value.toLocaleString()}</strong>{' '}
              {part.label}
            </span>
          ))}
        </p>
      </section>

      <section className="session-size-card" aria-label="Session size">
        <div>
          <h2>Session size</h2>
          <p>Pick how many questions to drill.</p>
        </div>

        <div className="segmented-control">
          {SESSION_SIZES.map(size => (
            <button
              key={size}
              type="button"
              className={`segment-button ${sessionSize === size ? 'active' : ''}`}
              onClick={() => onSessionSizeChange(size)}
            >
              {size}
            </button>
          ))}
        </div>
      </section>

      <section className="module-list" aria-label={`${course.label} modules`}>
        {course.groups.map(group => (
          <ModuleCard
            key={group.source_id}
            group={group}
            progress={sourceProgress[group.source_id]}
            sessionSize={sessionSize}
            onStartQuiz={onStartQuiz}
          />
        ))}
      </section>
    </main>
  );
}

function ModuleCard({ group, progress, sessionSize, onStartQuiz }) {
  const isCheckpoint = group.source_type === 'checkpoint';
  const visibleQuestionCount = getVisibleQuestionCount(group.questions.length, sessionSize);
  const questionCount = group.questions.length;
  const sessionsCompleted = progress?.sessionsCompleted || 0;
  const seenCount = Math.min(questionCount, progress?.uniqueQuestionsAttempted || 0);
  const hasProgress = sessionsCompleted > 0 || (progress?.questionAttempts || 0) > 0;
  const averageScore = progress?.averageScore ?? 0;
  const isCovered = questionCount > 0 && seenCount >= questionCount;
  const title = isCheckpoint
    ? `Checkpoint: ${group.module_title || group.source_id}`
    : `M${group.module}: ${group.module_title || group.source_id}`;
  const progressLabel = isCovered ? 'Covered' : hasProgress ? 'In progress' : 'Not started';
  const progressTone = isCovered
    ? 'status-chip--live'
    : hasProgress
      ? 'status-chip--accent'
      : '';

  return (
    <article
      className={`module-card fx-card ${isCheckpoint ? 'checkpoint' : ''} ${hasProgress ? 'has-progress' : ''}`}
      {...cardFxProps}
    >
      <div className="module-card-main">
        <div className="module-card__badges">
          <span className="status-chip">{isCheckpoint ? 'Checkpoint' : 'Module'}</span>
          <span className={`status-chip ${progressTone}`}>{progressLabel}</span>
        </div>
        <h3>{title}</h3>
        <p className="module-card__question-count">
          {questionCount} questions
          {visibleQuestionCount < questionCount && `, ${visibleQuestionCount} this session`}
        </p>

        {hasProgress ? (
          <div
            className="module-card__progress"
            aria-label={`${seenCount} of ${questionCount} questions seen, ${sessionsCompleted} quiz attempts, ${averageScore} percent average score`}
          >
            <ModuleProgressStat value={`${seenCount}/${questionCount}`} label="seen" />
            <ModuleProgressStat value={sessionsCompleted} label={sessionsCompleted === 1 ? 'attempt' : 'attempts'} />
            <ModuleProgressStat value={`${averageScore}%`} label="avg score" />
          </div>
        ) : (
          <p className="module-card__empty-progress">No saved attempts yet.</p>
        )}
      </div>

      <button className="module-start-button" type="button" onClick={() => onStartQuiz(group)}>
        Start
        <span aria-hidden="true">-&gt;</span>
      </button>
    </article>
  );
}

function ModuleProgressStat({ value, label }) {
  return (
    <span className="module-progress-stat">
      <strong>{value}</strong>
      <span>{label}</span>
    </span>
  );
}

function getVisibleQuestionCount(questionCount, sessionSize) {
  if (sessionSize === 'All') return questionCount;
  return Math.min(questionCount, sessionSize);
}

export default CourseDetailPage;

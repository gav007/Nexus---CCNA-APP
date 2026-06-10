// ToolsPage.jsx
// Study tools hub. Flashcards and Exam Challenge are live; the other tools
// stay as clean placeholders until they are worth building properly.

import { ToolIcon } from '../components/IconPlaceholders';
import { getProgressSummary } from '../helpers/progressStore';
import { isSupabaseConfigured } from '../helpers/authStore';
import { cardFxProps } from '../helpers/cardFx';

function ToolsPage({
  progress,
  user,
  practiceMode,
  onTogglePractice,
  onDeleteSession,
  onChooseCourse,
  onOpenFlashcards,
  onOpenSubnetTrainer,
  onOpenBinaryGame,
  onStartExamChallenge,
  onClearProgress,
}) {
  const summary = getProgressSummary(progress);
  const hasProgress = summary.sessionsCompleted > 0;
  const recentSessions = (progress.sessions || []).slice(0, 8);
  const synced = isSupabaseConfigured && Boolean(user);

  return (
    <main className="screen tools-screen">
      <header className="screen-header">
        <h1>Tools</h1>
        <p>Extra study modes for turning quiz results into sharper practice.</p>
      </header>

      <section className="practice-toggle-card fx-card" {...cardFxProps}>
        <div>
          <h2>Practice mode</h2>
          <p>
            {practiceMode
              ? "On. Your next quizzes won't be saved or counted."
              : 'Off. Quiz results are saved to your progress.'}
          </p>
        </div>
        <button
          className={`toggle-switch ${practiceMode ? 'is-on' : ''}`}
          type="button"
          role="switch"
          aria-checked={practiceMode}
          aria-label="Practice mode"
          onClick={onTogglePractice}
        >
          <span className="toggle-switch__knob" />
        </button>
      </section>

      <section className="tools-list">
        <article className="large-tool-card fx-card" {...cardFxProps}>
          <ToolIcon type="flashcards" />
          <div>
            <span className="status-chip status-chip--live">Live</span>
            <h2>Flashcards</h2>
            <p>Study the converted Anki CCNA deck by exam domain and topic.</p>
            <button
              className="btn btn-primary tool-card-action"
              type="button"
              onClick={onOpenFlashcards}
            >
              Open flashcards
            </button>
          </div>
        </article>

        <article className="large-tool-card fx-card" {...cardFxProps}>
          <ToolIcon type="subnet" />
          <div>
            <span className="status-chip status-chip--live">Live</span>
            <h2>Subnet Trainer</h2>
            <p>Tap-only drills for CIDR, masks, network, broadcast, and host ranges.</p>
            <button
              className="btn btn-primary tool-card-action"
              type="button"
              onClick={onOpenSubnetTrainer}
            >
              Open trainer
            </button>
          </div>
        </article>

        <article className="large-tool-card fx-card" {...cardFxProps}>
          <ToolIcon type="binary" />
          <div>
            <span className="status-chip status-chip--live">Live</span>
            <h2>Binary Sprint</h2>
            <p>Tap bits to match the target octet before the timer tightens up.</p>
            <button
              className="btn btn-primary tool-card-action"
              type="button"
              onClick={onOpenBinaryGame}
            >
              Open challenge
            </button>
          </div>
        </article>

        <article className="large-tool-card live-tool-card fx-card" {...cardFxProps}>
          <ToolIcon type="exam" />
          <div>
            <span className="status-chip status-chip--accent">Mixed drill</span>
            <h2>Exam Challenge</h2>
            <p>Start a random 20-question challenge from the full question bank.</p>
            <button
              className="btn btn-primary tool-card-action"
              type="button"
              onClick={onStartExamChallenge}
            >
              Start challenge
            </button>
          </div>
        </article>
      </section>

      <article className="large-tool-card fx-card" {...cardFxProps}>
        <ToolIcon type="modules" />
        <div>
          <span className="status-chip">Modules</span>
          <h2>Module practice</h2>
          <p>Choose a course and drill one module or checkpoint at a time.</p>
          <button
            className="btn btn-primary tool-card-action"
            type="button"
            onClick={onChooseCourse}
          >
            Choose Course
          </button>
        </div>
      </article>

      {recentSessions.length > 0 && (
        <section className="history-card">
          <div className="section-header-row">
            <h2>Recent quizzes</h2>
            <span className="status-chip">{summary.sessionsCompleted} total</span>
          </div>

          <div className="history-list">
            {recentSessions.map(session => (
              <article key={session.id} className="history-row">
                <div className="history-row__copy">
                  <strong>{session.moduleTitle || session.course || 'Quiz'}</strong>
                  <span>
                    {session.scorePercentage}% · {formatDate(session.completedAt)}
                  </span>
                </div>
                <button
                  className="history-row__delete"
                  type="button"
                  aria-label="Delete this quiz"
                  onClick={() => onDeleteSession(session.id)}
                >
                  Delete
                </button>
              </article>
            ))}
          </div>
        </section>
      )}

      <article className="large-tool-card local-data-card">
        <ToolIcon type="progress" />
        <div>
          <span className={`status-chip ${synced ? 'status-chip--accent' : ''}`}>
            {synced ? 'Synced to account' : 'This device'}
          </span>
          <h2>{synced ? 'Progress saved to your account' : 'Progress stored locally'}</h2>
          <p>
            {hasProgress
              ? `${summary.sessionsCompleted} sessions saved with ${summary.missedQuestions} missed questions tracked.`
              : 'No saved progress yet. Complete a quiz to build your weak-area dashboard.'}
          </p>
          <button
            className="btn btn-primary tool-card-action"
            type="button"
            onClick={onClearProgress}
            disabled={!hasProgress}
          >
            {synced ? 'Clear all my progress' : 'Clear local progress'}
          </button>
        </div>
      </article>
    </main>
  );
}

function formatDate(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export default ToolsPage;

// ResultsPage.jsx
// Score screen and post-quiz actions. The celebration (confetti + haptic) is
// owned by ResultsHero now, fired the instant the score count-up lands.

import ResultsPanel from '../components/ResultsPanel';

function ResultsPage({
  results,
  group,
  scoreVoiceEnabled,
  onToggleScoreVoice,
  onBackToCourse,
  onRestartQuiz,
  onReviewMissed,
  backLabel = 'Back to course',
}) {
  return (
    <main className="screen results-page">
      <ResultsPanel
        results={results}
        group={group}
        summaryControls={(
          <ScoreVoiceToggle
            enabled={scoreVoiceEnabled}
            onToggle={onToggleScoreVoice}
          />
        )}
      />

      <div className="results-actions">
        <button className="btn btn-primary" type="button" onClick={onReviewMissed}>
          Review missed
        </button>
        <button className="btn btn-secondary" type="button" onClick={onRestartQuiz}>
          Try again
        </button>
        <button className="btn btn-quiet" type="button" onClick={onBackToCourse}>
          {backLabel}
        </button>
      </div>
    </main>
  );
}

function ScoreVoiceToggle({ enabled, onToggle }) {
  return (
    <section className="score-voice-toggle-card results-score-voice">
      <div>
        <span className="score-voice-label">Score voice</span>
        <strong>{enabled ? 'On' : 'Off'}</strong>
      </div>
      <button
        className={`toggle-switch ${enabled ? 'is-on' : ''}`}
        type="button"
        role="switch"
        aria-checked={enabled}
        aria-label="Toggle score voice"
        onClick={onToggle}
      >
        <span className="toggle-switch__knob" />
      </button>
    </section>
  );
}

export default ResultsPage;

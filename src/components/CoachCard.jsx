// CoachCard.jsx
// Dashboard "Coach's read" — honest, drill-instructor feedback based only on
// the student's real performance. Explicit button (no auto-spend), cached by a
// hash of the underlying stats so it only re-calls Gemini when the data changes.

import { useMemo, useState } from 'react';
import { fetchCoachFeedback } from '../helpers/aiClient';
import { cardFxProps } from '../helpers/cardFx';

const CACHE_KEY = 'ccna-coach-cache.v1';

function CoachCard({ context, gate }) {
  const contextHash = useMemo(() => hashContext(context), [context]);
  const [result, setResult] = useState(() => readCache(contextHash));
  const [status, setStatus] = useState(result ? 'done' : 'idle'); // idle | loading | done | error
  const [error, setError] = useState(null);

  // Locked state: not enough data yet. Deterministic, no AI call.
  if (!gate.ready) {
    return (
      <section className="coach-card coach-card--locked fx-card" {...cardFxProps}>
        <div className="coach-card__head">
          <span className="coach-card__spark" aria-hidden="true">✦</span>
          <h2>Coach's read</h2>
        </div>
        <p className="coach-card__locked-text">
          Do a bit more and your coach will give an honest read on where you stand.
        </p>
        <div className="coach-card__gate">
          <span>{gate.quizzes}/{gate.minQuizzes} quizzes</span>
          <span className="coach-card__gate-dot" aria-hidden="true">·</span>
          <span>{gate.topicsAttempted}/{gate.minTopics} topics</span>
        </div>
      </section>
    );
  }

  async function handleGenerate() {
    setStatus('loading');
    setError(null);

    try {
      const data = await fetchCoachFeedback(context);
      writeCache(contextHash, data);
      setResult(data);
      setStatus('done');
    } catch (err) {
      setError(err.message || 'Coach is unavailable right now.');
      setStatus('error');
    }
  }

  const focusTopic = result
    ? context.attempted.find(topic => topic.id === result.focusTopicId)
    : null;

  return (
    <section className="coach-card fx-card" {...cardFxProps}>
      <div className="coach-card__head">
        <span className="coach-card__spark" aria-hidden="true">✦</span>
        <h2>Coach's read</h2>
        {status === 'done' && (
          <button type="button" className="coach-card__refresh" onClick={handleGenerate}>
            Refresh
          </button>
        )}
      </div>

      {status === 'idle' && (
        <>
          <p className="coach-card__intro">
            An honest read on your weak spots, based only on the quizzes you've done.
          </p>
          <button type="button" className="btn btn-primary btn-wide" onClick={handleGenerate}>
            Get coach feedback
          </button>
        </>
      )}

      {status === 'loading' && (
        <p className="coach-card__loading">Reading your performance…</p>
      )}

      {status === 'error' && (
        <>
          <p className="coach-card__error">{error}</p>
          <button type="button" className="btn btn-secondary btn-wide" onClick={handleGenerate}>
            Try again
          </button>
        </>
      )}

      {status === 'done' && result && (
        <div className="coach-card__body">
          {result.headline && <p className="coach-card__headline">{result.headline}</p>}
          {result.strengths && (
            <p className="coach-card__line">
              <span className="coach-card__tag coach-card__tag--good">Strength</span>
              {result.strengths}
            </p>
          )}
          {result.focusAdvice && (
            <p className="coach-card__line">
              <span className="coach-card__tag coach-card__tag--focus">Focus</span>
              {focusTopic ? `${focusTopic.topic} (${focusTopic.accuracy}%): ` : ''}
              {result.focusAdvice}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

function hashContext(context) {
  const str = JSON.stringify(context || {});
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return String(hash);
}

function readCache(hash) {
  try {
    const store = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}');
    return store.hash === hash ? store.data : null;
  } catch {
    return null;
  }
}

function writeCache(hash, data) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ hash, data }));
  } catch {
    // Cache is best-effort.
  }
}

export default CoachCard;

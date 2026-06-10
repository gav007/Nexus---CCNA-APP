// ExplainButton.jsx
// On-demand "Break it down" AI helper for a single question.
// Self-contained: handles its own fetch, loading, error, and per-question cache
// so re-opening the same question is instant and free.

import { useState } from 'react';
import { fetchExplanation } from '../helpers/aiClient';
import { TechText } from '../helpers/techFormat';

const CACHE_KEY = 'ccna-explain-cache.v2';

function ExplainButton({ payload, cacheKey }) {
  const [status, setStatus] = useState('idle'); // idle | loading | done | error
  const [result, setResult] = useState(() => readCache(cacheKey));
  const [error, setError] = useState(null);

  const isOpen = Boolean(result);

  async function handleClick() {
    if (result) {
      // Toggle closed.
      setResult(null);
      return;
    }

    const cached = readCache(cacheKey);
    if (cached) {
      setResult(cached);
      setStatus('done');
      return;
    }

    setStatus('loading');
    setError(null);

    try {
      const data = await fetchExplanation(payload);
      writeCache(cacheKey, data);
      setResult(data);
      setStatus('done');
    } catch (err) {
      setError(err.message || 'Could not reach the coach.');
      setStatus('error');
    }
  }

  return (
    <div className="explain">
      <button
        type="button"
        className="explain__toggle"
        onClick={handleClick}
        disabled={status === 'loading'}
      >
        <span className="explain__spark" aria-hidden="true">AI</span>
        {status === 'loading' ? 'Breaking it down...' : isOpen ? 'Hide breakdown' : 'Break it down'}
      </button>

      {status === 'error' && (
        <p className="explain__error">{error} Tap to try again.</p>
      )}

      {isOpen && (
        <div className="explain__body">
          {result.explanation ? (
            <p className="explain__text"><TechText text={result.explanation} /></p>
          ) : (
            <>
              {result.plainTerms && (
                <div className="explain__row">
                  <span className="explain__label">In plain terms</span>
                  <p><TechText text={result.plainTerms} /></p>
                </div>
              )}
              {result.acronyms && (
                <div className="explain__row">
                  <span className="explain__label">Acronyms</span>
                  <p><TechText text={result.acronyms} /></p>
                </div>
              )}
              {result.spotNextTime && (
                <div className="explain__row">
                  <span className="explain__label">Spot it next time</span>
                  <p><TechText text={result.spotNextTime} /></p>
                </div>
              )}
            </>
          )}
          <p className="explain__disclaimer">AI explainer - double-check against official material.</p>
        </div>
      )}
    </div>
  );
}

function readCache(key) {
  if (!key) return null;
  try {
    const store = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}');
    return store[key] || null;
  } catch {
    return null;
  }
}

function writeCache(key, data) {
  if (!key) return;
  try {
    const store = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}');
    store[key] = data;
    localStorage.setItem(CACHE_KEY, JSON.stringify(store));
  } catch {
    // Cache is best-effort.
  }
}

export default ExplainButton;

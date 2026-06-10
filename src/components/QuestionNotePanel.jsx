// QuestionNotePanel.jsx
// Lets a learner mark one question for review and save a short personal note.

import { useEffect, useState } from 'react';

const NOTE_LIMIT = 500;

function QuestionNotePanel({ questionMeta = {}, onSave, compact = false }) {
  const [flagged, setFlagged] = useState(Boolean(questionMeta.flagged));
  const [note, setNote] = useState(questionMeta.note || '');
  const [noteOpen, setNoteOpen] = useState(compact || Boolean(questionMeta.note));
  const [status, setStatus] = useState('idle'); // idle | saving | saved | error

  useEffect(() => {
    setFlagged(Boolean(questionMeta.flagged));
    setNote(questionMeta.note || '');
    setNoteOpen(compact || Boolean(questionMeta.note));
    setStatus('idle');
  }, [compact, questionMeta.flagged, questionMeta.note]);

  const savedNote = questionMeta.note || '';
  const hasChanges = flagged !== Boolean(questionMeta.flagged) || note.trim() !== savedNote;
  const remaining = NOTE_LIMIT - note.length;

  async function handleToggleFlag() {
    const nextFlagged = !flagged;
    setFlagged(nextFlagged);
    await saveMeta({ flagged: nextFlagged, note });
  }

  async function handleSaveNote() {
    await saveMeta({ flagged, note });
  }

  async function saveMeta(nextMeta) {
    if (!onSave) return;

    setStatus('saving');
    try {
      await onSave(nextMeta);
      setStatus('saved');
    } catch {
      setStatus('error');
    }
  }

  return (
    <section className={`question-note-panel ${compact ? 'compact' : ''}`}>
      <div className="question-note-panel__header">
        <div>
          <span className="question-note-panel__eyebrow">Revisit</span>
          <h2>Bookmark this question</h2>
          <p className="question-note-panel__help">No note needed. Mark it and keep moving.</p>
        </div>
        <button
          className={`question-note-flag ${flagged ? 'is-on' : ''}`}
          type="button"
          aria-pressed={flagged}
          onClick={handleToggleFlag}
          disabled={status === 'saving'}
        >
          {flagged ? 'Marked' : 'Revisit this'}
        </button>
      </div>

      <details
        className="question-note-details"
        open={noteOpen}
        onToggle={event => setNoteOpen(event.currentTarget.open)}
      >
        <summary>Add optional note</summary>

        <label className="question-note-field">
          <span>Quick note</span>
          <textarea
            value={note}
            maxLength={NOTE_LIMIT}
            rows={compact ? 2 : 3}
            placeholder="What caught you out? e.g. native VLAN, wildcard mask, NAT inside/outside..."
            onChange={event => {
              setNote(event.target.value);
              if (status !== 'idle') setStatus('idle');
            }}
          />
        </label>

        <div className="question-note-panel__actions">
          <span className="question-note-count">{remaining} chars left</span>
          {status === 'saved' && <span className="question-note-status">Saved</span>}
          {status === 'error' && <span className="question-note-status error">Could not save</span>}
          <button
            className="btn btn-secondary btn-small"
            type="button"
            onClick={handleSaveNote}
            disabled={!hasChanges || status === 'saving'}
          >
            {status === 'saving' ? 'Saving...' : 'Save note'}
          </button>
        </div>
      </details>

      {!compact && status === 'saved' && <span className="question-note-status">Saved</span>}
      {!compact && status === 'error' && <span className="question-note-status error">Could not save</span>}
    </section>
  );
}

export default QuestionNotePanel;

// clozeText.jsx
// Renders Anki "cloze" flashcards (fill-in-the-blank) nicely instead of
// printing the raw "[...]" marker.
//
// Front: each [...] becomes a styled blank slot.
// Reveal: a single-blank card fills the slot inline with the answer, highlighted.
//   Multi-blank cards fill in order when the answer splits cleanly into the same
//   number of parts (by newline / "to" / "/" / comma); otherwise the blanks stay
//   and the caller shows the answer block instead.
//
// Technical tokens inside the text (IPs, MACs, CLI) still flow through TechText.

import { Fragment } from 'react';
import { TechText } from './techFormat';

const CLOZE_SOURCE = '\\[\\s*(?:\\.{3}|…)\\s*\\]';

export function clozeBlankCount(text) {
  return (String(text || '').match(new RegExp(CLOZE_SOURCE, 'g')) || []).length;
}

export function isClozeQuestion(text) {
  return new RegExp(CLOZE_SOURCE).test(String(text || ''));
}

// Splits an answer into one part per blank. A single blank always takes the
// whole answer (so "CSMA/CD" is never split). Multi-blank answers are split by
// the first separator that yields exactly `blanks` parts.
export function splitAnswerForBlanks(answer, blanks) {
  const text = String(answer || '').trim();
  if (blanks <= 1) return [text];

  const separators = [/\n+/, /\s*\/\s*/, /\s+to\s+/i, /\s*,\s*/, /\s*;\s*/];
  for (const separator of separators) {
    const parts = text.split(separator).map(part => part.trim()).filter(Boolean);
    if (parts.length === blanks) return parts;
  }
  return null;
}

// True when reveal can fill every blank inline (vs. needing the answer block).
export function canInlineFill(question, answer) {
  const blanks = clozeBlankCount(question);
  if (blanks === 0) return false;
  const parts = splitAnswerForBlanks(answer, blanks);
  return Boolean(parts && parts.length === blanks);
}

function segmentQuestion(question) {
  const text = String(question || '');
  const regex = new RegExp(CLOZE_SOURCE, 'g');
  const segments = [];
  let lastIndex = 0;
  let blankIndex = 0;
  let match;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', value: text.slice(lastIndex, match.index) });
    }
    segments.push({ type: 'blank', index: blankIndex++ });
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < text.length) {
    segments.push({ type: 'text', value: text.slice(lastIndex) });
  }
  return segments;
}

export function ClozeText({ question, answer, revealed }) {
  const segments = segmentQuestion(question);
  const blanks = segments.filter(segment => segment.type === 'blank').length;

  if (blanks === 0) {
    return <TechText text={question} />;
  }

  const fills = revealed ? splitAnswerForBlanks(answer, blanks) : null;
  const filled = Boolean(revealed && fills && fills.length === blanks);

  return (
    <>
      {segments.map((segment, index) => {
        if (segment.type === 'text') {
          return <Fragment key={index}><TechText text={segment.value} /></Fragment>;
        }
        if (filled) {
          return (
            <span key={index} className="cloze-fill">
              <TechText text={fills[segment.index]} />
            </span>
          );
        }
        return <span key={index} className="cloze-blank" aria-label="blank" />;
      })}
    </>
  );
}

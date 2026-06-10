// buildReview.js
// Produces the explanation shown in the FeedbackPanel.
//
// Many NetAcad explanations are contaminated shared-activity feedback: one
// numbered block ("1. ... 2. ... 3. ...") is glued onto several different
// questions, so the relevant line is buried among unrelated items. When the
// real explanation is clean we show it as-is. When it's contaminated we
// SALVAGE the one sentence that matches this question's correct answer — that
// sentence is NetAcad's own authored text, just de-contaminated. If nothing
// matches, we fall back to a short answer-led template.
//
// Nothing is fabricated. Code selects existing sentences or states the
// computed correct answer; it never invents technical claims. This keeps the
// app's trust model intact (code decides facts; we only phrase).

import { getExplanationDisplayState, getExplanationText } from './explanationQuality';

const BOILERPLATE = [
  /^correct[!.]?\s*/i,
  /you have (not )?successfully identified the correct answers[.!]?/gi,
  /please click reset and try again[.!]?/gi,
  /^good job[!.]?\s*/i,
];

function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripBoilerplate(text) {
  return BOILERPLATE.reduce((acc, pattern) => acc.replace(pattern, ''), text)
    .replace(/\s+/g, ' ')
    .trim();
}

// Splits a contaminated block into its numbered items (or the whole body when
// it isn't numbered).
function splitItems(body) {
  const items = body
    .split(/(?:^|\s)\d+\.\s+/)
    .map(item => item.trim())
    .filter(item => item.length > 8);

  return items.length >= 2 ? items : [body].filter(Boolean);
}

// Pulls the sentence(s) matching the correct answer(s) out of the block.
// Short/numeric answers are too ambiguous to match safely, so they bail to
// the template path instead.
function salvageFromExplanation(question) {
  const raw = getExplanationText(question);
  if (!raw) return null;

  const items = splitItems(stripBoilerplate(raw));
  if (!items.length) return null;

  const answers = (question.correct_answers || [])
    .map(answer => String(answer))
    .filter(answer => normalize(answer).length >= 4);

  if (!answers.length) return null;

  const matched = [];
  for (const answer of answers) {
    const needle = normalize(answer);
    const hit = items.find(item => normalize(item).includes(needle));
    if (hit && !matched.includes(hit)) matched.push(hit);
  }

  if (!matched.length) return null;
  return matched.join(' ').replace(/\s+/g, ' ').trim();
}

function answerTemplate(question) {
  const answers = (question.correct_answers || []).map(answer => String(answer)).filter(Boolean);
  if (!answers.length) return null;

  const list = answers.join(' / ');
  const label = answers.length > 1 ? 'correct answers are' : 'correct answer is';
  return `The ${label} ${list}. A full write-up isn't available for this one yet — tap “Break it down” for an AI walkthrough.`;
}

// Returns { heading, text, kind } or null when there's genuinely nothing to show.
// kind: 'real' (clean NetAcad text) | 'salvaged' (de-contaminated line) | 'template'.
export function buildReview(question) {
  const state = getExplanationDisplayState(question);

  if (state.shouldShowExplanation) {
    return { heading: 'Explanation', text: state.explanation, kind: 'real' };
  }

  const salvaged = salvageFromExplanation(question);
  if (salvaged) {
    return { heading: 'Explanation', text: salvaged, kind: 'salvaged' };
  }

  const template = answerTemplate(question);
  if (template) {
    return { heading: 'Answer review', text: template, kind: 'template' };
  }

  return null;
}

// explanationQuality.js
// Decides whether a feedback explanation is safe to show to a student.
//
// The answer key can be correct while the explanation text is contaminated by
// a shared NetAcad activity feedback block. This helper keeps those concerns
// separate: FeedbackPanel still shows correctness and the correct answer, but
// hides explanations that look like multi-question feedback.

const SHARED_FEEDBACK_PHRASES = [
  'you have successfully identified the correct answers',
  'you have not successfully identified the correct answers',
  'please click reset and try again',
];

const KNOWN_MIXED_TERMS = [
  'nic',
  'interface',
  'logical topology',
  'physical topology',
];

export function getExplanationDisplayState(question) {
  const explanation = getExplanationText(question);
  const reasons = getSuspiciousExplanationReasons(question, explanation);

  return {
    explanation,
    isSuspicious: reasons.length > 0,
    shouldShowExplanation: Boolean(explanation) && reasons.length === 0,
    reasons,
  };
}

function getSuspiciousExplanationReasons(question, explanation) {
  if (!explanation) return [];

  const reasons = [];
  const normalizedExplanation = explanation.toLowerCase();
  const questionText = question?.question || '';
  const numberedMarkerCount = countNumberedMarkers(explanation);

  for (const phrase of SHARED_FEEDBACK_PHRASES) {
    if (normalizedExplanation.includes(phrase)) {
      reasons.push(`shared feedback phrase: ${phrase}`);
    }
  }

  if (/^\s*correct\s+you\s+have/i.test(explanation)) {
    reasons.push('generic Correct You have intro');
  }

  if (/^\s*correct\b/i.test(explanation) && countWord(normalizedExplanation, 'correct') > 1) {
    reasons.push('repeated generic Correct wording');
  }

  if (numberedMarkerCount >= 3) {
    reasons.push('numbered multi-feedback block');
  }

  if (isVeryLongComparedWithQuestion(explanation, questionText) && numberedMarkerCount >= 2) {
    reasons.push('long multi-question-style explanation');
  }

  if (KNOWN_MIXED_TERMS.every(term => normalizedExplanation.includes(term))) {
    reasons.push('known NIC/interface/topology mixed feedback block');
  }

  if (/^\s*(correct|good job)[!.]?\s+\d+\./i.test(explanation)) {
    reasons.push('known NetAcad shared numbered feedback style');
  }

  return reasons;
}

export function getExplanationText(question) {
  const feedback = question?.feedback || {};

  return normalizeSpace(
    question?.explanation ||
      feedback.explanation ||
      feedback.correct ||
      ''
  );
}

function countNumberedMarkers(text) {
  return (text.match(/(?:^|\s)\d+\.\s+/g) || []).length;
}

function countWord(text, word) {
  return (text.match(new RegExp(`\\b${word}\\b`, 'g')) || []).length;
}

function isVeryLongComparedWithQuestion(explanation, questionText) {
  return explanation.length > Math.max(350, questionText.length * 3);
}

function normalizeSpace(text) {
  return String(text || '').replace(/\s+/g, ' ').trim();
}

// quizLoader.js
// Fetches the question data from the public/data folder.
// Vite serves public/ as static assets, so /data/... resolves at runtime.
//
// The raw file is generated upstream and may contain questions the app can't
// support (Packet Tracer activities, matching questions, broken exhibits), so
// we sanitize here before handing the pool to the rest of the app.

import { sanitizeQuestions } from '../helpers/sanitizeQuestions';

export async function loadQuestions() {
  const response = await fetch('/data/cleaned_all_questions.json');

  if (!response.ok) {
    throw new Error(
      `Failed to fetch questions (HTTP ${response.status}). ` +
      `Make sure cleaned_all_questions.json is in public/data/.`
    );
  }

  const rawQuestions = await response.json();
  const { questions, removed } = sanitizeQuestions(rawQuestions);

  console.log(
    `[quizLoader] Loaded ${rawQuestions.length} raw questions; ` +
    `removed ${removed.total} ` +
    `(PT ${removed.packetTracer}, matching ${removed.matching}, broken-exhibit ${removed.brokenExhibit}); ` +
    `serving ${questions.length}.`
  );

  return questions;
}

// scoreQuiz.js
// Pure functions for scoring quiz answers. No side effects.

// Checks whether selectedAnswers is the correct answer for a question.
// Works for single-choice and multiple-choice questions.
// Matching questions are not interactively scored — they always return true.
export function checkAnswer(question, selectedAnswers) {
  if (question.question_type === 'matching') {
    // Matching questions are shown read-only in this version.
    return true;
  }

  const correctAnswers = question.correct_answers || [];

  if (correctAnswers.length === 0) {
    return false;
  }

  // To be correct: every correct answer must be selected,
  // and no wrong answers can be selected.
  const allCorrectSelected = correctAnswers.every(answer =>
    selectedAnswers.includes(answer)
  );
  const noWrongSelected = selectedAnswers.every(answer =>
    correctAnswers.includes(answer)
  );

  return allCorrectSelected && noWrongSelected;
}

// Summarises a results array into a score object.
export function calculateScore(results) {
  const total     = results.length;
  const correct   = results.filter(r => r.isCorrect).length;
  const incorrect = total - correct;
  const percentage = total > 0 ? Math.round((correct / total) * 100) : 0;

  return { total, correct, incorrect, percentage };
}

// Returns only the results where the user got the answer wrong.
export function getMissedQuestions(results) {
  return results.filter(r => !r.isCorrect);
}

// Returns results where the question had missing image assets.
export function getImageWarnings(results) {
  return results.filter(r =>
    r.question.assets?.missing_images?.length > 0
  );
}

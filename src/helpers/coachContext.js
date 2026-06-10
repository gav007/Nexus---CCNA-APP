// coachContext.js
// Builds the factual payload the AI coach is allowed to see, straight from
// computed progress stats. No raw storage, no invented numbers — this is the
// single source of truth the model phrases advice around.
//
// Today `progress` comes from localStorage; when a DB account exists later,
// only the loader changes and this builder stays the same.

import { getProgressSummary, getWeakAreas } from './progressStore';

// Conservative trust gate: enough quizzes AND enough breadth before the AI
// is allowed to say anything (decided with the user).
const MIN_QUIZZES = 3;
const MIN_TOPICS = 2;

export function getCoachGate(progress) {
  const summary = getProgressSummary(progress);
  const topicsAttempted = countAttemptedTopics(progress);

  return {
    ready: summary.sessionsCompleted >= MIN_QUIZZES && topicsAttempted >= MIN_TOPICS,
    quizzes: summary.sessionsCompleted,
    minQuizzes: MIN_QUIZZES,
    topicsAttempted,
    minTopics: MIN_TOPICS,
  };
}

export function buildCoachContext(progress, groups = []) {
  const summary = getProgressSummary(progress);

  // Every attempted source, with real accuracy + attempts, weakest first.
  const attempted = getWeakAreas(progress, 50).map(area => ({
    id: area.sourceId,
    topic: cleanTitle(area.moduleTitle || area.sourceId),
    course: area.course || 'CCNA',
    accuracy: area.accuracy,
    attempts: area.attempts,
  }));

  const totalTopics = groups.filter(group => group.source_type !== 'exam').length;

  return {
    averageScore: summary.averageScore,
    quizzes: summary.sessionsCompleted,
    questionsAnswered: summary.totalQuestions,
    topicsAttempted: attempted.length,
    totalTopics,
    attempted,
  };
}

function countAttemptedTopics(progress) {
  const sourceStats = progress?.sourceStats || {};
  return Object.values(sourceStats).filter(stat => (stat.attempts || 0) > 0).length;
}

function cleanTitle(title) {
  return String(title || '').replace(/\s+/g, ' ').trim();
}

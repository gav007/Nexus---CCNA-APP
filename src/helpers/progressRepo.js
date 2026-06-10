// progressRepo.js
// One place the app asks for progress, regardless of where it lives.
//   - Signed out (or Supabase not configured) -> localStorage (unchanged).
//   - Signed in                               -> Supabase (per-user, RLS).
//
// Both paths return the SAME progress shape ({ sessions, sourceStats,
// questionStats }), so every downstream helper (readiness, weak areas, coach
// context) works without change.

import { supabase, isSupabaseConfigured } from './supabaseClient';
import {
  applyQuestionMeta,
  clearProgress as clearLocal,
  deleteLocalSession,
  loadProgress as loadLocal,
  saveQuestionMeta as saveLocalQuestionMeta,
  saveQuizSession as saveLocal,
} from './progressStore';

function usesDb(userId) {
  return Boolean(isSupabaseConfigured && supabase && userId);
}

// ---- Public API ------------------------------------------------------------

export async function loadProgress(userId) {
  if (!usesDb(userId)) return loadLocal();
  return loadFromSupabase(userId);
}

export async function saveSession(userId, group, results, sessionKind = 'module') {
  if (!usesDb(userId)) return saveLocal(group, results, sessionKind);
  await insertSession(userId, group, results, sessionKind);
  return loadFromSupabase(userId);
}

export async function deleteSession(userId, sessionId) {
  if (!usesDb(userId)) return deleteLocalSession(sessionId);
  await supabase.from('quiz_sessions').delete().eq('id', sessionId).eq('user_id', userId);
  return loadFromSupabase(userId);
}

export async function clearAllProgress(userId) {
  if (!usesDb(userId)) return clearLocal();
  // question_attempts cascades from quiz_sessions.
  await supabase.from('quiz_sessions').delete().eq('user_id', userId);
  await supabase.from('question_notes').delete().eq('user_id', userId);
  return loadFromSupabase(userId);
}

export async function updateQuestionMeta(userId, question, meta = {}, context = {}) {
  if (!usesDb(userId)) return saveLocalQuestionMeta(question, meta, context);

  const row = buildQuestionNoteRow(userId, question, meta, context.group);
  const { error } = await supabase
    .from('question_notes')
    .upsert(row, { onConflict: 'user_id,question_id' });

  if (error) {
    console.warn('[progressRepo] Could not sync question note; saving locally:', error.message);
    const local = saveLocalQuestionMeta(question, meta, context);

    try {
      const remote = await loadFromSupabase(userId);
      return mergeProgressQuestionMeta(remote, local.questionStats);
    } catch {
      return local;
    }
  }

  // Once the cloud write succeeds, clear any earlier local-only fallback for
  // this question so stale flags do not override the synced value later.
  saveLocalQuestionMeta(question, { flagged: false, note: '' }, context);
  return loadFromSupabase(userId);
}

// One-time migration of a signed-out user's local history into their account.
export async function importLocalToSupabase(userId) {
  if (!usesDb(userId)) return loadLocal();

  const local = loadLocal();
  for (const session of [...local.sessions].reverse()) {
    await insertSessionRow(userId, session);
  }
  await insertQuestionNotesFromStats(userId, local.questionStats);
  return loadFromSupabase(userId);
}

// ---- Supabase read ---------------------------------------------------------

async function loadFromSupabase(userId) {
  const [{ data: sessionRows }, { data: attemptRows }, noteResult] = await Promise.all([
    supabase
      .from('quiz_sessions')
      .select('*')
      .eq('user_id', userId)
      .order('completed_at', { ascending: false }),
    supabase.from('question_attempts').select('*').eq('user_id', userId),
    supabase.from('question_notes').select('*').eq('user_id', userId),
  ]);

  const attemptsBySession = groupBy(attemptRows || [], row => row.session_id);

  const sessions = (sessionRows || []).map(row => ({
    id: row.id,
    completedAt: row.completed_at,
    sessionKind: row.session_kind,
    course: row.course,
    sourceId: row.source_id,
    module: '',
    moduleTitle: row.module_title,
    sourceType: row.source_type,
    scorePercentage: row.score_percentage,
    totalQuestions: row.total_questions,
    correctCount: row.correct_count,
    incorrectCount: row.incorrect_count,
    questionResults: (attemptsBySession[row.id] || []).map(toQuestionResult),
    missedQuestionIds: (attemptsBySession[row.id] || [])
      .filter(a => !a.is_correct)
      .map(a => a.question_id),
    missedSourceIds: [],
    missedModuleIds: [],
  }));

  const questionStats = {};
  const sourceStats = {};
  for (const attempt of attemptRows || []) {
    accumulate(questionStats, attempt.question_id, attempt);
    accumulate(sourceStats, attempt.source_id, attempt);
  }

  if (noteResult?.error) {
    console.warn('[progressRepo] Could not load synced question notes; using local fallback:', noteResult.error.message);
    mergeQuestionStatsMeta(questionStats, loadLocal().questionStats);
  } else {
    mergeQuestionNotes(questionStats, noteResult?.data || []);
    mergeQuestionStatsMeta(questionStats, loadLocal().questionStats);
  }

  return { version: 1, sessions, questionStats, sourceStats };
}

function toQuestionResult(row) {
  return {
    questionId: row.question_id,
    sourceId: row.source_id,
    course: row.course,
    module: '',
    moduleTitle: row.module_title,
    sourceType: row.source_type,
    questionText: row.question_text || '',
    isCorrect: row.is_correct,
    selectedAnswers: row.selected_answers || [],
    correctAnswers: row.correct_answers || [],
  };
}

function accumulate(stats, key, attempt) {
  const existing = stats[key] || {
    sourceId: attempt.source_id,
    attempts: 0,
    correct: 0,
    incorrect: 0,
    course: attempt.course,
    module: '',
    moduleTitle: attempt.module_title,
    sourceType: attempt.source_type,
    questionText: attempt.question_text || '',
    correctAnswers: attempt.correct_answers || [],
  };

  stats[key] = {
    ...existing,
    sourceId: existing.sourceId || attempt.source_id,
    course: existing.course || attempt.course,
    moduleTitle: existing.moduleTitle || attempt.module_title,
    sourceType: existing.sourceType || attempt.source_type,
    questionText: existing.questionText || attempt.question_text || '',
    correctAnswers: existing.correctAnswers?.length ? existing.correctAnswers : attempt.correct_answers || [],
    attempts: existing.attempts + 1,
    correct: existing.correct + (attempt.is_correct ? 1 : 0),
    incorrect: existing.incorrect + (attempt.is_correct ? 0 : 1),
  };
}

function mergeQuestionNotes(questionStats, noteRows) {
  for (const row of noteRows) {
    const existing = questionStats[row.question_id] || {
      sourceId: row.source_id,
      attempts: 0,
      correct: 0,
      incorrect: 0,
      course: row.course,
      module: '',
      moduleTitle: row.module_title,
      sourceType: row.source_type,
      questionText: row.question_text || '',
      correctAnswers: row.correct_answers || [],
    };

    questionStats[row.question_id] = {
      ...existing,
      sourceId: existing.sourceId || row.source_id,
      course: existing.course || row.course,
      moduleTitle: existing.moduleTitle || row.module_title,
      sourceType: existing.sourceType || row.source_type,
      questionText: existing.questionText || row.question_text || '',
      correctAnswers: existing.correctAnswers?.length ? existing.correctAnswers : row.correct_answers || [],
      flagged: Boolean(row.flagged),
      note: row.note || '',
      noteUpdatedAt: row.updated_at,
    };
  }
}

function mergeProgressQuestionMeta(progress, localQuestionStats = {}) {
  const questionStats = { ...(progress.questionStats || {}) };
  mergeQuestionStatsMeta(questionStats, localQuestionStats);
  return { ...progress, questionStats };
}

function mergeQuestionStatsMeta(questionStats, localQuestionStats = {}) {
  for (const [questionId, stat] of Object.entries(localQuestionStats || {})) {
    if (!stat?.flagged && !stat?.note) continue;

    const existing = questionStats[questionId] || {
      attempts: stat.attempts || 0,
      correct: stat.correct || 0,
      incorrect: stat.incorrect || 0,
      sourceId: stat.sourceId,
      course: stat.course,
      module: stat.module,
      moduleTitle: stat.moduleTitle,
      sourceType: stat.sourceType,
      questionText: stat.questionText || '',
      correctAnswers: stat.correctAnswers || [],
    };

    questionStats[questionId] = {
      ...existing,
      sourceId: existing.sourceId || stat.sourceId,
      course: existing.course || stat.course,
      module: existing.module || stat.module,
      moduleTitle: existing.moduleTitle || stat.moduleTitle,
      sourceType: existing.sourceType || stat.sourceType,
      questionText: existing.questionText || stat.questionText || '',
      correctAnswers: existing.correctAnswers?.length ? existing.correctAnswers : stat.correctAnswers || [],
      flagged: Boolean(stat.flagged),
      note: stat.note || '',
      noteUpdatedAt: stat.noteUpdatedAt,
    };
  }
}

// ---- Supabase write --------------------------------------------------------

async function insertSession(userId, group, results, sessionKind) {
  const total = results.length;
  const correct = results.filter(result => result.isCorrect).length;
  const scorePercentage = total > 0 ? Math.round((correct / total) * 100) : 0;

  const { data: session, error } = await supabase
    .from('quiz_sessions')
    .insert({
      user_id: userId,
      session_kind: sessionKind,
      course: group?.course || 'Mixed',
      source_id: group?.source_id || 'unknown',
      module_title: group?.module_title || 'Mixed challenge',
      source_type: group?.source_type === 'exam' ? 'exam' : group?.source_type || 'module',
      score_percentage: scorePercentage,
      total_questions: total,
      correct_count: correct,
      incorrect_count: total - correct,
    })
    .select('id')
    .single();

  if (error) throw new Error(error.message);

  const attempts = results.map(result => buildAttemptRow(userId, session.id, group, result));
  if (attempts.length > 0) {
    const { error: attemptError } = await supabase.from('question_attempts').insert(attempts);
    if (attemptError) throw new Error(attemptError.message);
  }
}

// Insert an already-summarised local session (used by the import path).
async function insertSessionRow(userId, session) {
  const { data: inserted, error } = await supabase
    .from('quiz_sessions')
    .insert({
      user_id: userId,
      completed_at: session.completedAt,
      session_kind: session.sessionKind || 'module',
      course: session.course,
      source_id: session.sourceId,
      module_title: session.moduleTitle,
      source_type: session.sourceType || 'module',
      score_percentage: session.scorePercentage ?? 0,
      total_questions: session.totalQuestions ?? 0,
      correct_count: session.correctCount ?? 0,
      incorrect_count: session.incorrectCount ?? 0,
    })
    .select('id')
    .single();

  if (error) throw new Error(error.message);

  const attempts = (session.questionResults || []).map(result => ({
    session_id: inserted.id,
    user_id: userId,
    question_id: result.questionId,
    source_id: result.sourceId,
    course: result.course,
    module_title: result.moduleTitle,
    source_type: result.sourceType,
    is_correct: Boolean(result.isCorrect),
    selected_answers: result.selectedAnswers || [],
    correct_answers: result.correctAnswers || [],
    question_text: result.questionText || '',
  }));

  if (attempts.length > 0) {
    await supabase.from('question_attempts').insert(attempts);
  }
}

async function insertQuestionNotesFromStats(userId, questionStats = {}) {
  const rows = Object.entries(questionStats)
    .filter(([, stat]) => stat.flagged || stat.note)
    .map(([questionId, stat]) => buildQuestionNoteRowFromStat(userId, questionId, stat));

  if (rows.length === 0) return;

  const { error } = await supabase
    .from('question_notes')
    .upsert(rows, { onConflict: 'user_id,question_id' });

  if (error) throw new Error(error.message);
}

function buildAttemptRow(userId, sessionId, group, result) {
  const question = result.question || {};
  const sourceId = question.source?.source_id || group?.source_id || 'unknown';

  return {
    session_id: sessionId,
    user_id: userId,
    question_id: getQuestionId(question, sourceId),
    source_id: sourceId,
    course: question.course || group?.course || 'Mixed',
    module_title: question.module_title || group?.module_title || 'Mixed challenge',
    source_type: sourceId.startsWith('checkpoint_') ? 'checkpoint' : group?.source_type || 'module',
    is_correct: Boolean(result.isCorrect),
    selected_answers: result.selectedAnswers || [],
    correct_answers: question.correct_answers || [],
    question_text: cleanText(question.question),
  };
}

function buildQuestionNoteRow(userId, question, meta, group) {
  const sourceId = question?.source?.source_id || group?.source_id || 'unknown';
  const questionId = getQuestionId(question, sourceId);
  const sourceType = sourceId.startsWith('checkpoint_')
    ? 'checkpoint'
    : group?.source_type === 'exam'
      ? 'exam'
      : group?.source_type || 'module';
  const next = applyQuestionMeta({}, meta);

  return {
    user_id: userId,
    question_id: questionId,
    source_id: sourceId,
    course: question?.course || group?.course || 'Mixed',
    module_title: question?.module_title || group?.module_title || 'Mixed challenge',
    source_type: sourceType,
    question_text: cleanText(question?.question),
    correct_answers: question?.correct_answers || [],
    flagged: next.flagged,
    note: next.note,
    updated_at: next.noteUpdatedAt,
  };
}

function buildQuestionNoteRowFromStat(userId, questionId, stat) {
  return {
    user_id: userId,
    question_id: questionId,
    source_id: stat.sourceId || 'unknown',
    course: stat.course || 'Mixed',
    module_title: stat.moduleTitle || 'Mixed challenge',
    source_type: stat.sourceType || 'module',
    question_text: stat.questionText || '',
    correct_answers: stat.correctAnswers || [],
    flagged: Boolean(stat.flagged),
    note: stat.note || '',
    updated_at: stat.noteUpdatedAt || new Date().toISOString(),
  };
}

// ---- small helpers ---------------------------------------------------------

function getQuestionId(question, sourceId) {
  return (
    question.id ||
    question.question_id ||
    question.uid ||
    `${sourceId}:${cleanText(question.question).slice(0, 80)}`
  );
}

function cleanText(text) {
  return (text || '').replace(/\[IMAGE:[^\]]*\]/g, '').trim();
}

function groupBy(rows, keyFn) {
  const out = {};
  for (const row of rows) {
    const key = keyFn(row);
    (out[key] = out[key] || []).push(row);
  }
  return out;
}

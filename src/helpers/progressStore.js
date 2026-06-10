// progressStore.js
// Small localStorage wrapper for Phase 4A progress tracking.
//
// The data stays on this device only. Keeping it in one helper makes the app
// easy to debug later if we move this into Supabase or another database.

import { calculateScore, getMissedQuestions } from './scoreQuiz';

const STORAGE_KEY = 'ccnaMasteryProgress.v1';
const MIN_PERFORMANCE_ATTEMPTS = 3;
const MAX_QUESTION_NOTE_LENGTH = 500;
const EMPTY_PROGRESS = {
  version: 1,
  sessions: [],
  questionStats: {},
  sourceStats: {},
};

export function loadProgress() {
  if (typeof window === 'undefined') return EMPTY_PROGRESS;

  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) return cloneProgress(EMPTY_PROGRESS);

    const parsed = JSON.parse(stored);
    return normalizeProgress(parsed);
  } catch (error) {
    console.warn('[progressStore] Could not read local progress:', error);
    return cloneProgress(EMPTY_PROGRESS);
  }
}

export function saveQuizSession(group, results, sessionKind = 'module') {
  const progress = loadProgress();
  const session = buildSessionSummary(group, results, sessionKind);
  const nextProgress = {
    ...progress,
    sessions: [session, ...progress.sessions],
    questionStats: updateQuestionStats(progress.questionStats, session.questionResults),
    sourceStats: updateSourceStats(progress.sourceStats, session.questionResults),
  };

  saveProgress(nextProgress);
  return nextProgress;
}

export function clearProgress() {
  if (typeof window === 'undefined') return cloneProgress(EMPTY_PROGRESS);

  window.localStorage.removeItem(STORAGE_KEY);
  return cloneProgress(EMPTY_PROGRESS);
}

// Remove one session and rebuild the aggregate stats from what remains, so the
// local "delete a test run" path stays consistent with the rest of the store.
export function deleteLocalSession(sessionId) {
  const progress = loadProgress();
  const sessions = progress.sessions.filter(session => session.id !== sessionId);

  let questionStats = {};
  let sourceStats = {};
  for (const session of sessions) {
    questionStats = updateQuestionStats(questionStats, session.questionResults || []);
    sourceStats = updateSourceStats(sourceStats, session.questionResults || []);
  }

  questionStats = preserveQuestionMeta(questionStats, progress.questionStats);

  const nextProgress = { version: 1, sessions, questionStats, sourceStats };
  saveProgress(nextProgress);
  return nextProgress;
}

export function saveQuestionMeta(question, meta = {}, context = {}) {
  const progress = loadProgress();
  const questionId = getQuestionId(question);
  const existing = progress.questionStats[questionId] || buildEmptyQuestionStat(question, context.group);
  const nextStat = applyQuestionMeta(existing, meta);
  const nextQuestionStats = { ...progress.questionStats };

  if (canDropQuestionStat(nextStat)) {
    delete nextQuestionStats[questionId];
  } else {
    nextQuestionStats[questionId] = nextStat;
  }

  const nextProgress = {
    ...progress,
    questionStats: nextQuestionStats,
  };

  saveProgress(nextProgress);
  return nextProgress;
}

export function getProgressSummary(progress) {
  const safeProgress = normalizeProgress(progress);
  const sessionsCompleted = safeProgress.sessions.length;
  const totalQuestions = safeProgress.sessions.reduce(
    (sum, session) => sum + (session.totalQuestions || 0),
    0
  );
  const correctCount = safeProgress.sessions.reduce(
    (sum, session) => sum + (session.correctCount || 0),
    0
  );
  const missedQuestionIds = new Set();

  for (const session of safeProgress.sessions) {
    for (const questionId of session.missedQuestionIds || []) {
      missedQuestionIds.add(questionId);
    }
  }

  return {
    sessionsCompleted,
    averageScore: totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0,
    missedQuestions: missedQuestionIds.size,
    totalQuestions,
  };
}

// Per-source progress for course module cards. Everything is derived from the
// shared progress shape, so local and signed-in users see the same numbers.
export function getSourceProgressMap(progress) {
  const safeProgress = normalizeProgress(progress);
  const progressBySource = {};

  function getRow(sourceId) {
    if (!progressBySource[sourceId]) {
      progressBySource[sourceId] = {
        sourceId,
        sessionsCompleted: 0,
        questionAttempts: 0,
        uniqueQuestionsAttempted: 0,
        correct: 0,
        averageScore: null,
        sessionQuestions: 0,
        sessionCorrect: 0,
      };
    }

    return progressBySource[sourceId];
  }

  for (const session of safeProgress.sessions) {
    const sourceIds = new Set();

    if (session?.sourceId && session.sourceId !== 'unknown') {
      sourceIds.add(session.sourceId);
    }

    for (const result of session?.questionResults || []) {
      if (result?.sourceId && result.sourceId !== 'unknown') {
        sourceIds.add(result.sourceId);
      }
    }

    for (const sourceId of sourceIds) {
      const row = getRow(sourceId);
      row.sessionsCompleted += 1;

      if (sourceId === session.sourceId) {
        row.sessionQuestions += toSafeNumber(session.totalQuestions);
        row.sessionCorrect += toSafeNumber(session.correctCount);
      }
    }
  }

  for (const [sourceIdKey, stat] of Object.entries(safeProgress.sourceStats)) {
    const sourceId = stat?.sourceId || sourceIdKey;
    if (!sourceId || sourceId === 'unknown') continue;

    const row = getRow(sourceId);
    row.questionAttempts = toSafeNumber(stat?.attempts);
    row.correct = toSafeNumber(stat?.correct);
    row.averageScore = row.questionAttempts > 0
      ? Math.round((row.correct / row.questionAttempts) * 100)
      : null;
  }

  for (const stat of Object.values(safeProgress.questionStats)) {
    if (!stat?.sourceId || toSafeNumber(stat.attempts) <= 0) continue;
    getRow(stat.sourceId).uniqueQuestionsAttempted += 1;
  }

  for (const row of Object.values(progressBySource)) {
    if (row.averageScore === null && row.sessionQuestions > 0) {
      row.averageScore = Math.round((row.sessionCorrect / row.sessionQuestions) * 100);
    }
  }

  return progressBySource;
}

export function getWeakAreas(progress, limit = 3) {
  const safeProgress = normalizeProgress(progress);

  return Object.values(safeProgress.sourceStats)
    .filter(stat => stat.attempts > 0)
    .map(stat => ({
      ...stat,
      accuracy: Math.round((stat.correct / stat.attempts) * 100),
      weaknessScore: stat.incorrect * 100 + (100 - Math.round((stat.correct / stat.attempts) * 100)),
    }))
    .sort((a, b) => b.weaknessScore - a.weaknessScore)
    .slice(0, limit);
}

export function getSourcePerformance(progress, sourceKind, minAttempts = MIN_PERFORMANCE_ATTEMPTS) {
  const safeProgress = normalizeProgress(progress);
  const rows = [];
  let needsMoreDataCount = 0;

  for (const [sourceIdKey, stat] of Object.entries(safeProgress.sourceStats)) {
    const row = buildPerformanceRow(sourceIdKey, stat);
    if (!row || row.kind !== sourceKind) continue;

    if (row.attempts < minAttempts) {
      needsMoreDataCount++;
      continue;
    }

    rows.push(row);
  }

  rows.sort((a, b) => {
    if (a.scorePercent !== b.scorePercent) {
      return a.scorePercent - b.scorePercent;
    }

    return b.attempts - a.attempts;
  });

  return {
    rows,
    needsMoreDataCount,
    minAttempts,
  };
}

export function getWeakestModule(progress) {
  return getSourcePerformance(progress, 'module').rows[0] || null;
}

export function getRecentMissedQuestions(progress, limit = 5) {
  const safeProgress = normalizeProgress(progress);
  const seen = new Set();
  const missed = [];

  for (const session of safeProgress.sessions) {
    for (const result of session.questionResults || []) {
      if (result.isCorrect || seen.has(result.questionId)) continue;

      seen.add(result.questionId);
      missed.push({
        ...result,
        completedAt: session.completedAt,
      });

      if (missed.length >= limit) return missed;
    }
  }

  return missed;
}

export function getFlaggedQuestions(progress, limit = 10) {
  const safeProgress = normalizeProgress(progress);

  return Object.entries(safeProgress.questionStats)
    .map(([questionId, stat]) => ({
      questionId,
      ...stat,
      note: cleanQuestionNote(stat.note),
      flagged: Boolean(stat.flagged),
    }))
    .filter(stat => stat.flagged || stat.note)
    .sort((a, b) => {
      const bTime = Date.parse(b.noteUpdatedAt || '') || 0;
      const aTime = Date.parse(a.noteUpdatedAt || '') || 0;
      return bTime - aTime;
    })
    .slice(0, limit);
}

export function getQuestionsForSource(groups, sourceId) {
  return groups.find(group => group.source_id === sourceId) || null;
}

// Most recent session that still maps to a playable group, so the dashboard
// can offer a "resume where you left off" action.
export function getResumePoint(progress, groups = []) {
  const safeProgress = normalizeProgress(progress);

  for (const session of safeProgress.sessions) {
    const group = getQuestionsForSource(groups, session.sourceId);
    if (group) {
      return {
        group,
        title: session.moduleTitle || group.module_title || 'CCNA module',
        course: session.course || group.course || 'CCNA',
        lastScore: session.scorePercentage ?? null,
        completedAt: session.completedAt,
      };
    }
  }

  return null;
}

// Current + longest run of consecutive calendar days with at least one quiz
// session. The current streak survives until a full day is missed (so studying
// "yesterday" still counts as an active streak today).
export function getStudyStreak(progress) {
  const safeProgress = normalizeProgress(progress);

  const activeDays = new Set();
  for (const session of safeProgress.sessions) {
    const key = toLocalDayKey(session.completedAt);
    if (key) activeDays.add(key);
  }

  if (activeDays.size === 0) {
    return { current: 0, longest: 0, lastActive: null, activeDays: 0 };
  }

  const sortedDays = [...activeDays].sort();
  const dayNumbers = sortedDays.map(dayKeyToNumber);

  let longest = 1;
  let run = 1;
  for (let index = 1; index < dayNumbers.length; index++) {
    run = dayNumbers[index] - dayNumbers[index - 1] === 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
  }

  const todayNumber = dayKeyToNumber(toLocalDayKey(new Date()));
  const lastNumber = dayNumbers[dayNumbers.length - 1];
  const gapFromToday = todayNumber - lastNumber;

  let current = 0;
  if (gapFromToday <= 1) {
    // Walk backwards from the most recent active day while days are consecutive.
    current = 1;
    for (let index = dayNumbers.length - 1; index > 0; index--) {
      if (dayNumbers[index] - dayNumbers[index - 1] === 1) current++;
      else break;
    }
  }

  return {
    current,
    longest,
    lastActive: sortedDays[sortedDays.length - 1],
    activeDays: activeDays.size,
  };
}

// Smallest and largest heatmap windows. New users see ~5 weeks so the grid
// reflects their real history instead of a mostly-empty 17-week wall; the
// window grows toward the cap as study history builds.
const MIN_HEATMAP_WEEKS = 5;
const MAX_HEATMAP_WEEKS = 17;

// How many week-columns to show: enough to span from the first session to today
// (plus a week of breathing room), clamped to [MIN, MAX]. No sessions → MIN.
function resolveHeatmapWeeks(safeProgress) {
  let earliest = null;
  for (const session of safeProgress.sessions) {
    const time = Date.parse(session.completedAt);
    if (Number.isFinite(time) && (earliest === null || time < earliest)) earliest = time;
  }
  if (earliest === null) return MIN_HEATMAP_WEEKS;

  const today = startOfLocalDay(new Date());
  const earliestDay = startOfLocalDay(new Date(earliest));
  const daySpan = Math.floor((today.getTime() - earliestDay.getTime()) / 86400000);
  const weekSpan = Math.ceil((daySpan + 1) / 7) + 1;

  return Math.max(MIN_HEATMAP_WEEKS, Math.min(MAX_HEATMAP_WEEKS, weekSpan));
}

// GitHub-style contribution grid. Returns columns (weeks) of 7 day cells,
// each with a count of quiz sessions and a 0-4 intensity level. Pass a number
// to force a fixed window; 'auto' (default) scales the window to history.
export function getActivityCalendar(progress, weeks = 'auto') {
  const safeProgress = normalizeProgress(progress);
  const resolvedWeeks = weeks === 'auto' ? resolveHeatmapWeeks(safeProgress) : weeks;

  const counts = {};
  for (const session of safeProgress.sessions) {
    const key = toLocalDayKey(session.completedAt);
    if (key) counts[key] = (counts[key] || 0) + 1;
  }

  const today = startOfLocalDay(new Date());
  const totalCells = resolvedWeeks * 7;
  // Align so the final column ends on the current week (grid starts on a Sunday).
  const startOffset = (resolvedWeeks - 1) * 7 + today.getDay();

  const cells = [];
  let maxCount = 0;
  let activeDays = 0;

  for (let index = 0; index < totalCells; index++) {
    const date = addDays(today, index - startOffset);
    if (date.getTime() > today.getTime()) {
      cells.push({ empty: true });
      continue;
    }

    const key = toLocalDayKey(date);
    const count = counts[key] || 0;
    if (count > 0) activeDays++;
    maxCount = Math.max(maxCount, count);

    cells.push({ key, count, level: countToLevel(count), label: formatCellLabel(date, count) });
  }

  const columns = [];
  for (let index = 0; index < cells.length; index += 7) {
    columns.push(cells.slice(index, index + 7));
  }

  return {
    columns,
    weeks: resolvedWeeks,
    maxCount,
    activeDays,
    totalSessions: safeProgress.sessions.length,
  };
}

// Accuracy across the six CCNA exam domains, aggregated from per-source stats.
// Each source maps to exactly one ccna_domain (verified in the dataset), so we
// fold sourceStats into domain buckets using the live groups list.
export function getDomainPerformance(progress, groups = []) {
  const safeProgress = normalizeProgress(progress);

  const sourceToDomain = {};
  for (const group of groups) {
    if (group?.source_id && group?.ccna_domain) {
      sourceToDomain[group.source_id] = group.ccna_domain;
    }
  }

  const buckets = {};
  for (const stat of Object.values(safeProgress.sourceStats)) {
    const domain = sourceToDomain[stat.sourceId];
    if (!domain) continue;

    const bucket = buckets[domain] || { attempts: 0, correct: 0 };
    bucket.attempts += toSafeNumber(stat.attempts);
    bucket.correct += toSafeNumber(stat.correct);
    buckets[domain] = bucket;
  }

  return CCNA_DOMAINS.map(({ domain, short }) => {
    const bucket = buckets[domain] || { attempts: 0, correct: 0 };
    const accuracy = bucket.attempts > 0
      ? Math.round((bucket.correct / bucket.attempts) * 100)
      : null;

    return { domain, short, attempts: bucket.attempts, correct: bucket.correct, accuracy };
  });
}

// Count of quiz sessions completed inside the last 7 days, against a weekly goal.
export function getWeeklyActivity(progress, goal = 7) {
  const safeProgress = normalizeProgress(progress);
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;

  const count = safeProgress.sessions.filter(session => {
    const time = Date.parse(session.completedAt);
    return Number.isFinite(time) && time >= weekAgo;
  }).length;

  return { count, goal };
}

// Exam readiness = average score weighted by how much of the syllabus has been
// attempted. Full coverage returns the raw average; low coverage is dampened
// (floored at half) so a single lucky quiz can't read as "exam ready".
export function getReadiness(progress, groups = []) {
  const summary = getProgressSummary(progress);
  const safeProgress = normalizeProgress(progress);

  const totalSources = countPlayableSources(groups);
  const attemptedSources = Object.values(safeProgress.sourceStats)
    .filter(stat => (stat.attempts || 0) > 0).length;
  const coverage = totalSources > 0 ? Math.min(1, attemptedSources / totalSources) : 0;

  const hasData = summary.sessionsCompleted > 0;
  const percent = hasData
    ? Math.round(summary.averageScore * (0.5 + 0.5 * coverage))
    : 0;

  return {
    percent,
    hasData,
    tone: readinessTone(percent),
    label: readinessLabel(percent, hasData),
    averageScore: summary.averageScore,
    sessionsCompleted: summary.sessionsCompleted,
    coveragePercent: Math.round(coverage * 100),
  };
}

function countPlayableSources(groups) {
  return groups.filter(group => group.source_type !== 'exam').length;
}

function readinessTone(percent) {
  if (percent >= 75) return 'high';
  if (percent >= 50) return 'mid';
  return 'low';
}

function readinessLabel(percent, hasData) {
  if (!hasData) return 'Not started';
  if (percent >= 90) return 'Exam ready';
  if (percent >= 75) return 'On track';
  if (percent >= 50) return 'Building';
  return 'Getting started';
}

function buildPerformanceRow(sourceIdKey, stat) {
  const sourceId = stat?.sourceId || sourceIdKey;

  if (!isNormalModuleSource(sourceId) && !isCheckpointSource(sourceId)) {
    return null;
  }

  const correct = toSafeNumber(stat?.correct);
  const incorrect = toSafeNumber(stat?.incorrect);
  const storedAttempts = toSafeNumber(stat?.attempts);
  const countedAttempts = correct + incorrect;
  const attempts = storedAttempts > 0 ? storedAttempts : countedAttempts;

  if (attempts <= 0) return null;

  return {
    sourceId,
    kind: isCheckpointSource(sourceId) ? 'checkpoint' : 'module',
    course: stat?.course || getCourseFromSourceId(sourceId),
    title: formatSourceTitle(sourceId, stat),
    attempts,
    correct,
    incorrect,
    scorePercent: Math.round((correct / attempts) * 100),
  };
}

function isNormalModuleSource(sourceId) {
  return /^ccna[123]_/.test(sourceId || '');
}

function isCheckpointSource(sourceId) {
  return (sourceId || '').startsWith('checkpoint_');
}

function getCourseFromSourceId(sourceId) {
  const match = (sourceId || '').match(/ccna([123])/i);
  return match ? `CCNA${match[1]}` : 'CCNA';
}

function formatSourceTitle(sourceId, stat) {
  if (isCheckpointSource(sourceId)) {
    return formatCheckpointTitle(sourceId);
  }

  return formatModuleTitle(sourceId, stat);
}

function formatModuleTitle(sourceId, stat) {
  const match = (sourceId || '').match(/^ccna[123]_m0?(\d+)_(.+)$/i);
  const moduleNumber = match?.[1] || stat?.module || '';
  const sourceTitle = match?.[2] ? titleizeSourceSlug(match[2]) : '';
  const title = cleanTitle(stat?.moduleTitle || sourceTitle || 'CCNA module');

  return moduleNumber ? `M${Number(moduleNumber)}: ${title}` : title;
}

function formatCheckpointTitle(sourceId) {
  const match = (sourceId || '').match(/^checkpoint_(?:ccna[123]_)?(?:(m\d+)_m?(\d+)_)?(.+)$/i);
  const firstModule = match?.[1]?.toUpperCase();
  const secondModule = match?.[2] ? `M${match[2]}` : '';
  const moduleRange = firstModule && secondModule ? `${firstModule}-${secondModule}: ` : '';
  const slug = match?.[3] || (sourceId || '').replace(/^checkpoint_/, '');

  return `${moduleRange}${titleizeSourceSlug(slug)} Checkpoint`;
}

function titleizeSourceSlug(slug) {
  return (slug || '')
    .split('_')
    .filter(Boolean)
    .map(formatSourceWord)
    .join(' ')
    .replace(/\bAnd\b/g, 'and')
    .replace(/\bFor\b/g, 'for');
}

function formatSourceWord(word) {
  const lower = word.toLowerCase();
  const replacements = {
    acl: 'ACL',
    acls: 'ACLs',
    byod: 'BYOD',
    dhcp: 'DHCP',
    dhcpv6: 'DHCPv6',
    ethernet: 'Ethernet',
    fhrp: 'FHRP',
    icmp: 'ICMP',
    inter: 'Inter',
    ip: 'IP',
    ipsec: 'IPsec',
    ipv4: 'IPv4',
    ipv6: 'IPv6',
    l2: 'L2',
    nat: 'NAT',
    ospf: 'OSPF',
    ospfv2: 'OSPFv2',
    qos: 'QoS',
    slaac: 'SLAAC',
    stp: 'STP',
    vlan: 'VLAN',
    vlans: 'VLANs',
    vpn: 'VPN',
    wan: 'WAN',
    wlan: 'WLAN',
  };

  return replacements[lower] || lower.charAt(0).toUpperCase() + lower.slice(1);
}

function cleanTitle(title) {
  return (title || '')
    .replace(/\s+/g, ' ')
    .replace(/\bAcl\b/g, 'ACL')
    .replace(/\bAcls\b/g, 'ACLs')
    .replace(/\bDhcp\b/g, 'DHCP')
    .replace(/\bIpv4\b/g, 'IPv4')
    .replace(/\bIpv6\b/g, 'IPv6')
    .replace(/\bNat\b/g, 'NAT')
    .replace(/\bOspfv2\b/g, 'OSPFv2')
    .replace(/\bQos\b/g, 'QoS')
    .replace(/\bVpn\b/g, 'VPN')
    .replace(/\bWan\b/g, 'WAN')
    .replace(/\bWlan\b/g, 'WLAN')
    .trim();
}

function toSafeNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

// The six CCNA 200-301 exam domains, in exam order, with short radar labels.
const CCNA_DOMAINS = [
  { domain: 'Network Fundamentals', short: 'Fundamentals' },
  { domain: 'Network Access', short: 'Access' },
  { domain: 'IP Connectivity', short: 'Connectivity' },
  { domain: 'IP Services', short: 'Services' },
  { domain: 'Security Fundamentals', short: 'Security' },
  { domain: 'Automation and Programmability', short: 'Automation' },
];

// Local-timezone day key (YYYY-MM-DD) so streaks/heatmap match the user's day,
// not UTC.
function toLocalDayKey(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function startOfLocalDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addDays(date, days) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

// Days since epoch — lets us compare day keys as consecutive integers.
function dayKeyToNumber(dayKey) {
  const [year, month, day] = (dayKey || '').split('-').map(Number);
  return Math.round(Date.UTC(year, month - 1, day) / (24 * 60 * 60 * 1000));
}

function countToLevel(count) {
  if (count <= 0) return 0;
  if (count === 1) return 1;
  if (count === 2) return 2;
  if (count === 3) return 3;
  return 4;
}

function formatCellLabel(date, count) {
  const dayKey = toLocalDayKey(date);
  if (count === 0) return `No quizzes on ${dayKey}`;
  return `${count} ${count === 1 ? 'quiz' : 'quizzes'} on ${dayKey}`;
}

function saveProgress(progress) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
}

function buildSessionSummary(group, results, sessionKind) {
  const score = calculateScore(results);
  const missed = getMissedQuestions(results);
  const questionResults = results.map(result => buildQuestionResult(group, result));

  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    completedAt: new Date().toISOString(),
    sessionKind,
    course: group?.course || 'Mixed',
    sourceId: group?.source_id || 'unknown',
    module: group?.module || '',
    moduleTitle: group?.module_title || 'Mixed challenge',
    sourceType: group?.source_type || 'module',
    scorePercentage: score.percentage,
    totalQuestions: score.total,
    correctCount: score.correct,
    incorrectCount: score.incorrect,
    missedQuestionIds: missed.map(result => getQuestionId(result.question)),
    missedSourceIds: [...new Set(missed.map(result => getSourceId(group, result.question)))],
    missedModuleIds: [...new Set(missed.map(result => getModuleId(group, result.question)))],
    questionResults,
  };
}

function buildQuestionResult(group, result) {
  const question = result.question || {};

  return {
    questionId: getQuestionId(question),
    sourceId: getSourceId(group, question),
    course: question.course || group?.course || 'Mixed',
    module: question.module || group?.module || '',
    moduleTitle: question.module_title || group?.module_title || 'Mixed challenge',
    sourceType: getSourceType(group, question),
    questionText: cleanQuestionText(question.question),
    isCorrect: Boolean(result.isCorrect),
    selectedAnswers: result.selectedAnswers || [],
    correctAnswers: question.correct_answers || [],
  };
}

function updateQuestionStats(currentStats, questionResults) {
  const nextStats = { ...currentStats };

  for (const result of questionResults) {
    const existing = nextStats[result.questionId] || {
      attempts: 0,
      correct: 0,
      incorrect: 0,
      sourceId: result.sourceId,
      course: result.course,
      module: result.module,
      moduleTitle: result.moduleTitle,
      sourceType: result.sourceType,
      questionText: result.questionText,
      correctAnswers: result.correctAnswers,
    };

    nextStats[result.questionId] = {
      ...existing,
      sourceId: existing.sourceId || result.sourceId,
      course: existing.course || result.course,
      module: existing.module || result.module,
      moduleTitle: existing.moduleTitle || result.moduleTitle,
      sourceType: existing.sourceType || result.sourceType,
      questionText: existing.questionText || result.questionText,
      correctAnswers: existing.correctAnswers?.length ? existing.correctAnswers : result.correctAnswers,
      attempts: existing.attempts + 1,
      correct: existing.correct + (result.isCorrect ? 1 : 0),
      incorrect: existing.incorrect + (result.isCorrect ? 0 : 1),
    };
  }

  return nextStats;
}

function updateSourceStats(currentStats, questionResults) {
  const nextStats = { ...currentStats };

  for (const result of questionResults) {
    const existing = nextStats[result.sourceId] || {
      sourceId: result.sourceId,
      attempts: 0,
      correct: 0,
      incorrect: 0,
      course: result.course,
      module: result.module,
      moduleTitle: result.moduleTitle,
      sourceType: result.sourceType,
    };

    nextStats[result.sourceId] = {
      ...existing,
      attempts: existing.attempts + 1,
      correct: existing.correct + (result.isCorrect ? 1 : 0),
      incorrect: existing.incorrect + (result.isCorrect ? 0 : 1),
    };
  }

  return nextStats;
}

function normalizeProgress(progress) {
  if (!progress || typeof progress !== 'object') return cloneProgress(EMPTY_PROGRESS);

  return {
    version: 1,
    sessions: Array.isArray(progress.sessions) ? progress.sessions : [],
    questionStats: progress.questionStats || {},
    sourceStats: progress.sourceStats || {},
  };
}

function cloneProgress(progress) {
  return {
    version: progress.version,
    sessions: [...progress.sessions],
    questionStats: { ...progress.questionStats },
    sourceStats: { ...progress.sourceStats },
  };
}

export function getQuestionId(question) {
  if (!question) return 'unknown-question';

  return (
    question.id ||
    question.question_id ||
    question.uid ||
    `${question.source?.source_id || 'unknown'}:${cleanQuestionText(question.question)}`
  );
}

function getSourceId(group, question) {
  return question?.source?.source_id || group?.source_id || 'unknown';
}

function getSourceType(group, question) {
  const sourceId = getSourceId(group, question);
  if (sourceId.startsWith('checkpoint_')) return 'checkpoint';
  return group?.source_type === 'exam' ? 'module' : group?.source_type || 'module';
}

function getModuleId(group, question) {
  return `${question?.course || group?.course || 'Mixed'}:${question?.module || group?.module || ''}`;
}

function cleanQuestionText(text) {
  return (text || '').replace(/\[IMAGE:[^\]]*\]/g, '').trim();
}

function buildEmptyQuestionStat(question, group) {
  return {
    attempts: 0,
    correct: 0,
    incorrect: 0,
    sourceId: getSourceId(group, question),
    course: question?.course || group?.course || 'Mixed',
    module: question?.module || group?.module || '',
    moduleTitle: question?.module_title || group?.module_title || 'Mixed challenge',
    sourceType: getSourceType(group, question),
    questionText: cleanQuestionText(question?.question),
    correctAnswers: question?.correct_answers || [],
  };
}

export function applyQuestionMeta(stat, meta = {}) {
  const hasFlagged = Object.prototype.hasOwnProperty.call(meta, 'flagged');
  const hasNote = Object.prototype.hasOwnProperty.call(meta, 'note');

  return {
    ...stat,
    flagged: hasFlagged ? Boolean(meta.flagged) : Boolean(stat.flagged),
    note: hasNote ? cleanQuestionNote(meta.note) : cleanQuestionNote(stat.note),
    noteUpdatedAt: new Date().toISOString(),
  };
}

function cleanQuestionNote(note) {
  return String(note || '').replace(/\s+/g, ' ').trim().slice(0, MAX_QUESTION_NOTE_LENGTH);
}

function canDropQuestionStat(stat) {
  return (
    toSafeNumber(stat.attempts) === 0
    && toSafeNumber(stat.correct) === 0
    && toSafeNumber(stat.incorrect) === 0
    && !stat.flagged
    && !stat.note
  );
}

function preserveQuestionMeta(nextStats, previousStats) {
  const merged = { ...nextStats };

  for (const [questionId, previous] of Object.entries(previousStats || {})) {
    if (!previous.flagged && !previous.note) continue;

    const existing = merged[questionId] || {
      attempts: 0,
      correct: 0,
      incorrect: 0,
      sourceId: previous.sourceId,
      course: previous.course,
      module: previous.module,
      moduleTitle: previous.moduleTitle,
      sourceType: previous.sourceType,
      questionText: previous.questionText,
      correctAnswers: previous.correctAnswers || [],
    };

    merged[questionId] = {
      ...existing,
      sourceId: existing.sourceId || previous.sourceId,
      course: existing.course || previous.course,
      module: existing.module || previous.module,
      moduleTitle: existing.moduleTitle || previous.moduleTitle,
      sourceType: existing.sourceType || previous.sourceType,
      questionText: existing.questionText || previous.questionText,
      correctAnswers: existing.correctAnswers?.length ? existing.correctAnswers : previous.correctAnswers || [],
      flagged: Boolean(previous.flagged),
      note: cleanQuestionNote(previous.note),
      noteUpdatedAt: previous.noteUpdatedAt,
    };
  }

  return merged;
}

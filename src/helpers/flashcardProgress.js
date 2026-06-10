// flashcardProgress.js
// Local flashcard study tracking with a spaced-repetition scheduler (SM-2).
//
// This stays separate from quiz progress so clearing quiz history doesn't wipe
// flashcard review history. The study queue is driven by SM-2: each card earns
// an easeFactor / interval / repetition count and a nextReviewAt timestamp, so
// cards resurface right as you're about to forget them rather than at random.
//
// SM-2 reference: https://super-memory.com/english/ol/sm2.htm
// The four recall buttons map to SM-2 quality grades:
//   again  -> 1  (lapse: reset, due again this session)
//   hard   -> 3  (correct, hard)
//   good   -> 4  (correct)
//   mastered -> retire the card (kept out of the queue for good)

const STORAGE_KEY = 'ccnaMasteryFlashcards.v1';

const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_EASE = 2.5;
const MIN_EASE = 1.3;

// rating -> SM-2 quality grade. 'mastered' retires the card instead of scheduling.
const RATING_QUALITY = { again: 1, hard: 3, good: 4 };

const EMPTY_PROGRESS = {
  version: 1,
  cardStats: {},
  dailyStats: {},
  recentReviews: [],
};

export function loadFlashcardProgress() {
  if (typeof window === 'undefined') return cloneProgress(EMPTY_PROGRESS);

  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) return cloneProgress(EMPTY_PROGRESS);

    return normalizeProgress(JSON.parse(stored));
  } catch (error) {
    console.warn('[flashcardProgress] Could not read progress:', error);
    return cloneProgress(EMPTY_PROGRESS);
  }
}

export function clearFlashcardProgress() {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(STORAGE_KEY);
  }

  return cloneProgress(EMPTY_PROGRESS);
}

export function saveFlashcardReview(card, rating, context = {}) {
  const progress = loadFlashcardProgress();
  const now = new Date();
  const todayKey = toDateKey(now);
  const existing = progress.cardStats[card.id] || buildEmptyCardStat(card);
  const isMastered = rating === 'mastered';

  // Retiring (mastered) keeps the existing schedule fields untouched; any other
  // rating runs the SM-2 scheduler to compute the next interval.
  const schedule = isMastered
    ? pickScheduleFields(existing)
    : computeSchedule(existing, RATING_QUALITY[rating] ?? RATING_QUALITY.good, now.getTime());

  const nextStat = {
    ...existing,
    seenCount: existing.seenCount + 1,
    againCount: existing.againCount + (rating === 'again' ? 1 : 0),
    hardCount: existing.hardCount + (rating === 'hard' ? 1 : 0),
    goodCount: existing.goodCount + (rating === 'good' ? 1 : 0),
    masteredCount: existing.masteredCount + (isMastered ? 1 : 0),
    lapses: (existing.lapses || 0) + (rating === 'again' ? 1 : 0),
    mastered: existing.mastered || isMastered,
    lastRating: rating,
    lastReviewedAt: now.toISOString(),
    firstSeenAt: existing.firstSeenAt || now.toISOString(),
    category: card.category,
    topic: card.topic,
    deckName: card.deckName,
    ...schedule,
  };

  const today = progress.dailyStats[todayKey] || {
    date: todayKey,
    reviewCount: 0,
    seenCardIds: [],
  };

  const seenToday = new Set(today.seenCardIds);
  seenToday.add(card.id);

  const nextProgress = {
    ...progress,
    cardStats: {
      ...progress.cardStats,
      [card.id]: nextStat,
    },
    dailyStats: {
      ...progress.dailyStats,
      [todayKey]: {
        ...today,
        reviewCount: today.reviewCount + 1,
        seenCardIds: [...seenToday],
      },
    },
    recentReviews: [
      {
        cardId: card.id,
        rating,
        reviewedAt: now.toISOString(),
        category: card.category,
        topic: card.topic,
        deckName: card.deckName,
        sessionLabel: context.sessionLabel || '',
      },
      ...progress.recentReviews,
    ].slice(0, 80),
  };

  saveProgress(nextProgress);
  return nextProgress;
}

// ---- SM-2 scheduler -------------------------------------------------------

// Pure SM-2. Given a card's current schedule and a quality grade, returns the
// next { easeFactor, interval, repetitions, nextReviewAt }. A failing grade
// (< 3) resets the repetition streak and makes the card due immediately.
function computeSchedule(stat, quality, nowMs) {
  let easeFactor = toNumber(stat?.easeFactor, DEFAULT_EASE);
  let interval = toNumber(stat?.interval, 0);
  let repetitions = toNumber(stat?.repetitions, 0);

  if (quality < 3) {
    repetitions = 0;
    interval = 0; // due again now (resurfaces this session)
  } else {
    if (repetitions === 0) interval = 1;
    else if (repetitions === 1) interval = 6;
    else interval = Math.max(1, Math.round(interval * easeFactor));
    repetitions += 1;
  }

  easeFactor = Math.max(
    MIN_EASE,
    easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02))
  );

  return {
    easeFactor: round2(easeFactor),
    interval,
    repetitions,
    nextReviewAt: new Date(nowMs + interval * DAY_MS).toISOString(),
  };
}

// Previews the interval each button would produce for this card, without
// saving — lets the UI label the buttons ("Good  6d") like Anki.
export function previewSchedule(progress, card) {
  const safeProgress = normalizeProgress(progress);
  const stat = safeProgress.cardStats[card.id] || null;
  const now = Date.now();

  return {
    again: humanizeInterval(computeSchedule(stat, RATING_QUALITY.again, now).interval),
    hard: humanizeInterval(computeSchedule(stat, RATING_QUALITY.hard, now).interval),
    good: humanizeInterval(computeSchedule(stat, RATING_QUALITY.good, now).interval),
  };
}

// ---- Summaries & queueing -------------------------------------------------

export function getFlashcardSummary(progress, cards = []) {
  const safeProgress = normalizeProgress(progress);
  const today = safeProgress.dailyStats[toDateKey(new Date())] || {
    reviewCount: 0,
    seenCardIds: [],
  };

  let seen = 0;
  let weak = 0;
  let mastered = 0;
  let due = 0;
  let dueWeak = 0;

  for (const card of cards) {
    const state = getCardStudyState(safeProgress, card);
    if (state.seen) seen++;
    if (state.mastered) mastered++;
    if (state.weak) weak++;
    if (state.due && !state.mastered) due++;
    if (state.weak && state.due && !state.mastered) dueWeak++;
  }

  return {
    total: cards.length,
    seen,
    weak,
    mastered,
    due,
    dueWeak,
    remaining: Math.max(0, cards.length - mastered),
    seenToday: today.seenCardIds.length,
    reviewsToday: today.reviewCount,
  };
}

export function getCardStudyState(progress, card) {
  const safeProgress = normalizeProgress(progress);
  const stat = safeProgress.cardStats[card.id];
  const now = Date.now();

  if (!stat) {
    return {
      seen: false,
      weak: false,
      mastered: false,
      lastRating: null,
      priority: 2,
      due: true,
      dueAtMs: now,
      nextReviewAt: null,
      dueLabel: 'New',
    };
  }

  const weak = !stat.mastered && (stat.againCount > 0 || stat.hardCount > 0);
  const nextReviewAt = stat.nextReviewAt || null;
  const dueAtMs = nextReviewAt ? Date.parse(nextReviewAt) : now;
  const due = !stat.mastered && (!nextReviewAt || dueAtMs <= now);

  return {
    seen: stat.seenCount > 0,
    weak,
    mastered: Boolean(stat.mastered),
    lastRating: stat.lastRating || null,
    priority: getPriority(stat),
    due,
    dueAtMs: Number.isFinite(dueAtMs) ? dueAtMs : now,
    nextReviewAt,
    dueLabel: formatDueLabel(stat, now),
  };
}

// The study queue is now SRS-driven: only cards that are due (or brand new)
// appear, ordered most-overdue first. Cards scheduled for the future are held
// back until their nextReviewAt arrives.
export function buildStudyQueue(cards, progress) {
  const safeProgress = normalizeProgress(progress);

  return cards
    .map(card => ({ card, state: getCardStudyState(safeProgress, card) }))
    .filter(({ state }) => !state.mastered && state.due)
    .sort((a, b) => {
      if (a.state.dueAtMs !== b.state.dueAtMs) {
        return a.state.dueAtMs - b.state.dueAtMs; // most overdue first
      }
      if (a.state.priority !== b.state.priority) {
        return a.state.priority - b.state.priority; // again/hard before fresh
      }
      return compareFlashcardOrder(a.card, b.card);
    })
    .map(({ card }) => card);
}

// Practice mode is deliberate extra repetition. It keeps mastered cards out,
// but it does not hide scheduled cards the way the SRS due queue does.
export function buildPracticeQueue(cards, progress) {
  const safeProgress = normalizeProgress(progress);

  return cards
    .map(card => ({ card, state: getCardStudyState(safeProgress, card) }))
    .filter(({ state }) => !state.mastered)
    .sort((a, b) => {
      if (a.state.due !== b.state.due) return a.state.due ? -1 : 1;
      if (a.state.priority !== b.state.priority) {
        return a.state.priority - b.state.priority;
      }
      if (a.state.dueAtMs !== b.state.dueAtMs) {
        return a.state.dueAtMs - b.state.dueAtMs;
      }
      return compareFlashcardOrder(a.card, b.card);
    })
    .map(({ card }) => card);
}

export function getWeakFlashcards(cards, progress) {
  const safeProgress = normalizeProgress(progress);
  return cards.filter(card => getCardStudyState(safeProgress, card).weak);
}

// ---- Internals ------------------------------------------------------------

function getPriority(stat) {
  if (stat.mastered) return 99;
  if (stat.lastRating === 'again') return 0;
  if (stat.lastRating === 'hard') return 1;
  if (!stat.lastRating) return 2;
  return 3;
}

function pickScheduleFields(stat) {
  return {
    easeFactor: toNumber(stat?.easeFactor, DEFAULT_EASE),
    interval: toNumber(stat?.interval, 0),
    repetitions: toNumber(stat?.repetitions, 0),
    nextReviewAt: stat?.nextReviewAt || null,
  };
}

function formatDueLabel(stat, nowMs) {
  if (stat.mastered) return 'Mastered';

  const nextReviewAt = stat.nextReviewAt || null;
  if (!nextReviewAt) return stat.seenCount > 0 ? 'Due now' : 'New';

  const dueAtMs = Date.parse(nextReviewAt);
  if (!Number.isFinite(dueAtMs) || dueAtMs <= nowMs) return 'Due now';

  return `Due in ${humanizeInterval(Math.ceil((dueAtMs - nowMs) / DAY_MS))}`;
}

function humanizeInterval(days) {
  if (!Number.isFinite(days) || days <= 0) return 'now';
  if (days === 1) return '1 day';
  if (days < 30) return `${days} days`;

  const months = Math.round(days / 30);
  if (months < 12) return months === 1 ? '1 month' : `${months} months`;

  const years = Math.round(days / 365);
  return years === 1 ? '1 year' : `${years} years`;
}

function buildEmptyCardStat(card) {
  return {
    cardId: card.id,
    seenCount: 0,
    againCount: 0,
    hardCount: 0,
    goodCount: 0,
    masteredCount: 0,
    lapses: 0,
    mastered: false,
    lastRating: null,
    firstSeenAt: null,
    lastReviewedAt: null,
    // SM-2 scheduling fields.
    easeFactor: DEFAULT_EASE,
    interval: 0,
    repetitions: 0,
    nextReviewAt: null,
    category: card.category,
    topic: card.topic,
    deckName: card.deckName,
  };
}

function compareFlashcardOrder(a, b) {
  const aDay = getSafeDay(a.day);
  const bDay = getSafeDay(b.day);

  if (aDay !== bDay) return aDay - bDay;

  return buildSortLabel(a).localeCompare(buildSortLabel(b));
}

function getSafeDay(day) {
  const dayNumber = Number(day);
  return Number.isFinite(dayNumber) ? dayNumber : 999;
}

function buildSortLabel(card) {
  return [card.category || '', card.topic || '', card.deckName || '', card.id || ''].join(' ');
}

function normalizeProgress(progress) {
  if (!progress || typeof progress !== 'object') return cloneProgress(EMPTY_PROGRESS);

  return {
    version: 1,
    cardStats: progress.cardStats || {},
    dailyStats: progress.dailyStats || {},
    recentReviews: Array.isArray(progress.recentReviews) ? progress.recentReviews : [],
  };
}

function saveProgress(progress) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
}

function cloneProgress(progress) {
  return {
    version: progress.version,
    cardStats: { ...progress.cardStats },
    dailyStats: { ...progress.dailyStats },
    recentReviews: [...progress.recentReviews],
  };
}

function toDateKey(date) {
  return date.toISOString().slice(0, 10);
}

function toNumber(value, fallback) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function round2(value) {
  return Math.round(value * 100) / 100;
}

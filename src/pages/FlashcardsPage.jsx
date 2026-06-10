// FlashcardsPage.jsx
// Browses and studies the converted Anki CCNA flashcard dataset.

import { useEffect, useMemo, useState } from 'react';
import { ToolIcon } from '../components/IconPlaceholders';
import { loadFlashcards } from '../data/flashcardLoader';
import { ClozeText, canInlineFill, clozeBlankCount } from '../helpers/clozeText';
import {
  buildPracticeQueue,
  buildStudyQueue,
  clearFlashcardProgress,
  getCardStudyState,
  getFlashcardSummary,
  getWeakFlashcards,
  loadFlashcardProgress,
  previewSchedule,
  saveFlashcardReview,
} from '../helpers/flashcardProgress';
import { TechText } from '../helpers/techFormat';

const DOMAIN_DEFINITIONS = [
  {
    key: 'network-fundamentals',
    label: 'Network Fundamentals',
    description: 'Devices, addressing basics, IPv4, IPv6, architecture, and virtualization.',
    categories: ['Network Fundamentals', 'IPv4 Addressing', 'IPv6', 'Architecture & Virtualization'],
  },
  {
    key: 'network-access',
    label: 'Network Access',
    description: 'Switching, VLANs, wireless, and the access layer.',
    categories: ['Switching', 'Wireless'],
  },
  {
    key: 'ip-connectivity',
    label: 'IP Connectivity',
    description: 'Routing, static routes, dynamic routing, OSPF, and FHRPs.',
    categories: ['Routing'],
  },
  {
    key: 'ip-services',
    label: 'IP Services',
    description: 'DNS, DHCP, NAT, NTP, SNMP, Syslog, QoS, FTP, and TFTP.',
    categories: ['IP Services', 'QoS'],
  },
  {
    key: 'security-fundamentals',
    label: 'Security Fundamentals',
    description: 'Security concepts, port security, DHCP snooping, and ARP inspection.',
    categories: ['Security'],
  },
  {
    key: 'automation-programmability',
    label: 'Automation and Programmability',
    description: 'JSON, APIs, SDN, controllers, automation tools, and AI basics.',
    categories: ['Automation'],
  },
];

function FlashcardsPage({ onBackToTools }) {
  const [cards, setCards] = useState([]);
  const [validation, setValidation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [progress, setProgress] = useState(() => loadFlashcardProgress());
  const [mode, setMode] = useState('overview');
  const [activeDomainKey, setActiveDomainKey] = useState(null);
  const [studySession, setStudySession] = useState(null);
  const [studyIndex, setStudyIndex] = useState(0);
  const [isAnswerShown, setIsAnswerShown] = useState(false);

  useEffect(() => {
    loadFlashcards()
      .then(dataset => {
        setCards(dataset.cards);
        setValidation(dataset.validation);
        setLoading(false);
      })
      .catch(err => {
        setError(err.message);
        setLoading(false);
      });
  }, []);

  const domainSummaries = useMemo(
    () => buildDomainSummaries(cards, progress),
    [cards, progress]
  );

  const totalSummary = getFlashcardSummary(progress, cards);
  const activeDomain = domainSummaries.find(domain => domain.key === activeDomainKey) || null;
  const activeTopics = activeDomain ? buildTopicSummaries(activeDomain.cards, progress) : [];
  const currentCard = studySession?.cards[studyIndex] || null;
  const currentIntervals = currentCard ? previewSchedule(progress, currentCard) : null;
  const currentCardState = currentCard ? getCardStudyState(progress, currentCard) : null;

  function openDomain(domainKey) {
    setActiveDomainKey(domainKey);
    setMode('topics');
  }

  function startStudy(sourceCards, label, options = {}) {
    const queue = options.includeScheduled
      ? buildPracticeQueue(sourceCards, progress)
      : buildStudyQueue(sourceCards, progress);
    const skipped = getSkippedCardCounts(sourceCards, queue, progress, options.includeScheduled);

    setStudySession({
      label,
      sourceCount: sourceCards.length,
      cards: queue,
      includeScheduled: Boolean(options.includeScheduled),
      skippedScheduledCount: skipped.scheduled,
      skippedMasteredCount: skipped.mastered,
    });
    setStudyIndex(0);
    setIsAnswerShown(false);
    setMode(queue.length > 0 ? 'study' : 'complete');
  }

  function startDueWeakStudy(sourceCards, label) {
    const weakCards = getWeakFlashcards(sourceCards, progress);
    startStudy(weakCards, `${label} due weak cards`);
  }

  function startWeakPractice(sourceCards, label) {
    const weakCards = getWeakFlashcards(sourceCards, progress);
    startStudy(weakCards, `${label} weak practice`, { includeScheduled: true });
  }

  function handleRating(rating) {
    if (!currentCard) return;

    const nextProgress = saveFlashcardReview(currentCard, rating, {
      sessionLabel: studySession?.label || '',
    });

    setProgress(nextProgress);
    setIsAnswerShown(false);

    // Anki-style: a lapsed card ("Again") comes back later in the same session
    // instead of disappearing until the next day.
    if (rating === 'again') {
      setStudySession(session => ({ ...session, cards: [...session.cards, currentCard] }));
      setStudyIndex(index => index + 1);
      return;
    }

    if (studyIndex >= studySession.cards.length - 1) {
      setMode('complete');
      return;
    }

    setStudyIndex(index => index + 1);
  }

  function handleClearProgress() {
    const shouldClear = window.confirm('Clear local flashcard progress on this device?');
    if (!shouldClear) return;

    setProgress(clearFlashcardProgress());
    setMode('overview');
    setStudySession(null);
  }

  if (loading) {
    return (
      <main className="screen flashcards-screen">
        <section className="loading-card">Loading flashcards...</section>
      </main>
    );
  }

  if (error) {
    return (
      <main className="screen flashcards-screen">
        <button className="back-link" type="button" onClick={onBackToTools}>
          <span className="back-chevron">&lt;</span>
          <span>Tools</span>
        </button>

        <section className="error-card">
          <p>Flashcard data is not ready.</p>
          <p className="error-detail">{error}</p>
        </section>
      </main>
    );
  }

  if (mode === 'study') {
    return (
      <StudyView
        card={currentCard}
        cardState={currentCardState}
        intervals={currentIntervals}
        session={studySession}
        index={studyIndex}
        isAnswerShown={isAnswerShown}
        onBack={() => setMode(activeDomain ? 'topics' : 'overview')}
        onReveal={() => setIsAnswerShown(true)}
        onRate={handleRating}
      />
    );
  }

  if (mode === 'complete') {
    return (
      <CompleteView
        session={studySession}
        activeDomain={activeDomain}
        onBack={() => setMode(activeDomain ? 'topics' : 'overview')}
        onOverview={() => setMode('overview')}
      />
    );
  }

  if (mode === 'topics' && activeDomain) {
    return (
      <main className="screen flashcards-screen">
        <button className="back-link" type="button" onClick={() => setMode('overview')}>
          <span className="back-chevron">&lt;</span>
          <span>Flashcards</span>
        </button>

        <header className="screen-header">
          <h1>{activeDomain.label}</h1>
          <p>{activeDomain.description}</p>
        </header>

        <FlashcardSummaryGrid summary={activeDomain.summary} />

        <section className="flashcard-action-row">
          <button
            className="btn btn-primary"
            type="button"
            onClick={() => startStudy(activeDomain.cards, activeDomain.label)}
            disabled={activeDomain.summary.due === 0}
          >
            {activeDomain.summary.due > 0 ? `Study due (${activeDomain.summary.due})` : 'All caught up'}
          </button>
          <button
            className="btn btn-secondary"
            type="button"
            onClick={() => startDueWeakStudy(activeDomain.cards, activeDomain.label)}
            disabled={activeDomain.summary.dueWeak === 0}
          >
            {activeDomain.summary.dueWeak > 0 ? `Due weak (${activeDomain.summary.dueWeak})` : 'No due weak'}
          </button>
          <button
            className="btn btn-quiet"
            type="button"
            onClick={() => startWeakPractice(activeDomain.cards, activeDomain.label)}
            disabled={activeDomain.summary.weak === 0}
          >
            {activeDomain.summary.weak > 0 ? `Practice weak (${activeDomain.summary.weak})` : 'No weak cards'}
          </button>
        </section>

        <section className="flashcard-topic-list" aria-label={`${activeDomain.label} topics`}>
          {activeTopics.map(topic => (
            <TopicCard
              key={`${topic.category}:${topic.topic}`}
              topic={topic}
              onStart={() => startStudy(topic.cards, topic.topic)}
              onDueWeak={() => startDueWeakStudy(topic.cards, topic.topic)}
              onWeakPractice={() => startWeakPractice(topic.cards, topic.topic)}
            />
          ))}
        </section>
      </main>
    );
  }

  return (
    <main className="screen flashcards-screen">
      <button className="back-link" type="button" onClick={onBackToTools}>
        <span className="back-chevron">&lt;</span>
        <span>Tools</span>
      </button>

      <header className="screen-header">
        <h1>Flashcards</h1>
        <p>Browse the converted Anki cards by CCNA exam domain and drill quick recall.</p>
      </header>

      <section className="flashcard-hero-card">
        <ToolIcon type="flashcards" />
        <div>
          <span className="status-chip">Ready</span>
          <h2>{cards.length.toLocaleString()} cards loaded</h2>
          <p>
            {totalSummary.due} due now · {totalSummary.seenToday} seen today.
            {' '}Weak: {totalSummary.weak}. Mastered: {totalSummary.mastered}.
          </p>
        </div>
      </section>

      <FlashcardSummaryGrid summary={totalSummary} />

      <section className="flashcard-domain-list" aria-label="Flashcard domains">
        {domainSummaries.map(domain => (
          <DomainCard key={domain.key} domain={domain} onOpen={() => openDomain(domain.key)} />
        ))}
      </section>

      <section className="local-data-card">
        <div>
          <span className="status-chip">This device</span>
          <h2>Flashcard progress</h2>
          <p>Spaced-repetition schedule (SM-2) and review history are tracked locally in this browser.</p>
        </div>
        <button
          className="btn btn-quiet"
          type="button"
          onClick={handleClearProgress}
          disabled={totalSummary.seen === 0}
        >
          Clear flashcards
        </button>
      </section>
    </main>
  );
}

function DomainCard({ domain, onOpen }) {
  return (
    <article className="flashcard-domain-card">
      <div>
        <span className="status-chip">{domain.topicCount} topics</span>
        <h2>{domain.label}</h2>
        <p>{domain.description}</p>
      </div>

      <div className="flashcard-mini-stats">
        <span>{domain.summary.due} due</span>
        <span>{domain.summary.weak} weak</span>
        <span>{domain.summary.mastered} mastered</span>
      </div>

      <button className="module-start-button" type="button" onClick={onOpen}>
        Open
        <span aria-hidden="true">-&gt;</span>
      </button>
    </article>
  );
}

function TopicCard({ topic, onStart, onDueWeak, onWeakPractice }) {
  return (
    <article className="flashcard-topic-card">
      <div className="module-card-main">
        <span className="status-chip">{topic.category}</span>
        <h3>{topic.topic}</h3>
        <p>
          {topic.summary.due} due of {topic.cards.length} cards
          {topic.summary.weak > 0 && ` - ${topic.summary.weak} weak`}
          {topic.dayLabel && ` - ${topic.dayLabel}`}
        </p>
      </div>

      <div className="topic-actions">
        <button
          className="btn btn-quiet"
          type="button"
          onClick={onDueWeak}
          disabled={topic.summary.dueWeak === 0}
        >
          Due weak
        </button>
        <button
          className="btn btn-quiet"
          type="button"
          onClick={onWeakPractice}
          disabled={topic.summary.weak === 0}
        >
          Practice weak
        </button>
        <button
          className="module-start-button"
          type="button"
          onClick={onStart}
          disabled={topic.summary.due === 0}
        >
          Study
          <span aria-hidden="true">-&gt;</span>
        </button>
      </div>
    </article>
  );
}

function StudyView({
  card,
  cardState,
  intervals,
  session,
  index,
  isAnswerShown,
  onBack,
  onReveal,
  onRate,
}) {
  if (!card) {
    return (
      <CompleteView
        session={session}
        onBack={onBack}
        onOverview={onBack}
      />
    );
  }

  const progressText = `${index + 1} / ${session.cards.length}`;
  const isCloze = clozeBlankCount(card.question) > 0;
  // A single-blank card fills its sentence inline on reveal, so the separate
  // answer block would just repeat it. Non-cloze + multi-blank cards keep it.
  const showAnswerBlock = !isCloze || !canInlineFill(card.question, card.answer);

  return (
    <main className="screen flashcards-screen flashcard-study-screen">
      <button className="back-link" type="button" onClick={onBack}>
        <span className="back-chevron">&lt;</span>
        <span>{session.label}</span>
      </button>

      <section className="quiz-progress-row">
        <div
          className="progress-track"
          role="progressbar"
          aria-label="Cards reviewed"
          aria-valuenow={index + 1}
          aria-valuemin={0}
          aria-valuemax={session.cards.length}
        >
          <div
            className="progress-fill"
            style={{ transform: `scaleX(${(index + 1) / session.cards.length})` }}
          />
        </div>
        <span>{progressText}</span>
      </section>

      <article className="flashcard-study-card">
        <div className="flashcard-meta-row">
          <span className="status-chip">{card.category}</span>
          {card.day && <span className="status-chip">Day {card.day}</span>}
          {cardState && (
            <span className={`status-chip srs-chip srs-chip--${cardState.seen ? 'due' : 'new'}`}>
              {cardState.seen ? 'Due now' : 'New card'}
            </span>
          )}
        </div>

        <p className="flashcard-topic-line">{card.topic}</p>

        {card.mediaUrls.length > 0 && (
          <div className="flashcard-media-grid">
            {card.mediaUrls.map(url => (
              <img
                key={url}
                src={url}
                alt={`Flashcard media for ${card.answer}`}
                className="flashcard-media"
              />
            ))}
          </div>
        )}

        <div className="flashcard-prompt">
          <span>{isCloze ? 'Fill the blank' : 'Question'}</span>
          <p className="flashcard-question-text">
            <ClozeText question={card.question} answer={card.answer} revealed={isAnswerShown} />
          </p>
        </div>

        {!isAnswerShown && (
          <button className="btn btn-primary btn-wide" type="button" onClick={onReveal}>
            Reveal answer
          </button>
        )}

        {isAnswerShown && (
          <>
            {showAnswerBlock && (
              <div className="flashcard-answer">
                <span>Answer</span>
                <p><TechText text={card.answer} /></p>
              </div>
            )}

            <div className="flashcard-rating-grid" aria-label="Rate recall">
              <RatingButton tone="again" label="Again" hint={intervals?.again} onClick={() => onRate('again')} />
              <RatingButton tone="hard" label="Hard" hint={intervals?.hard} onClick={() => onRate('hard')} />
              <RatingButton tone="good" label="Good" hint={intervals?.good} onClick={() => onRate('good')} />
              <RatingButton tone="mastered" label="Mastered" hint="retire" onClick={() => onRate('mastered')} />
            </div>
          </>
        )}
      </article>
    </main>
  );
}

function RatingButton({ tone, label, hint, onClick }) {
  return (
    <button className={`rating-button ${tone}`} type="button" onClick={onClick}>
      <span className="rating-button__label">{label}</span>
      {hint && <span className="rating-button__hint">{hint}</span>}
    </button>
  );
}

function CompleteView({ session, activeDomain, onBack, onOverview }) {
  const finishedCount = session?.cards?.length || 0;
  const scheduledCount = session?.skippedScheduledCount || 0;
  const masteredCount = session?.skippedMasteredCount || 0;
  const skippedText = buildSkippedText(scheduledCount, masteredCount);

  return (
    <main className="screen flashcards-screen">
      <button className="back-link" type="button" onClick={onBack}>
        <span className="back-chevron">&lt;</span>
        <span>{activeDomain?.label || 'Flashcards'}</span>
      </button>

      <section className="empty-state-card">
        <ToolIcon type="flashcards" />
        <h2>{finishedCount > 0 ? 'Session complete' : 'All caught up'}</h2>
        <p>
          {finishedCount > 0
            ? `You reviewed ${finishedCount} cards from ${session.label}. They're scheduled to come back right before you'd forget them.`
            : session?.includeScheduled
              ? `No practice cards are available in ${session?.label || 'this set'}.`
              : `Nothing in ${session?.label || 'this set'} is due right now. Come back when your scheduled cards are ready.`}
          {skippedText && ` ${skippedText}`}
        </p>
        <button className="btn btn-primary" type="button" onClick={onOverview}>
          Back to flashcards
        </button>
      </section>
    </main>
  );
}

function FlashcardSummaryGrid({ summary }) {
  return (
    <section className="progress-summary-grid compact" aria-label="Flashcard progress summary">
      <SummaryCard label="Due now" value={summary.due} detail="ready to review" />
      <SummaryCard label="Seen today" value={summary.seenToday} detail="unique cards" />
      <SummaryCard label="Weak" value={summary.weak} detail="again/hard" />
    </section>
  );
}

function SummaryCard({ label, value, detail }) {
  return (
    <article className="progress-summary-card">
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{detail}</small>
    </article>
  );
}

function getSkippedCardCounts(sourceCards, queue, progress, includeScheduled = false) {
  const queueIds = new Set(queue.map(card => card.id));
  let scheduled = 0;
  let mastered = 0;

  for (const card of sourceCards) {
    if (queueIds.has(card.id)) continue;

    const state = getCardStudyState(progress, card);
    if (state.mastered) mastered++;
    else if (!includeScheduled && !state.due) scheduled++;
  }

  return { scheduled, mastered };
}

function buildSkippedText(scheduledCount, masteredCount) {
  const parts = [];

  if (scheduledCount > 0) {
    parts.push(`${scheduledCount} scheduled ${plural(scheduledCount, 'card was', 'cards were')} held for later.`);
  }
  if (masteredCount > 0) {
    parts.push(`${masteredCount} mastered ${plural(masteredCount, 'card was', 'cards were')} skipped.`);
  }

  return parts.join(' ');
}

function plural(count, singular, pluralText) {
  return count === 1 ? singular : pluralText;
}

function buildDomainSummaries(cards, progress) {
  return DOMAIN_DEFINITIONS.map(domain => {
    const domainCards = cards.filter(card => domain.categories.includes(card.category));
    const topics = new Set(domainCards.map(card => `${card.category}:${card.topic}`));

    return {
      ...domain,
      cards: domainCards,
      topicCount: topics.size,
      summary: getFlashcardSummary(progress, domainCards),
    };
  });
}

function buildTopicSummaries(cards, progress) {
  const groups = new Map();

  for (const card of cards) {
    const key = `${card.category}:${card.topic}`;
    const existing = groups.get(key) || {
      category: card.category,
      topic: card.topic,
      cards: [],
      days: new Set(),
    };

    existing.cards.push(card);
    if (card.day) existing.days.add(card.day);
    groups.set(key, existing);
  }

  return [...groups.values()]
    .map(group => ({
      ...group,
      summary: getFlashcardSummary(progress, group.cards),
      dayLabel: formatDayLabel([...group.days]),
    }))
    .sort((a, b) => {
      const aDay = getLowestDay(a.days);
      const bDay = getLowestDay(b.days);

      if (aDay !== bDay) return aDay - bDay;
      return a.topic.localeCompare(b.topic);
    });
}

function formatDayLabel(days) {
  const numericDays = days
    .map(day => Number(day))
    .filter(day => Number.isFinite(day))
    .sort((a, b) => a - b);

  if (numericDays.length === 0) return '';
  if (numericDays.length === 1) return `Day ${numericDays[0]}`;

  return `Days ${numericDays[0]}-${numericDays[numericDays.length - 1]}`;
}

function getLowestDay(days) {
  const numericDays = [...days]
    .map(day => Number(day))
    .filter(day => Number.isFinite(day));

  return numericDays.length ? Math.min(...numericDays) : 999;
}

export default FlashcardsPage;

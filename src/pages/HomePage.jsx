// HomePage.jsx
// Exam-dashboard landing screen for CCNA Mastery.
//
// Two states:
//   - New user (no sessions): empty readiness ring + single "start" CTA.
//   - Returning user: readiness score, resume action, weekly momentum,
//     weakest-area drill, and a slim tools strip.

import ReadinessRing from "../components/ReadinessRing";
import CoachCard from "../components/CoachCard";
import { cardFxProps } from "../helpers/cardFx";

function HomePage({
  stats,
  readiness,
  resumePoint,
  weeklyActivity,
  streak,
  weakArea,
  coachContext,
  coachGate,
  onChooseCourse,
  onResume,
  onDrillWeak,
}) {
  const hasData = readiness.hasData;
  const canResume = hasData && Boolean(resumePoint);
  const weekPercent =
    weeklyActivity.goal > 0
      ? Math.min(100, Math.round((weeklyActivity.count / weeklyActivity.goal) * 100))
      : 0;

  const readinessSubtext = hasData
    ? `Based on ${readiness.sessionsCompleted} ${plural(readiness.sessionsCompleted, "quiz", "quizzes")} · ${readiness.coveragePercent}% covered`
    : "Take your first quiz to see your score";

  return (
    <main className="screen home-screen">
      <header className="dash-head dash-head--centered">
        <div className="dash-emblem-shell">
          <img className="dash-emblem" src="/dashboard-icon.png" alt="" />
        </div>
        <p className="eyebrow hero-eyebrow">{hasData ? "Welcome back" : "CCNA exam prep"}</p>
        <h1 className="dash-brand">
          <span className="brand-heading-accent">Nexus</span>
        </h1>
      </header>

      <section className="readiness-hero fx-card" {...cardFxProps}>
        <ReadinessRing
          percent={readiness.percent}
          label={readiness.label}
          tone={readiness.tone}
          hasData={hasData}
          subtext={readinessSubtext}
        />

        <details className="readiness-explainer">
          <summary className="readiness-explainer__summary">
            How is this worked out?
            <span className="readiness-explainer__chevron" aria-hidden="true">
              ▾
            </span>
          </summary>
          <div className="readiness-explainer__body">
            <p>Your readiness score mixes two things:</p>
            <ul className="readiness-explainer__list">
              <li>
                <strong>Your score</strong>: how many questions you get right
                {hasData ? ` (your average is ${readiness.averageScore}%).` : "."}
              </li>
              <li>
                <strong>Your coverage</strong>: how much of the course you've practised
                {hasData ? ` (${readiness.coveragePercent}% of all topics so far).` : "."}
              </li>
            </ul>
            <p>
              When you've only covered a little, the score stays modest even if you answer well. The
              more topics you practise, the closer it climbs to your true average.
            </p>
            {hasData && (
              <p className="readiness-explainer__calc">
                Right now: <strong>{readiness.averageScore}%</strong> average, held back by only{" "}
                <strong>{readiness.coveragePercent}%</strong> coverage ={" "}
                <strong>{readiness.percent}%</strong> ready.
              </p>
            )}
          </div>
        </details>

        <div className="readiness-cta">
          {canResume ? (
            <>
              <p className="readiness-cta__eyebrow">Continue where you left off</p>
              <p className="readiness-cta__title">
                {resumePoint.course} · {resumePoint.title}
              </p>
              <button className="btn btn-primary btn-wide" type="button" onClick={onResume}>
                <span>Resume quiz</span>
                <span className="btn-arrow">-&gt;</span>
              </button>
            </>
          ) : (
            <>
              <p className="readiness-cta__eyebrow">{hasData ? "Keep going" : "Get started"}</p>
              <p className="readiness-cta__title">
                {hasData ? "Pick your next module" : "Drill by module, track your weak spots"}
              </p>
              <button className="btn btn-primary btn-wide" type="button" onClick={onChooseCourse}>
                <span>Start quizzing</span>
                <span className="btn-arrow">-&gt;</span>
              </button>
            </>
          )}
        </div>
      </section>

      <div className="stat-line" aria-label="Question bank summary">
        <span>
          <strong>{formatNumber(stats.totalQuestions)}</strong> questions
        </span>
        <span className="stat-line__dot" aria-hidden="true">
          ·
        </span>
        <span>
          <strong>{stats.totalCourses}</strong> {plural(stats.totalCourses, "course", "courses")}
        </span>
        <span className="stat-line__dot" aria-hidden="true">
          ·
        </span>
        <span>
          <strong>{stats.totalGroups}</strong> topics
        </span>
      </div>

      {hasData && (
        <section className="week-strip fx-card" {...cardFxProps}>
          <div className="week-strip__head">
            <span>This week</span>
            <span className="week-strip__meta">
              {streak?.current > 0 && (
                <span className="week-strip__streak">
                  🔥 {streak.current} day{streak.current === 1 ? "" : "s"}
                </span>
              )}
              <span className="week-strip__count">
                {weeklyActivity.count}/{weeklyActivity.goal} quizzes
              </span>
            </span>
          </div>
          <div
            className="week-bar"
            role="progressbar"
            aria-label="This week's quiz goal"
            aria-valuenow={weeklyActivity.count}
            aria-valuemin={0}
            aria-valuemax={weeklyActivity.goal}
          >
            <div className="week-bar__fill" style={{ transform: `scaleX(${weekPercent / 100})` }} />
          </div>
        </section>
      )}

      {hasData && weakArea && (
        <section className="weak-card fx-card fx-card--orange" {...cardFxProps}>
          <div className="weak-card__copy">
            <p className="eyebrow">Weakest area</p>
            <p className="weak-card__title">
              {weakArea.moduleTitle || weakArea.title || "Recent module"}
            </p>
            <p className="weak-card__sub">
              {weakArea.accuracy}% across {weakArea.attempts}{" "}
              {plural(weakArea.attempts, "question", "questions")}
            </p>
          </div>
          <button className="btn btn-secondary" type="button" onClick={onDrillWeak}>
            Drill 10
          </button>
        </section>
      )}

      <CoachCard context={coachContext} gate={coachGate} />
    </main>
  );
}

function formatNumber(value) {
  return Number(value || 0).toLocaleString();
}

function plural(count, singular, pluralForm) {
  return count === 1 ? singular : pluralForm;
}

export default HomePage;

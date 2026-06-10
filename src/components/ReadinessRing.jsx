// ReadinessRing.jsx
// Circular progress donut for the dashboard's exam-readiness score.
// Colour is driven by the `tone` data attribute so each theme can style it.

const RADIUS = 54;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

function ReadinessRing({ percent = 0, label, tone = 'low', hasData = false, subtext }) {
  const clamped = Math.max(0, Math.min(100, percent));
  const dashOffset = CIRCUMFERENCE * (1 - clamped / 100);

  return (
    <div className="readiness-ring" data-tone={tone} data-empty={!hasData}>
      <svg viewBox="0 0 140 140" className="readiness-ring__svg" aria-hidden="true">
        <circle className="readiness-ring__track" cx="70" cy="70" r={RADIUS} />
        {hasData && (
          <circle
            className="readiness-ring__arc"
            cx="70"
            cy="70"
            r={RADIUS}
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={dashOffset}
          />
        )}
      </svg>

      <div className="readiness-ring__center">
        {hasData ? (
          <>
            <span className="readiness-ring__value">{clamped}%</span>
            <span className="readiness-ring__label">{label}</span>
          </>
        ) : (
          <>
            <span className="readiness-ring__value readiness-ring__value--empty">—</span>
            <span className="readiness-ring__label">{label}</span>
          </>
        )}
      </div>

      {subtext && <span className="readiness-ring__subtext">{subtext}</span>}
    </div>
  );
}

export default ReadinessRing;

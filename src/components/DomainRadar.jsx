// DomainRadar.jsx
// Hand-rolled SVG spider/radar chart of accuracy across the six CCNA exam
// domains. No chart library — just polygon math — so it inherits the app's
// CSS variables and stays crisp at any size. Data comes from
// getDomainPerformance: [{ domain, short, accuracy (0-100|null), attempts }].

import { cardFxProps } from '../helpers/cardFx';

const CENTER = 120;
const RADIUS = 84;
const RINGS = [25, 50, 75, 100];

function DomainRadar({ data }) {
  const axisCount = data.length;
  const hasData = data.some(domain => domain.accuracy != null);

  const angleFor = index => -Math.PI / 2 + index * ((2 * Math.PI) / axisCount);

  const pointFor = (value, index, radius = RADIUS) => {
    const angle = angleFor(index);
    const distance = radius * (clamp(value) / 100);
    return [CENTER + Math.cos(angle) * distance, CENTER + Math.sin(angle) * distance];
  };

  const ringPolygon = ring =>
    data.map((_, index) => pointFor(ring, index, RADIUS).join(',')).join(' ');

  const dataPolygon = data
    .map((domain, index) => pointFor(domain.accuracy || 0, index).join(','))
    .join(' ');

  return (
    <section className="radar-card fx-card" {...cardFxProps}>
      <div className="section-header-row">
        <div>
          <h2>Domain coverage</h2>
          <p>Accuracy across the six CCNA exam domains.</p>
        </div>
      </div>

      <div className="radar-wrap">
        <svg className="radar" viewBox="-36 -18 312 276" role="img" aria-label="Accuracy by CCNA exam domain">
          {RINGS.map(ring => (
            <polygon key={ring} className="radar-ring" points={ringPolygon(ring)} />
          ))}

          {data.map((domain, index) => {
            const [x, y] = pointFor(100, index);
            return <line key={domain.domain} className="radar-axis" x1={CENTER} y1={CENTER} x2={x} y2={y} />;
          })}

          {hasData && <polygon className="radar-area" points={dataPolygon} />}

          {data.map((domain, index) => {
            if (domain.accuracy == null) return null;
            const [x, y] = pointFor(domain.accuracy, index);
            return <circle key={domain.domain} className="radar-dot" cx={x} cy={y} r="3" />;
          })}

          {data.map((domain, index) => {
            const [x, y] = pointFor(100, index, RADIUS + 16);
            return (
              <text
                key={domain.domain}
                className="radar-label"
                x={x}
                y={y}
                textAnchor={anchorFor(angleFor(index))}
                dominantBaseline={baselineFor(angleFor(index))}
              >
                {domain.short}
              </text>
            );
          })}
        </svg>
      </div>

      <ul className="radar-legend">
        {data.map(domain => (
          <li key={domain.domain}>
            <span className="radar-legend__name">{domain.short}</span>
            <span className={`radar-legend__value ${scoreTone(domain.accuracy)}`}>
              {domain.accuracy == null ? '—' : `${domain.accuracy}%`}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function clamp(value) {
  return Math.max(0, Math.min(100, Number(value) || 0));
}

function anchorFor(angle) {
  const cos = Math.cos(angle);
  if (cos > 0.2) return 'start';
  if (cos < -0.2) return 'end';
  return 'middle';
}

function baselineFor(angle) {
  const sin = Math.sin(angle);
  if (sin > 0.2) return 'hanging';
  if (sin < -0.2) return 'auto';
  return 'middle';
}

function scoreTone(accuracy) {
  if (accuracy == null) return 'is-empty';
  if (accuracy < 50) return 'weak';
  if (accuracy < 75) return 'steady';
  return 'strong';
}

export default DomainRadar;

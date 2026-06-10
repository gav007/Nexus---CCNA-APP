// ActivityHeatmap.jsx
// GitHub-style contribution calendar of quiz activity. Pure CSS grid — the
// data (columns of day cells with a 0-4 intensity level) comes from
// getActivityCalendar in progressStore.

import { cardFxProps } from '../helpers/cardFx';

const LEGEND_LEVELS = [0, 1, 2, 3, 4];

function ActivityHeatmap({ calendar }) {
  const { columns, activeDays, totalSessions } = calendar;

  return (
    <section className="heatmap-card fx-card" {...cardFxProps}>
      <div className="section-header-row">
        <div>
          <h2>Study activity</h2>
          <p>
            {totalSessions} {totalSessions === 1 ? 'quiz' : 'quizzes'} across {activeDays}{' '}
            active {activeDays === 1 ? 'day' : 'days'}
          </p>
        </div>
        <span className="status-chip">{calendar.weeks} weeks</span>
      </div>

      <div className="heatmap-scroll">
        <div className="heatmap-grid" role="img" aria-label={`Quiz activity over the last ${calendar.weeks} weeks`}>
          {columns.map((week, weekIndex) => (
            <div className="heatmap-col" key={weekIndex}>
              {week.map((cell, dayIndex) => (
                <span
                  key={dayIndex}
                  className={`heatmap-cell ${cell.empty ? 'is-empty' : `level-${cell.level}`}`}
                  title={cell.empty ? undefined : cell.label}
                />
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="heatmap-legend">
        <span>Less</span>
        {LEGEND_LEVELS.map(level => (
          <span key={level} className={`heatmap-cell level-${level}`} aria-hidden="true" />
        ))}
        <span>More</span>
      </div>
    </section>
  );
}

export default ActivityHeatmap;

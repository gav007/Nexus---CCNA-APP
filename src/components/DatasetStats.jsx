// DatasetStats.jsx
// Quiet metadata row used on dashboard and course screens.

function DatasetStats({ stats }) {
  return (
    <p className="dataset-line" aria-label="Dataset summary">
      <strong className="dataset-value">{stats.totalQuestions.toLocaleString()}</strong> questions
      <span className="dataset-line__sep" aria-hidden="true">·</span>
      <strong className="dataset-value">{stats.totalGroups.toLocaleString()}</strong> groups
      <span className="dataset-line__sep" aria-hidden="true">·</span>
      <strong className="dataset-value">{stats.totalExhibits.toLocaleString()}</strong> exhibits
    </p>
  );
}

export default DatasetStats;

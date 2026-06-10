// QuizGroupCard.jsx
// One card on the home page per quiz group (module or checkpoint).
// Shows title, metadata badges, and a Start Quiz button.

function QuizGroupCard({ group, onStartQuiz }) {
  const typeLabel = group.source_type === 'checkpoint' ? 'Checkpoint Exam' : 'Module';

  return (
    <div className="quiz-group-card">
      <h3>{group.module_title || group.source_id}</h3>

      <div className="quiz-group-meta">
        <span className="meta-badge">{group.course}</span>
        <span className="meta-badge">Module {group.module}</span>
        <span className="meta-badge">{typeLabel}</span>
        <span className="meta-badge">{group.questions.length} questions</span>
        {group.image_question_count > 0 && (
          <span className="meta-badge has-images">
            {group.image_question_count} with images
          </span>
        )}
      </div>

      <button
        className="btn btn-primary"
        onClick={() => onStartQuiz(group)}
      >
        Start Quiz
      </button>
    </div>
  );
}

export default QuizGroupCard;

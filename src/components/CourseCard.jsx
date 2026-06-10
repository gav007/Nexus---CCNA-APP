// CourseCard.jsx
// Renders a labelled section for one course (e.g. CCNA2, CCNA3).
// Contains one QuizGroupCard for each quiz group in that course.

import QuizGroupCard from './QuizGroupCard';

function CourseCard({ courseName, groups, onStartQuiz }) {
  return (
    <div className="course-section">
      <div className="course-title">{courseName}</div>

      {groups.map(group => (
        <QuizGroupCard
          key={group.source_id}
          group={group}
          onStartQuiz={onStartQuiz}
        />
      ))}
    </div>
  );
}

export default CourseCard;

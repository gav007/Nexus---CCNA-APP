// CourseSelectPage.jsx
// Lets the student choose CCNA 1, 2, or 3 before drilling modules.

import DatasetStats from '../components/DatasetStats';
import { CourseIcon } from '../components/IconPlaceholders';
import { cardFxProps } from '../helpers/cardFx';

function CourseSelectPage({ stats, courses, onBack, onChooseCourse }) {
  return (
    <main className="screen course-select-screen">
      <button className="back-link" type="button" onClick={onBack}>
        <span className="back-chevron">&lt;</span>
        <span>Back</span>
      </button>

      <header className="screen-header">
        <h1>Choose Course</h1>
        <p>Pick a course to start drilling by module.</p>
      </header>

      <DatasetStats stats={stats} />

      <section className="course-card-list" aria-label="Available courses">
        {courses.map(course => (
          <button
            key={course.name}
            className="course-select-card fx-card"
            type="button"
            onClick={() => onChooseCourse(course.name)}
            {...cardFxProps}
          >
            <div className="course-icon-panel">
              <CourseIcon courseName={course.name} />
            </div>

            <div className="course-select-copy">
              <h2>{course.label}</h2>
              <p>{course.description}</p>
              <div className="course-meta-line">
                <span>{course.moduleCount} modules{course.checkpointCount > 0 ? ' + checkpoints' : ''}</span>
              </div>
            </div>

            <span className="course-action">
              View modules
              <span aria-hidden="true">-&gt;</span>
            </span>
          </button>
        ))}
      </section>
    </main>
  );
}

export default CourseSelectPage;

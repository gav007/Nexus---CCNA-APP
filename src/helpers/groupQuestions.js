// groupQuestions.js
// Organises the flat question array into quiz groups and course buckets.
//
// Each question has a source.source_id field that identifies which module
// or checkpoint it came from. We use that as the group key.

// Groups questions by source_id. Returns an array of group objects.
export function groupQuestions(questions) {
  const groupMap = {};

  for (const question of questions) {
    const sourceId = question.source?.source_id || 'unknown';

    if (!groupMap[sourceId]) {
      groupMap[sourceId] = {
        source_id:          sourceId,
        course:             question.course       || '',
        module:             question.module       || '',
        module_title:       question.module_title || '',
        ccna_domain:        question.ccna_domain  || '',
        source_type:        detectSourceType(sourceId),
        questions:          [],
        image_question_count: 0,
      };
    }

    groupMap[sourceId].questions.push(question);

    if (question.assets?.has_images) {
      groupMap[sourceId].image_question_count++;
    }
  }

  const groups = Object.values(groupMap);
  console.log(`[groupQuestions] Created ${groups.length} quiz groups`);
  return groups;
}

// Groups quiz groups by course name. Used by HomePage to render sections.
// Returns an object like: { 'CCNA2': [...groups], 'CCNA3': [...groups] }
export function groupByCourse(groups) {
  const courseMap = {};

  for (const group of groups) {
    const course = group.course || 'Unknown Course';

    if (!courseMap[course]) {
      courseMap[course] = [];
    }

    courseMap[course].push(group);
  }

  return courseMap;
}

// Returns 'checkpoint' for checkpoint source IDs, otherwise 'module'.
function detectSourceType(sourceId) {
  return sourceId.startsWith('checkpoint_') ? 'checkpoint' : 'module';
}

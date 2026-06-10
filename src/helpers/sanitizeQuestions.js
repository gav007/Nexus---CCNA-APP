// sanitizeQuestions.js
// Runtime cleanup layer for the question pool.
//
// cleaned_all_questions.json is generated upstream and must not be hand-edited
// (it gets regenerated). So we filter the unwanted questions here, in the
// pipeline, where the rules survive a regenerate and stay in one auditable
// place. Everything downstream (counts, groups, coverage) derives from the
// output of this function, so removing a question updates the whole app.
//
// We drop three kinds of question:
//   1. Packet Tracer activities  — require the PT desktop app we don't embed.
//   2. Matching questions        — removed by product decision.
//   3. Broken exhibit questions  — reference a diagram/topology that has no
//      image asset AND isn't described in the question text, so it's
//      unanswerable. Questions that embed their "exhibit" as text (routing
//      tables, CLI output) are KEPT — they're self-contained.

import { sourceHasAssets } from './imagePaths';

// "PT Activity / Open the PT Activity / .pka" — unambiguous Packet Tracer markers.
const PACKET_TRACER = /packet tracer|\bpt activity\b|\.pka\b|open the (pt|packet)|launch (pt|packet tracer)/i;

// Explicit pointers to a graphic that should accompany the question.
const EXHIBIT_REFERENCE = /refer to the exhibit|view the exhibit|based on the exhibit|in the exhibit|shown in the exhibit|the exhibit (shows|displays|above|below)/i;

// CLI / routing-table / config markers. When the question body is long AND
// contains these, the "exhibit" is embedded as text and the question is
// answerable — so we keep it.
const EMBEDDED_EXHIBIT = /\b(via|is directly connected|GigabitEthernet|FastEthernet|Serial\d|\[\d+\/\d+\]|config-if|config\)#|Router[#>]|R\d[#>]|Switch[#>])\b/;

const IMAGE_TAG = /\[IMAGE:[^\]]*\]/g;

function cleanText(text) {
  return String(text || '').replace(IMAGE_TAG, '').replace(/\s+/g, ' ').trim();
}

function questionAndChoices(question) {
  const choices = (question.choices || []).map(choice => choice.text).join(' ');
  return `${cleanText(question.question)} ${choices}`;
}

// A question is answerable from an image when its source folder is mapped and
// at least one image actually extracted locally.
function hasUsableImage(question) {
  const assets = question.assets;
  if (!assets || !assets.has_images || !Array.isArray(assets.images)) return false;
  if (!sourceHasAssets(question.source?.source_id)) return false;
  return assets.images.some(image => image.found_locally !== false && image.filename);
}

export function isPacketTracerQuestion(question) {
  return PACKET_TRACER.test(questionAndChoices(question));
}

export function isMatchingQuestion(question) {
  return question.question_type === 'matching';
}

export function isBrokenExhibitQuestion(question) {
  if (hasUsableImage(question)) return false;

  const body = cleanText(question.question);
  if (!EXHIBIT_REFERENCE.test(body)) return false;

  // Self-contained: a long body carrying CLI/table data is answerable — keep it.
  if (EMBEDDED_EXHIBIT.test(body) && body.length > 240) return false;

  return true;
}

// Returns { questions, removed: { packetTracer, matching, brokenExhibit, total } }.
export function sanitizeQuestions(questions) {
  const removed = { packetTracer: 0, matching: 0, brokenExhibit: 0, total: 0 };

  const kept = (questions || []).filter(question => {
    // Order matters only for the per-reason counts; a question removed for
    // being a matching question is counted there, not double-counted.
    if (isPacketTracerQuestion(question)) {
      removed.packetTracer++;
      removed.total++;
      return false;
    }
    if (isMatchingQuestion(question)) {
      removed.matching++;
      removed.total++;
      return false;
    }
    if (isBrokenExhibitQuestion(question)) {
      removed.brokenExhibit++;
      removed.total++;
      return false;
    }
    return true;
  });

  return { questions: kept, removed };
}

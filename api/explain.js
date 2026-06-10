// api/explain.js
// Serverless endpoint for the per-question "Break it down" button.
//
// Receives one question, its options, the correct answer, and what the student
// chose. Returns one tight, answer-led explanation plus the older fields the
// frontend used before this rewrite.

import { GoogleGenAI } from '@google/genai';

const MODEL = 'gemini-3.1-flash-lite';

const SYSTEM_INSTRUCTION = `You rewrite explanation text for a Cisco CCNA exam study app, one question at a time.

The correct_answers field is ground truth. Trust it even if the existing explanation disagrees.

Write exactly three parts as one flowing plain-text explanation:
Part 1: one sentence naming the correct answer or answers and the core reason.
Part 2: one short sentence per wrong option explaining what that option actually means or why it does not fit.
Part 3: one memorable grounded hook that helps the concept stick.

Rules:
1. Total length is 4 to 6 sentences. If there are too many wrong options, group the least important wrong options briefly while staying accurate.
2. No headers, bullets, markdown, greetings, emojis, or praise.
3. For multiple_choice, name all correct answers and explain what they share.
4. For matching, explain the correct order or pairing and what goes wrong if the sequence is mixed up.
5. For image questions, use image_description details such as interface names, IP addresses, commands, or topology. If the image description is missing or too vague to explain safely, append [NEEDS_REVIEW].
6. Ignore unrelated Cisco boilerplate in existing_explanation.
7. Use plain English. Define jargon only when it is needed.
8. Accuracy beats cleverness. Do not invent Cisco behavior.

Return ONLY a JSON object with this exact shape:
{"id": string, "explanation": string}`;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GEMINI_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'Explainer is not configured.' });
  }

  const payload = req.body || {};
  const question = stringValue(payload.question);
  if (!question) {
    return res.status(400).json({ error: 'No question provided.' });
  }

  const facts = buildQuestionFacts(payload, question);

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: `QUESTION DATA:\n${JSON.stringify(facts)}`,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        temperature: 0.35,
      },
    });

    const data = parseJson(response.text);
    if (!data) {
      return res.status(502).json({ error: 'Explainer gave an unexpected response.' });
    }

    const explanation = clampText(singleLine(data.explanation), 900);
    if (!explanation) {
      return res.status(502).json({ error: 'Explainer gave an unexpected response.' });
    }

    return res.status(200).json({
      id: clampText(stringValue(data.id) || facts.id, 120),
      explanation,
      // Kept for older cached UI paths. Newer UI renders explanation first.
      plainTerms: explanation,
      acronyms: '',
      spotNextTime: '',
    });
  } catch (error) {
    return res.status(502).json({ error: 'Explainer is unavailable right now.' });
  }
}

function buildQuestionFacts(payload, question) {
  const correctAnswers = toStringArray(payload.correctAnswers);
  const choices = toStringArray(payload.choices).slice(0, 12);
  const providedWrongAnswers = toStringArray(payload.wrongAnswers);
  const wrongAnswers = providedWrongAnswers.length > 0
    ? providedWrongAnswers
    : choices.filter(choice => !correctAnswers.includes(choice));

  return {
    id: stringValue(payload.id) || 'unknown-question',
    question,
    question_type: stringValue(payload.questionType || payload.question_type) || 'single_choice',
    correct_answers: correctAnswers,
    wrong_answers: wrongAnswers.slice(0, 8),
    module_title: stringValue(payload.moduleTitle || payload.module_title),
    ccna_domain: stringValue(payload.ccnaDomain || payload.ccna_domain),
    has_image: Boolean(payload.hasImage || payload.has_image),
    image_description: stringValue(payload.imageDescription || payload.image_description) || null,
    existing_explanation: stringValue(payload.existingExplanation || payload.existing_explanation),
    student_answers: toStringArray(payload.selectedAnswers),
    student_was_correct: Boolean(payload.isCorrect),
  };
}

function parseJson(text) {
  if (typeof text !== 'string') return null;
  try {
    return JSON.parse(text);
  } catch {
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      return JSON.parse(match[0]);
    } catch {
      return null;
    }
  }
}

function clampText(value, max) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  return trimmed.length > max ? `${trimmed.slice(0, max - 3)}...` : trimmed;
}

function singleLine(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function stringValue(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function toStringArray(value) {
  if (!Array.isArray(value)) return [];
  return value
    .map(item => String(item || '').trim())
    .filter(Boolean);
}

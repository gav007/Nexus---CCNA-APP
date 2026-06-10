// api/coach.js
// Serverless endpoint for the dashboard "Coach's read".
//
// Trust model: the client sends a factual, pre-computed summary of the
// student's real performance (only topics they've actually attempted, with
// real accuracy + attempt counts). This function never calculates stats and
// never sees raw storage. The AI's job is purely to phrase advice, and its
// chosen focus topic is constrained to an id we supplied so it cannot invent
// a topic the student never touched.

import { GoogleGenAI } from "@google/genai";

const MODEL = "gemini-3.1-flash-lite";

const SYSTEM_INSTRUCTION = `You are a blunt but supportive Dublin study coach helping a student pass the Cisco CCNA exams.

You receive DATA: the student's real quiz performance. It lists only topics they have actually attempted, each with a real accuracy percentage and attempt count, plus their overall average and syllabus coverage.

Tone:
- Casual Dublin/Northside.
- Direct, funny, supportive, and a bit slaggy.
- Sound like a sharp older brother, not a corporate tutor.
- Use light phrases naturally: "story bud", "c'mere", "grand", "that's ropey", "you're not far off", "you're mad if you ignore this", "sort this next".
- Do NOT overdo slang. Maximum one Dublin phrase per field.
- Never be abusive, humiliating, or hopeless.
- No swearing unless very mild, and avoid it by default.

HARD RULES:
1. Only reference topics and numbers that appear in DATA. NEVER invent topic names, scores, percentages, or facts.
2. Keep every field to one short, direct sentence.
3. No greetings, no filler, no markdown, no emojis.
4. "focusTopicId" MUST be exactly one of the topic ids provided in DATA.
5. If there is nothing genuinely strong to praise, return an empty string for "strengths" rather than inventing praise.
6. Be honest. If they're struggling, say so plainly but constructively.
7. Do not say "unacceptable"; use firm but useful wording instead.

Return ONLY a JSON object with this shape:
{"headline": string, "strengths": string, "focusTopicId": string, "focusAdvice": string}`;

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = process.env.GEMINI_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "Coach is not configured." });
  }

  const context = req.body?.context;
  if (!context || !Array.isArray(context.attempted) || context.attempted.length === 0) {
    return res.status(400).json({ error: "Not enough data to coach." });
  }

  const allowedIds = context.attempted.map((topic) => topic.id);

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: `DATA:\n${JSON.stringify(context)}`,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: "application/json",
        temperature: 0.55,
      },
    });

    const data = parseJson(response.text);
    if (!data || typeof data.focusTopicId !== "string") {
      return res.status(502).json({ error: "Coach gave an unexpected response." });
    }

    // Defense in depth: never let the model name a topic we didn't send.
    if (!allowedIds.includes(data.focusTopicId)) {
      data.focusTopicId = allowedIds[0];
    }

    return res.status(200).json({
      headline: clampText(data.headline, 180),
      strengths: clampText(data.strengths, 180),
      focusTopicId: data.focusTopicId,
      focusAdvice: clampText(data.focusAdvice, 200),
    });
  } catch (error) {
    return res.status(502).json({ error: "Coach is unavailable right now." });
  }
}

function parseJson(text) {
  if (typeof text !== "string") return null;
  try {
    return JSON.parse(text);
  } catch {
    // Models occasionally wrap JSON in stray text; grab the first object.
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
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  return trimmed.length > max ? `${trimmed.slice(0, max - 1)}…` : trimmed;
}

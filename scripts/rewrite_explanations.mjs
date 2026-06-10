#!/usr/bin/env node

import fs from 'node:fs/promises';
import path from 'node:path';

const DEFAULT_INPUT = 'public/data/cleaned_all_questions.json';
const DEFAULT_PROGRESS = 'scripts/.cache/explanation_rewrite_progress_2026-06-04.jsonl';
const DEFAULT_FAILURES = 'scripts/.cache/explanation_rewrite_failures_2026-06-04.jsonl';
const DEFAULT_BACKUP = 'public/data/cleaned_all_questions.backup_before_explainer_rewrite_2026-06-04.json';
const DEFAULT_MODEL = 'gemini-3.1-flash-lite';

const SYSTEM_INSTRUCTION = `You are rewriting explanation text for a CCNA exam study app used by networking students.
The existing explanations were written by Cisco and are often poor: they restate the question or cover multiple unrelated questions in one block.
Rewrite the explanation for one specific question at a time so the concept is easier to remember.

Format rules:
Part 1 is exactly one sentence: state the correct answer and the core reason it is correct.
Part 2 is exactly one short sentence per wrong option: explain why each wrong option does not fit, and name what it actually does instead.
Part 3 is exactly one memorable sentence that connects the concept to a real, practical, or logical hook.
Total length must be 4 to 6 sentences.
Use plain sentences only: no headers, no bullets, no markdown, no greetings, and no praise.

Question rules:
For multiple_choice questions, name all correct answers and explain what they have in common.
For matching questions, explain the correct order or pairing and what goes wrong if the sequence is mixed up.
For image questions, use image_description details such as interface names, IP addresses, commands, or topology.
If an image question cannot be explained safely because the image description is missing or too vague, append [NEEDS_REVIEW] at the end.
The correct_answers field is ground truth. If the existing explanation disagrees, trust correct_answers.
Ignore unrelated numbered Cisco boilerplate in existing_explanation.
Never invent Cisco behavior. If a detail is uncertain, keep the explanation conservative and factual.
Write like a knowledgeable friend explaining it to a CCNA student.

Return only a JSON object with two fields:
{"id":"same ID you received","explanation":"single-line rewritten explanation"}`;

const SLEEP_BETWEEN_CALLS_MS = 250;

async function main() {
  const options = parseArgs(process.argv.slice(2));

  if (options.help) {
    printUsage();
    return;
  }

  await loadDotEnv(path.resolve('.env.local'));

  const inputPath = path.resolve(options.input || DEFAULT_INPUT);
  const outputPath = path.resolve(options.output || inputPath);
  const progressPath = path.resolve(options.progress || DEFAULT_PROGRESS);
  const failuresPath = path.resolve(options.failures || DEFAULT_FAILURES);
  const backupPath = path.resolve(options.backup || DEFAULT_BACKUP);
  const provider = options.provider || 'none';
  const apply = Boolean(options.apply);
  const resume = options.resume !== false;
  const limit = toPositiveInt(options.limit);
  const offset = toNonNegativeInt(options.offset) || 0;
  const onlyIds = parseIdList(options.onlyId || options.onlyIds);
  const delayMs = toNonNegativeInt(options.delayMs) ?? SLEEP_BETWEEN_CALLS_MS;
  const pendingLimit = toPositiveInt(options.pendingLimit);
  const maxRetries = toNonNegativeInt(options.maxRetries) ?? 3;
  const concurrency = Math.max(1, toPositiveInt(options.concurrency) || 1);

  const questions = await readQuestions(inputPath);
  const pickedQuestions = pickQuestions(questions, { onlyIds, offset, limit });
  const completed = resume ? await readProgress(progressPath) : new Map();
  const failedIds = options.skipFailures ? await readIdsFromJsonl(failuresPath) : new Set();
  let pendingQuestions = pickedQuestions.filter(question => !completed.has(question.id));
  if (failedIds.size) {
    pendingQuestions = pendingQuestions.filter(question => !failedIds.has(question.id));
  }
  if (pendingLimit) pendingQuestions = pendingQuestions.slice(0, pendingLimit);

  console.log(`Loaded ${questions.length} questions.`);
  console.log(`Selected ${pickedQuestions.length} questions; ${pendingQuestions.length} pending after resume.`);
  console.log(`Provider: ${provider}. Apply: ${apply ? 'yes' : 'no'}.`);

  if (options.applyProgressOnly) {
    if (!apply) {
      throw new Error('--apply-progress-only also requires --apply.');
    }

    await ensureBackup(inputPath, backupPath);
    const changed = applyExplanations(questions, completed);
    await writeJson(outputPath, questions);
    const validation = validateDataset(questions);
    console.log(`Wrote ${outputPath}.`);
    console.log(`Applied saved progress on ${changed} questions.`);
    console.log(`Validation: ${validation.errors.length} errors, ${validation.warnings.length} warnings.`);
    return;
  }

  if (provider === 'none') {
    const preview = pickedQuestions.slice(0, Math.min(3, pickedQuestions.length)).map(buildQuestionFacts);
    console.log(JSON.stringify(preview, null, 2));
    console.log('Provider is "none", so no explanations were generated.');
    return;
  }

  await processPendingQuestions({
    pendingQuestions,
    completed,
    provider,
    options,
    maxRetries,
    progressPath,
    failuresPath,
    delayMs,
    concurrency,
  });

  if (!apply) {
    console.log('Dry run complete. Re-run with --apply to write cleaned_all_questions.json.');
    return;
  }

  await ensureBackup(inputPath, backupPath);
  const changed = applyExplanations(questions, completed);
  await writeJson(outputPath, questions);

  const validation = validateDataset(questions);
  console.log(`Wrote ${outputPath}.`);
  console.log(`Updated explanations on ${changed} questions.`);
  console.log(`Validation: ${validation.errors.length} errors, ${validation.warnings.length} warnings.`);

  if (validation.errors.length) {
    for (const error of validation.errors.slice(0, 10)) console.error(`ERROR: ${error}`);
    process.exitCode = 1;
  }
}

function parseArgs(args) {
  const options = {};

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (!arg.startsWith('--')) continue;

    const raw = arg.slice(2);
    const [key, inlineValue] = raw.split('=');
    const normalizedKey = key.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());

    if (inlineValue !== undefined) {
      options[normalizedKey] = inlineValue;
      continue;
    }

    const next = args[index + 1];
    if (!next || next.startsWith('--')) {
      options[normalizedKey] = true;
      continue;
    }

    options[normalizedKey] = next;
    index += 1;
  }

  if (options.noResume) options.resume = false;
  return options;
}

function printUsage() {
  console.log(`
Usage:
  node scripts/rewrite_explanations.mjs --provider none
  node scripts/rewrite_explanations.mjs --provider gemini --limit 5
  node scripts/rewrite_explanations.mjs --provider endpoint --endpoint https://example.com/api/explain --limit 5
  node scripts/rewrite_explanations.mjs --provider gemini --apply

Options:
  --provider none|gemini|endpoint   "none" previews extracted facts only.
  --apply                           Required before the dataset JSON is written.
  --apply-progress-only             Write saved progress to the dataset without model calls.
  --limit N                         Process at most N selected questions.
  --pending-limit N                 Process the next N unfinished selected questions.
  --offset N                        Skip N questions before selecting.
  --only-id id1,id2                 Process specific question IDs only.
  --no-resume                       Ignore the progress JSONL file.
  --delay-ms N                      Delay between model calls. Default: 250.
  --max-retries N                   Retries per question after endpoint/model errors. Default: 3.
  --concurrency N                   Number of parallel workers. Default: 1.
  --continue-on-error               Log failed IDs and keep processing the chunk.
  --failures PATH                   JSONL failure log path.
  --skip-failures                   Skip IDs already present in the failure log.
  --endpoint URL                    Required for --provider endpoint unless EXPLAIN_ENDPOINT is set.
  --model NAME                      Gemini model override. Default: gemini-3.1-flash-lite.
`);
}

async function readQuestions(inputPath) {
  const raw = await fs.readFile(inputPath, 'utf8');
  const questions = JSON.parse(raw);
  if (!Array.isArray(questions)) {
    throw new Error(`Expected ${inputPath} to contain a JSON array.`);
  }
  return questions;
}

function pickQuestions(questions, { onlyIds, offset, limit }) {
  let picked = questions;

  if (onlyIds?.size) {
    picked = picked.filter(question => onlyIds.has(question.id));
  }

  if (offset > 0) picked = picked.slice(offset);
  if (limit) picked = picked.slice(0, limit);

  return picked;
}

function buildQuestionFacts(question) {
  const imageDescription = getImageDescription(question);
  const hasImage = Boolean(question.assets?.has_images || imageDescription);
  const questionText = cleanQuestionText(question.question);
  const correctAnswers = getCorrectAnswers(question);
  const wrongAnswers = getWrongAnswers(question);

  return {
    id: String(question.id || '').trim(),
    question: questionText,
    question_type: question.question_type || 'single_choice',
    correct_answers: correctAnswers,
    wrong_answers: wrongAnswers,
    module_title: question.module_title || '',
    ccna_domain: question.ccna_domain || '',
    has_image: hasImage,
    image_description: imageDescription || null,
    existing_explanation: getExistingExplanation(question),
  };
}

function cleanQuestionText(text) {
  return String(text || '')
    .replace(/\[IMAGE:[\s\S]*?\]\s*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function getImageDescription(question) {
  const descriptions = [];
  const imageTags = [...String(question.question || '').matchAll(/\[IMAGE:([\s\S]*?)\]/g)];

  for (const tag of imageTags) {
    const description = cleanImageDescription(tag[1]);
    if (description) descriptions.push(description);
  }

  for (const image of question.assets?.images || []) {
    const description = cleanImageDescription(image.alt);
    if (description) descriptions.push(description);
  }

  return uniqueStrings(descriptions).join(' ').trim();
}

function cleanImageDescription(value) {
  const description = String(value || '')
    .replace(/^Media Description:\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!description) return '';
  if (/^en-US\/assets\//i.test(description)) return '';
  if (/^[\w./-]+\.(png|gif|jpg|jpeg|webp)$/i.test(description)) return '';
  return description;
}

function getCorrectAnswers(question) {
  if (question.question_type === 'matching') {
    return (question.matching_pairs || [])
      .map(pair => `${pair.left}: ${pair.right}`)
      .map(normalizeGeneratedExplanation)
      .filter(Boolean);
  }

  return toStringArray(question.correct_answers);
}

function getWrongAnswers(question) {
  if (question.question_type === 'matching') return [];

  return (question.choices || [])
    .filter(choice => !choice.is_correct)
    .map(choice => choice.text)
    .map(normalizeGeneratedExplanation)
    .filter(Boolean);
}

function getExistingExplanation(question) {
  return normalizeGeneratedExplanation(
    question.explanation ||
      question.feedback?.explanation ||
      question.feedback?.correct ||
      ''
  );
}

async function generateExplanation(provider, facts, options) {
  if (provider === 'gemini') return generateWithGemini(facts, options);
  if (provider === 'endpoint') return generateWithEndpoint(facts, options);
  throw new Error(`Unknown provider "${provider}". Use none, gemini, or endpoint.`);
}

async function processPendingQuestions({
  pendingQuestions,
  completed,
  provider,
  options,
  maxRetries,
  progressPath,
  failuresPath,
  delayMs,
  concurrency,
}) {
  let nextIndex = 0;
  let appendQueue = Promise.resolve();

  function appendJsonl(pathToWrite, item) {
    appendQueue = appendQueue.then(() => appendProgress(pathToWrite, item));
    return appendQueue;
  }

  async function worker() {
    while (nextIndex < pendingQuestions.length) {
      const index = nextIndex;
      nextIndex += 1;

      const question = pendingQuestions[index];
      const facts = buildQuestionFacts(question);
      let result;

      try {
        result = await generateExplanationWithRetries(provider, facts, options, maxRetries);
      } catch (error) {
        if (!options.continueOnError) throw error;

        await appendJsonl(failuresPath, {
          id: question.id,
          error: error.message,
          failedAt: new Date().toISOString(),
        });
        console.warn(`[${index + 1}/${pendingQuestions.length}] ${question.id} failed after retries; continuing.`);
        continue;
      }

      const explanation = normalizeGeneratedExplanation(result.explanation);
      const warnings = validateExplanation(facts, result.id, explanation);

      completed.set(question.id, explanation);
      await appendJsonl(progressPath, {
        id: question.id,
        explanation,
        warnings,
        generatedAt: new Date().toISOString(),
      });

      const warningText = warnings.length ? ` warnings=${warnings.join('; ')}` : '';
      console.log(`[${index + 1}/${pendingQuestions.length}] ${question.id}${warningText}`);

      if (delayMs > 0) {
        await sleep(delayMs);
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  await appendQueue;
}

async function generateExplanationWithRetries(provider, facts, options, maxRetries) {
  let lastError;

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      return await generateExplanation(provider, facts, options);
    } catch (error) {
      lastError = error;
      if (attempt >= maxRetries) break;

      const waitMs = 1200 * 2 ** attempt;
      console.warn(`Retrying ${facts.id} after ${error.message} (${attempt + 1}/${maxRetries})...`);
      await sleep(waitMs);
    }
  }

  throw lastError;
}

async function generateWithGemini(facts, options) {
  const apiKey = process.env.GEMINI_KEY || process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_KEY or GOOGLE_API_KEY is required for --provider gemini.');
  }

  const { GoogleGenAI } = await import('@google/genai');
  const ai = new GoogleGenAI({ apiKey });
  const response = await ai.models.generateContent({
    model: options.model || process.env.GEMINI_MODEL || DEFAULT_MODEL,
    contents: `QUESTION DATA:\n${JSON.stringify(facts)}`,
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
      responseMimeType: 'application/json',
      temperature: 0.25,
    },
  });

  return parseJsonResponse(response.text, facts.id);
}

async function generateWithEndpoint(facts, options) {
  const endpoint = options.endpoint || process.env.EXPLAIN_ENDPOINT;
  if (!endpoint) {
    throw new Error('--endpoint or EXPLAIN_ENDPOINT is required for --provider endpoint.');
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      id: facts.id,
      question: facts.question,
      questionType: facts.question_type,
      correctAnswers: facts.correct_answers,
      wrongAnswers: facts.wrong_answers,
      moduleTitle: facts.module_title,
      ccnaDomain: facts.ccna_domain,
      hasImage: facts.has_image,
      imageDescription: facts.image_description,
      existingExplanation: buildEndpointExistingExplanation(facts),
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Endpoint returned ${response.status}: ${body.slice(0, 300)}`);
  }

  return parseJsonResponse(await response.text(), facts.id);
}

function buildEndpointExistingExplanation(facts) {
  const wrongCount = facts.wrong_answers.length;
  const wrongAnswerRule = wrongCount <= 4
    ? 'Write exactly one separate sentence for each wrong answer. Do not group wrong answers.'
    : 'This question has more than four wrong answers, so group only closely related wrong answers when needed to stay within six sentences.';

  return [
    facts.existing_explanation,
    'BATCH FORMAT REMINDER:',
    'Return one flowing explanation with no markdown.',
    'Sentence 1 must state the direct answer and why it is correct.',
    wrongAnswerRule,
    'The final sentence must be a practical memory hook.',
    'Total length must be 4 to 6 sentences unless the wrong-answer count makes that impossible.',
  ].filter(Boolean).join(' ');
}

function parseJsonResponse(text, fallbackId) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    const match = String(text || '').match(/\{[\s\S]*\}/);
    if (!match) throw new Error(`Model did not return JSON for ${fallbackId}.`);
    data = JSON.parse(match[0]);
  }

  return {
    id: String(data.id || fallbackId).trim(),
    explanation: String(data.explanation || data.plainTerms || '').trim(),
  };
}

function validateExplanation(facts, responseId, explanation) {
  const warnings = [];

  if (responseId && responseId !== facts.id) {
    warnings.push(`response id ${responseId} did not match`);
  }

  if (!explanation) {
    throw new Error(`Empty explanation for ${facts.id}.`);
  }

  if (/[\r\n]/.test(explanation)) {
    throw new Error(`Explanation contains a line break for ${facts.id}.`);
  }

  if (/^\s*([-*]|\d+[.)])\s+/.test(explanation)) {
    throw new Error(`Explanation looks like a list for ${facts.id}.`);
  }

  if (/^(correct|great question|that's correct)/i.test(explanation)) {
    warnings.push('starts with generic praise/correct wording');
  }

  if (/you have successfully identified/i.test(explanation)) {
    warnings.push('contains old Cisco shared-feedback wording');
  }

  const sentenceCount = countSentences(explanation);
  if (sentenceCount < 4 || sentenceCount > 6) {
    warnings.push(`sentence count ${sentenceCount}`);
  }

  if (facts.has_image && !facts.image_description && !explanation.includes('[NEEDS_REVIEW]')) {
    warnings.push('image question lacks image description and [NEEDS_REVIEW]');
  }

  return warnings;
}

function countSentences(text) {
  const cleaned = text
    .replace(/\b(?:e\.g|i\.e|U\.S|DCE|DTE|OSPF|EIGRP|IPv4|IPv6)\./g, match => match.replace(/\./g, ''))
    .replace(/\b\d+\.\d+\b/g, '0');
  return (cleaned.match(/[.!?](?=\s|$)/g) || []).length;
}

async function readProgress(progressPath) {
  const progress = new Map();

  try {
    const raw = await fs.readFile(progressPath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      if (!line.trim()) continue;
      const item = JSON.parse(line);
      if (item.id && item.explanation) {
        progress.set(item.id, normalizeGeneratedExplanation(item.explanation));
      }
    }
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }

  return progress;
}

async function readIdsFromJsonl(filePath) {
  const ids = new Set();

  try {
    const raw = await fs.readFile(filePath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      if (!line.trim()) continue;
      const item = JSON.parse(line);
      if (item.id) ids.add(item.id);
    }
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }

  return ids;
}

async function appendProgress(progressPath, item) {
  await fs.mkdir(path.dirname(progressPath), { recursive: true });
  await fs.appendFile(progressPath, `${JSON.stringify(item)}\n`, 'utf8');
}

async function ensureBackup(inputPath, backupPath) {
  try {
    await fs.access(backupPath);
    console.log(`Backup already exists: ${backupPath}`);
    return;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }

  await fs.copyFile(inputPath, backupPath);
  console.log(`Backup created: ${backupPath}`);
}

function applyExplanations(questions, completed) {
  let changed = 0;

  for (const question of questions) {
    const explanation = completed.get(question.id);
    if (!explanation) continue;

    question.explanation = explanation;
    question.feedback = {
      ...(question.feedback || {}),
      explanation,
    };
    changed += 1;
  }

  return changed;
}

function validateDataset(questions) {
  const errors = [];
  const warnings = [];
  const ids = new Set();

  for (const question of questions) {
    if (!question.id) errors.push('Question is missing id.');
    if (ids.has(question.id)) errors.push(`Duplicate id ${question.id}.`);
    ids.add(question.id);

    if (!question.question) errors.push(`${question.id} is missing question text.`);
    if (!question.explanation) warnings.push(`${question.id} has no top-level explanation.`);
    if (!question.feedback?.explanation) warnings.push(`${question.id} has no feedback.explanation.`);
    if (question.question_type !== 'matching' && !toStringArray(question.correct_answers).length) {
      errors.push(`${question.id} has no correct answers.`);
    }
    if (question.question_type === 'matching' && !question.matching_pairs?.length) {
      errors.push(`${question.id} is matching but has no matching_pairs.`);
    }
  }

  return { errors, warnings };
}

async function writeJson(outputPath, value) {
  await fs.writeFile(outputPath, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

function loadDotEnv(envPath) {
  return fs.readFile(envPath, 'utf8')
    .then(raw => {
      for (const line of raw.split(/\r?\n/)) {
        const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
        if (!match) continue;
        if (process.env[match[1]]) continue;
        process.env[match[1]] = match[2].replace(/^["']|["']$/g, '').trim();
      }
    })
    .catch(error => {
      if (error.code !== 'ENOENT') throw error;
    });
}

function parseIdList(value) {
  if (!value || value === true) return null;
  const ids = String(value).split(',').map(item => item.trim()).filter(Boolean);
  return ids.length ? new Set(ids) : null;
}

function toStringArray(value) {
  return Array.isArray(value)
    ? value.map(item => String(item || '').trim()).filter(Boolean)
    : [];
}

function uniqueStrings(values) {
  return [...new Set(values.map(value => String(value || '').trim()).filter(Boolean))];
}

function normalizeGeneratedExplanation(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function toPositiveInt(value) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : null;
}

function toNonNegativeInt(value) {
  if (value === undefined || value === null || value === false) return null;
  const number = Number(value);
  return Number.isInteger(number) && number >= 0 ? number : null;
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});

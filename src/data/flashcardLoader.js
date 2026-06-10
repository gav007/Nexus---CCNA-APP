// flashcardLoader.js
// Loads the already-converted Anki flashcard dataset from Vite public assets.
// The app deliberately does not parse .apkg files in the browser.

const FLASHCARD_DATA_URL = '/data/ccna_flashcards_dataset.json';
const MEDIA_BASE_URL = '/assets/flashcards/media';

export async function loadFlashcards() {
  const response = await fetch(FLASHCARD_DATA_URL);

  if (!response.ok) {
    throw new Error(`Flashcard data failed to load (${response.status}).`);
  }

  const dataset = await response.json();

  if (dataset.validation?.passed === false) {
    throw new Error('Flashcard dataset validation failed. Rebuild the dataset before studying from it.');
  }

  const cards = Array.isArray(dataset.cards)
    ? dataset.cards.map(normalizeFlashcard).filter(card => card.question && card.answer)
    : [];

  return {
    validation: dataset.validation || { passed: true, error_count: 0, warning_count: 0 },
    totalCards: Number(dataset.total_cards || cards.length),
    cards,
  };
}

function normalizeFlashcard(card) {
  const sourceFile = cleanText(card.source?.file || '');
  const deckName = cleanText(card.deck?.name || sourceFile.replace(/\.apkg$/i, ''));
  const mediaRefs = normalizeMediaRefs(card.media_refs, card.media_files);

  return {
    id: cleanText(card.id),
    sourceFile,
    deckName,
    category: cleanText(card.classification?.category || 'Uncategorised'),
    topic: cleanText(card.classification?.topic || 'Mixed topic'),
    day: cleanText(card.classification?.day || ''),
    part: cleanText(card.classification?.part || ''),
    question: cleanText(card.question || card.fields_text?.Front || ''),
    answer: cleanText(card.answer || card.fields_text?.Back || ''),
    mediaRefs,
    mediaUrls: resolveMediaUrls(mediaRefs, sourceFile, deckName),
  };
}

function normalizeMediaRefs(mediaRefs = [], mediaFiles = []) {
  const refs = [...toArray(mediaRefs), ...toArray(mediaFiles)]
    .map(getMediaRef)
    .filter(Boolean);

  return [...new Set(refs)];
}

function getMediaRef(value) {
  if (typeof value === 'string') return cleanText(value);
  if (!value || typeof value !== 'object') return '';

  const originalName = cleanText(value.original_name || value.file_name || value.filename || value.name || '');
  if (originalName) return originalName;

  const extractedPath = cleanText(value.extracted_path || value.path || '');
  return extractedPath.replace(/^ccna_media[\\/]/i, '');
}

function resolveMediaUrls(mediaRefs, sourceFile, deckName) {
  if (!mediaRefs.length) return [];

  const folderName = (deckName || sourceFile).replace(/\.apkg$/i, '');

  return mediaRefs.map(ref => {
    if (ref.includes('/') || ref.includes('\\')) {
      return `${MEDIA_BASE_URL}/${encodeUrlPath(ref.replace(/\\/g, '/'))}`;
    }

    return `${MEDIA_BASE_URL}/${encodeUrlPath(folderName)}/${encodeURIComponent(ref)}`;
  });
}

function encodeUrlPath(path) {
  return path
    .split('/')
    .map(part => encodeURIComponent(part))
    .join('/');
}

function toArray(value) {
  return Array.isArray(value) ? value : [];
}

export function cleanText(value) {
  return String(value || '')
    .replace(/\u00c2\u00a0/g, ' ')
    .replace(/\u00c2/g, '')
    .replace(/\u00e2\u20ac\u2122/g, "'")
    .replace(/\u00e2\u20ac\u0153/g, '"')
    .replace(/\u00e2\u20ac\u009d/g, '"')
    .replace(/\u00e2\u20ac\u201c/g, '-')
    .replace(/\u00e2\u20ac\u201d/g, '-')
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

// scoreVoice.js
// Score-based voice feedback for completed quizzes.

const STORAGE_KEY = 'ccnaMasteryScoreVoice.v1';

const lowScoreClips = import.meta.glob('../voice_data/low_score_*.wav', {
  eager: true,
  query: '?url',
  import: 'default',
});

const middleScoreClips = import.meta.glob('../voice_data/middle_score_*.wav', {
  eager: true,
  query: '?url',
  import: 'default',
});

const mediumScoreClips = import.meta.glob('../voice_data/medium_score_*.wav', {
  eager: true,
  query: '?url',
  import: 'default',
});

const highScoreClips = import.meta.glob('../voice_data/high_score_*.wav', {
  eager: true,
  query: '?url',
  import: 'default',
});

const SCORE_CLIPS = {
  low: normalizeClipList(lowScoreClips),
  medium: normalizeClipList({
    ...middleScoreClips,
    ...mediumScoreClips,
  }),
  high: normalizeClipList(highScoreClips),
};

const VOICE_END_FALLBACK_MS = 12000;
const lastClipByBand = {};

export function loadScoreVoicePreference() {
  if (typeof window === 'undefined') return true;

  const stored = window.localStorage.getItem(STORAGE_KEY);
  return stored === null ? true : stored === 'true';
}

export function saveScoreVoicePreference(enabled) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_KEY, String(Boolean(enabled)));
}

export function getScoreVoiceBand(scorePercentage) {
  if (scorePercentage >= 80) return 'high';
  if (scorePercentage >= 50) return 'medium';
  return 'low';
}

export async function playScoreVoice(scorePercentage) {
  const band = getScoreVoiceBand(scorePercentage);

  const clipUrl = pickRandomClip(band);
  if (!clipUrl) return { played: false, band, reason: 'score_band_silent' };

  const audio = new Audio(clipUrl);
  audio.preload = 'auto';

  try {
    await audio.play();
    await waitForAudioToFinish(audio);
    return { played: true, band, clipUrl };
  } catch (error) {
    console.warn('[scoreVoice] Audio playback failed:', error);
    return { played: false, band, reason: error?.name || 'playback_blocked' };
  }
}

export function getScoreVoiceAssetSummary() {
  return {
    low: SCORE_CLIPS.low.length,
    medium: SCORE_CLIPS.medium.length,
    high: SCORE_CLIPS.high.length,
  };
}

function pickRandomClip(band) {
  const clips = SCORE_CLIPS[band] || [];
  if (clips.length === 0) return null;
  if (clips.length === 1) return clips[0];

  let clip = clips[Math.floor(Math.random() * clips.length)];
  let attempts = 0;

  while (clip === lastClipByBand[band] && attempts < 5) {
    clip = clips[Math.floor(Math.random() * clips.length)];
    attempts += 1;
  }

  lastClipByBand[band] = clip;
  return clip;
}

function normalizeClipList(globResult) {
  return Object.entries(globResult)
    .sort(([a], [b]) => getClipSortNumber(a) - getClipSortNumber(b))
    .map(([, url]) => url)
    .filter(Boolean);
}

function getClipSortNumber(path) {
  const match = path.match(/_(\d+)\.wav$/i);
  return match ? Number(match[1]) : 999;
}

function waitForAudioToFinish(audio) {
  return new Promise(resolve => {
    let settled = false;

    function finish() {
      if (settled) return;
      settled = true;
      audio.removeEventListener('ended', finish);
      audio.removeEventListener('error', finish);
      window.clearTimeout(fallbackTimer);
      resolve();
    }

    const durationMs = Number.isFinite(audio.duration)
      ? Math.max(1000, Math.round(audio.duration * 1000) + 600)
      : VOICE_END_FALLBACK_MS;
    const fallbackTimer = window.setTimeout(finish, durationMs);

    audio.addEventListener('ended', finish);
    audio.addEventListener('error', finish);
  });
}

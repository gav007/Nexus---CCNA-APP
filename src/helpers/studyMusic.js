// studyMusic.js
// One small controller for background music and quiz music.

const STORAGE_KEY = 'ccnaMasteryStudyMusic.v1';

// Top-level files only (a `*` glob does NOT recurse), so an `archieve/`
// subfolder of old tracks is ignored automatically. Common audio formats are
// all accepted, so whatever you export (mp3 / wav / m4a / ogg / aac) just works.
const backgroundTrackImports = import.meta.glob('../music/back_ground/*.{mp3,wav,m4a,ogg,aac}', {
  eager: true,
  query: '?url',
  import: 'default',
});

const quizTrackImports = import.meta.glob('../music/quiz_music/*.{mp3,wav,m4a,ogg,aac}', {
  eager: true,
  query: '?url',
  import: 'default',
});

const MUSIC_TRACKS = {
  background: normalizeTrackList(backgroundTrackImports),
  quiz: normalizeTrackList(quizTrackImports),
};

const MODE_VOLUME = {
  background: 0.16,
  // Quiz music sits UNDER the background level and plays less often, so it
  // stays a gentle backdrop while focusing rather than an aggressive loop.
  quiz: 0.12,
};

const MODE_GAP_MS = {
  background: [2200, 7000],
  quiz: [3000, 7000],
};

const FADE_IN_MS = 700;

let musicEnabled = true;
let requestedMode = 'background';
let voiceBreakActive = false;
let currentAudio = null;
let currentMode = null;
let startTimer = null;
let fadeTimer = null;
let unlockListenersInstalled = false;
const lastTrackByMode = {};

export function loadStudyMusicPreference() {
  if (typeof window === 'undefined') return true;

  const stored = window.localStorage.getItem(STORAGE_KEY);
  return stored === null ? true : stored === 'true';
}

export function saveStudyMusicPreference(enabled) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_KEY, String(Boolean(enabled)));
}

export function syncStudyMusic({ enabled, mode = 'background', delayMs = 0 }) {
  musicEnabled = Boolean(enabled);
  requestedMode = normalizeMode(mode);

  if (!musicEnabled) {
    voiceBreakActive = false;
    clearStartTimer();
    stopCurrentTrack();
    return { started: false, reason: 'disabled' };
  }

  if (voiceBreakActive) {
    return { started: false, reason: 'voice_break' };
  }

  scheduleModeStart(requestedMode, delayMs);
  return { started: true, mode: requestedMode };
}

export function pauseStudyMusicForVoice() {
  voiceBreakActive = true;
  clearStartTimer();
  stopCurrentTrack();
}

export function resumeStudyMusicAfterVoice({ mode = requestedMode, delayMs = 1800 } = {}) {
  requestedMode = normalizeMode(mode);
  clearStartTimer();

  startTimer = window.setTimeout(() => {
    voiceBreakActive = false;
    if (musicEnabled) {
      scheduleModeStart(requestedMode, 0);
    }
  }, Math.max(0, delayMs));
}

export function getStudyMusicAssetSummary() {
  return {
    background: MUSIC_TRACKS.background.length,
    quiz: MUSIC_TRACKS.quiz.length,
  };
}

function scheduleModeStart(mode, delayMs) {
  clearStartTimer();

  const safeDelayMs = Math.max(0, delayMs);
  if (safeDelayMs === 0) {
    startMode(mode);
    return;
  }

  startTimer = window.setTimeout(() => startMode(mode), safeDelayMs);
}

function startMode(mode) {
  if (!musicEnabled || voiceBreakActive) return;

  const safeMode = normalizeMode(mode);
  const tracks = MUSIC_TRACKS[safeMode];
  if (!tracks || tracks.length === 0) return;

  if (currentAudio && currentMode === safeMode && !currentAudio.paused) return;

  stopCurrentTrack();

  const trackUrl = pickRandomTrack(safeMode);
  if (!trackUrl) return;

  const audio = new Audio(trackUrl);
  audio.preload = 'auto';
  audio.volume = 0;

  currentAudio = audio;
  currentMode = safeMode;

  audio.addEventListener('ended', () => handleTrackEnded(audio, safeMode), { once: true });
  audio.addEventListener('error', () => handleTrackEnded(audio, safeMode), { once: true });

  audio.play()
    .then(() => {
      fadeToVolume(audio, MODE_VOLUME[safeMode] ?? MODE_VOLUME.background);
    })
    .catch(() => {
      if (currentAudio === audio) {
        currentAudio = null;
        currentMode = null;
      }
      installUnlockListeners();
    });
}

function handleTrackEnded(audio, mode) {
  if (currentAudio !== audio) return;

  currentAudio = null;
  currentMode = null;

  if (!musicEnabled || voiceBreakActive || requestedMode !== mode) return;

  scheduleModeStart(mode, getRandomGapMs(mode));
}

function stopCurrentTrack() {
  if (fadeTimer) {
    window.clearInterval(fadeTimer);
    fadeTimer = null;
  }

  if (!currentAudio) return;

  currentAudio.pause();
  currentAudio.currentTime = 0;
  currentAudio = null;
  currentMode = null;
}

function fadeToVolume(audio, targetVolume) {
  if (fadeTimer) {
    window.clearInterval(fadeTimer);
  }

  const steps = 14;
  const stepMs = Math.max(16, Math.round(FADE_IN_MS / steps));
  const stepVolume = targetVolume / steps;
  let currentStep = 0;

  fadeTimer = window.setInterval(() => {
    if (audio !== currentAudio) {
      window.clearInterval(fadeTimer);
      fadeTimer = null;
      return;
    }

    currentStep += 1;
    audio.volume = Math.min(targetVolume, stepVolume * currentStep);

    if (currentStep >= steps) {
      window.clearInterval(fadeTimer);
      fadeTimer = null;
    }
  }, stepMs);
}

function installUnlockListeners() {
  if (unlockListenersInstalled || typeof window === 'undefined') return;

  unlockListenersInstalled = true;
  window.addEventListener('pointerdown', handleUnlockInteraction, true);
  window.addEventListener('click', handleUnlockInteraction, true);
  window.addEventListener('keydown', handleUnlockInteraction, true);
  window.addEventListener('touchstart', handleUnlockInteraction, true);
}

function handleUnlockInteraction() {
  if (!musicEnabled || voiceBreakActive) return;

  removeUnlockListeners();
  startMode(requestedMode);
}

function removeUnlockListeners() {
  if (!unlockListenersInstalled || typeof window === 'undefined') return;

  unlockListenersInstalled = false;
  window.removeEventListener('pointerdown', handleUnlockInteraction, true);
  window.removeEventListener('click', handleUnlockInteraction, true);
  window.removeEventListener('keydown', handleUnlockInteraction, true);
  window.removeEventListener('touchstart', handleUnlockInteraction, true);
}

function clearStartTimer() {
  if (!startTimer) return;
  window.clearTimeout(startTimer);
  startTimer = null;
}

function pickRandomTrack(mode) {
  const tracks = MUSIC_TRACKS[mode] || [];
  if (tracks.length === 0) return null;
  if (tracks.length === 1) return tracks[0];

  let track = tracks[Math.floor(Math.random() * tracks.length)];
  let attempts = 0;

  while (track === lastTrackByMode[mode] && attempts < 5) {
    track = tracks[Math.floor(Math.random() * tracks.length)];
    attempts += 1;
  }

  lastTrackByMode[mode] = track;
  return track;
}

function getRandomGapMs(mode) {
  const [minMs, maxMs] = MODE_GAP_MS[mode] || MODE_GAP_MS.background;
  return Math.round(minMs + Math.random() * (maxMs - minMs));
}

function normalizeMode(mode) {
  return mode === 'quiz' ? 'quiz' : 'background';
}

function normalizeTrackList(globResult) {
  return Object.entries(globResult)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, url]) => url)
    .filter(Boolean);
}

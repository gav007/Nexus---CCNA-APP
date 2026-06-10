// App.jsx
// Root component for CCNA Mastery.
//
// This file owns the top-level screen state. The question data still loads
// exactly as before; the new UI screens are only a frontend layer around the
// existing quiz flow.

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { loadQuestions } from './data/quizLoader';
import { groupQuestions } from './helpers/groupQuestions';
import {
  getQuestionsForSource,
  getReadiness,
  getResumePoint,
  getStudyStreak,
  getWeakAreas,
  getWeakestModule,
  getWeeklyActivity,
  loadProgress,
} from './helpers/progressStore';
import * as progressRepo from './helpers/progressRepo';
import { getCurrentUser, isSupabaseConfigured, onAuthChange, onPasswordRecovery } from './helpers/authStore';
import { calculateScore } from './helpers/scoreQuiz';
import { loadScoreVoicePreference, playScoreVoice, saveScoreVoicePreference } from './helpers/scoreVoice';
import { haptics } from './helpers/haptics';
import BottomNav from './components/BottomNav';
import MusicToggle from './components/MusicToggle';
import ThemeToggle from './components/ThemeToggle';
import { applyTheme, getNextTheme, getStoredTheme } from './helpers/theme';
import { buildCoachContext, getCoachGate } from './helpers/coachContext';
import {
  loadStudyMusicPreference,
  pauseStudyMusicForVoice,
  resumeStudyMusicAfterVoice,
  saveStudyMusicPreference,
  syncStudyMusic,
} from './helpers/studyMusic';
import HomePage from './pages/HomePage';
import CourseSelectPage from './pages/CourseSelectPage';
import CourseDetailPage from './pages/CourseDetailPage';
import QuizPage from './pages/QuizPage';
import ResultsPage from './pages/ResultsPage';
import ReviewPage from './pages/ReviewPage';
import ToolsPage from './pages/ToolsPage';
import AccountPage from './pages/AccountPage';
import AuthConfirmedPage from './pages/AuthConfirmedPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import FlashcardsPage from './pages/FlashcardsPage';
import SubnetTrainerPage from './pages/SubnetTrainerPage';
import BinaryGamePage from './pages/BinaryGamePage';
import IntroSplash, { markIntroSeen, shouldPlayIntro } from './components/IntroSplash';
import MeteorShower from './components/MeteorShower';
import SpaceBackdrop from './components/SpaceBackdrop';
import './styles/main.css';
import './styles/theme-black.css';
import './styles/effects.css';
import './styles/space-fx.css';

const COURSE_ORDER = ['CCNA1', 'CCNA2', 'CCNA3'];
const SCORE_VOICE_MUSIC_RESUME_DELAY_MS = 1800;
const SILENT_SCORE_MUSIC_RESUME_DELAY_MS = 900;

function App() {
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [view, setView] = useState(() => initialAuthView());
  const [activeCourseName, setActiveCourseName] = useState(null);
  const [activeGroup, setActiveGroup] = useState(null);
  const [activeSessionSize, setActiveSessionSize] = useState(10);
  const [quizResults, setQuizResults] = useState([]);
  const [progress, setProgress] = useState(() => loadProgress());
  const [theme, setTheme] = useState(() => getStoredTheme());
  const [user, setUser] = useState(null);
  const [practiceMode, setPracticeMode] = useState(false);
  const [scoreVoiceEnabled, setScoreVoiceEnabled] = useState(() => loadScoreVoicePreference());
  const [studyMusicEnabled, setStudyMusicEnabled] = useState(() => loadStudyMusicPreference());

  // Launch spin-up overlay (once per session) + the "Matrix" theme-swap curtain.
  const [introActive, setIntroActive] = useState(() => shouldPlayIntro());
  const [appRevealed, setAppRevealed] = useState(false);
  const [themeWipe, setThemeWipe] = useState(false);
  const [wipeTargetLight, setWipeTargetLight] = useState(false);
  const themeWipeBusy = useRef(false);

  // Honour the OS "reduce motion" setting — page transitions collapse to a
  // near-instant fade for anyone who's opted out of animation.
  const reduceMotion = useReducedMotion();

  // Apply the active theme to <html> whenever it changes (and on first mount).
  useLayoutEffect(() => {
    applyTheme(theme);
  }, [theme]);

  // Reduce-motion users skip the launch spin entirely.
  useEffect(() => {
    if (introActive && reduceMotion) {
      markIntroSeen();
      setIntroActive(false);
    }
  }, [introActive, reduceMotion]);

  function handleIntroDone() {
    markIntroSeen();
    if (!reduceMotion) setAppRevealed(true);
    setIntroActive(false);
  }

  function handleToggleTheme() {
    // No reduce-motion users (or mid-wipe re-taps): just swap instantly.
    if (reduceMotion) {
      setTheme(current => getNextTheme(current));
      return;
    }
    if (themeWipeBusy.current) return;
    themeWipeBusy.current = true;
    const next = getNextTheme(theme);
    // Change the theme FIRST (the "start"), then rain the meteors over the
    // already-swapped background — so the transition celebrates the new theme
    // instead of the background popping mid-shower. Both commit together, so the
    // shower never shows the old theme behind it.
    setWipeTargetLight(next === 'tudublin-light');
    setTheme(next);
    setThemeWipe(true);
  }

  function handleThemeWipeDone() {
    setThemeWipe(false);
    themeWipeBusy.current = false;
  }

  function handleToggleScoreVoice() {
    setScoreVoiceEnabled(current => {
      const next = !current;
      saveScoreVoicePreference(next);
      return next;
    });
  }

  function handleToggleStudyMusic() {
    setStudyMusicEnabled(current => {
      const next = !current;
      saveStudyMusicPreference(next);
      syncStudyMusic({ enabled: next, mode: studyMusicMode });
      return next;
    });
  }

  // Track the signed-in user (no-op until Supabase is configured).
  useEffect(() => {
    if (!isSupabaseConfigured) return undefined;
    getCurrentUser().then(setUser);
    return onAuthChange(setUser);
  }, []);

  // When a user clicks a password-reset link, show the "set a new password"
  // screen. The URL is also read on first render (initialAuthView) as a backup
  // in case the recovery event fires before this listener attaches.
  useEffect(() => {
    return onPasswordRecovery(() => setView('reset-password'));
  }, []);

  function handleAuthFlowDone() {
    clearAuthFlowFromUrl();
    setView('home');
  }

  // Load progress from the right place whenever the user changes
  // (local when signed out, the account's DB rows when signed in).
  useEffect(() => {
    let cancelled = false;
    progressRepo.loadProgress(user?.id).then(loaded => {
      if (!cancelled) setProgress(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, [user]);

  // Load and group questions once when the app first mounts.
  useEffect(() => {
    loadQuestions()
      .then(questions => {
        setGroups(groupQuestions(questions));
        setLoading(false);
      })
      .catch(err => {
        setError(err.message);
        setLoading(false);
      });
  }, []);

  // Keep mobile navigation predictable: every screen change starts at the top.
  useLayoutEffect(() => {
    scrollToTop();
  }, [view, activeCourseName, activeGroup?.source_id]);

  const stats = getDatasetStats(groups);
  const courseSummaries = getCourseSummaries(groups);
  const activeCourse = courseSummaries.find(course => course.name === activeCourseName) || null;

  // Dashboard-specific derived data for the home screen.
  const readiness = getReadiness(progress, groups);
  const resumePoint = getResumePoint(progress, groups);
  const weeklyActivity = getWeeklyActivity(progress);
  const streak = getStudyStreak(progress);
  const weakArea = getWeakAreas(progress, 1)[0] || null;
  const coachGate = getCoachGate(progress);
  const coachContext = buildCoachContext(progress, groups);
  const showBottomNav = view !== 'quiz' && view !== 'auth-confirmed' && view !== 'reset-password';
  const activeTab = getActiveTab(view);
  const studyMusicMode = getStudyMusicMode(view);

  useEffect(() => {
    syncStudyMusic({ enabled: studyMusicEnabled, mode: studyMusicMode });
  }, [studyMusicEnabled, studyMusicMode]);

  function handleBottomNav(tabName) {
    haptics.tap();
    scrollToTop();

    if (tabName === 'home') {
      setView('home');
      return;
    }

    if (tabName === 'quiz') {
      setView('choose-course');
      return;
    }

    if (tabName === 'review') {
      setView('review');
      return;
    }

    if (tabName === 'tools') {
      setView('tools');
    }
  }

  function handleOpenCourseSelect() {
    setView('choose-course');
  }

  function handleChooseCourse(courseName) {
    setActiveCourseName(courseName);
    setView('course-detail');
  }

  function handleStartQuiz(group) {
    setActiveGroup(group);
    setQuizResults([]);
    setView('quiz');
  }

  async function handleQuizComplete(results) {
    if (scoreVoiceEnabled) {
      pauseStudyMusicForVoice();
    }

    setQuizResults(results);
    setView('results');

    if (scoreVoiceEnabled) {
      playCompletedQuizScoreVoice(results);
    }

    // Practice mode: show the result but don't record it anywhere.
    if (practiceMode) return;

    const sessionKind = activeGroup?.source_type === 'exam' ? 'exam-challenge' : 'module';
    try {
      const updatedProgress = await progressRepo.saveSession(
        user?.id,
        activeGroup,
        results,
        sessionKind
      );
      setProgress(updatedProgress);
    } catch (error) {
      console.warn('[progress] Could not save session:', error.message);
    }
  }

  function handleExitQuiz() {
    if (activeGroup?.source_type === 'exam') {
      setActiveGroup(null);
      setView('tools');
      return;
    }

    setActiveGroup(null);
    setView(activeCourseName ? 'course-detail' : 'choose-course');
  }

  function handleBackToCourse() {
    if (activeGroup?.source_type === 'exam') {
      setView('tools');
      return;
    }

    setView(activeCourseName ? 'course-detail' : 'choose-course');
  }

  function handleStartExamChallenge() {
    const allQuestions = groups.flatMap(group => group.questions);

    if (allQuestions.length === 0) return;

    setActiveSessionSize(20);
    handleStartQuiz({
      source_id: 'exam_challenge_mixed',
      course: 'Mixed',
      module: 'Exam',
      module_title: 'Exam Challenge',
      ccna_domain: 'Mixed review',
      source_type: 'exam',
      questions: allQuestions,
      image_question_count: allQuestions.filter(question => question.assets?.has_images).length,
    });
  }

  function handleOpenBinaryGame() {
    setView('binary-game');
  }

  function handlePracticeWeakest() {
    const weakestModule = getWeakestModule(progress);
    if (!weakestModule) {
      setView('choose-course');
      return;
    }

    const weakestGroup = getQuestionsForSource(groups, weakestModule.sourceId);
    if (!weakestGroup) return;

    setActiveCourseName(weakestGroup.course);
    setActiveSessionSize(10);
    handleStartQuiz(weakestGroup);
  }

  function handleResumeLast() {
    if (!resumePoint?.group) {
      setView('choose-course');
      return;
    }

    setActiveCourseName(resumePoint.group.course);
    setActiveSessionSize(10);
    handleStartQuiz(resumePoint.group);
  }

  function handleDrillWeakArea() {
    if (!weakArea) {
      setView('choose-course');
      return;
    }

    const weakGroup = getQuestionsForSource(groups, weakArea.sourceId);
    if (!weakGroup) {
      setView('choose-course');
      return;
    }

    setActiveCourseName(weakGroup.course);
    setActiveSessionSize(10);
    handleStartQuiz(weakGroup);
  }

  async function handleClearProgress() {
    const scope = user ? 'all your Nexus progress' : 'all local Nexus progress stored on this device';
    const shouldClear = window.confirm(`Clear ${scope}?`);
    if (!shouldClear) return;

    const cleared = await progressRepo.clearAllProgress(user?.id);
    setProgress(cleared);
    setQuizResults([]);
  }

  async function handleDeleteSession(sessionId) {
    const updated = await progressRepo.deleteSession(user?.id, sessionId);
    setProgress(updated);
  }

  async function handleImportLocal() {
    const updated = await progressRepo.importLocalToSupabase(user?.id);
    setProgress(updated);
  }

  async function handleSaveQuestionMeta(question, meta, context = {}) {
    const updated = await progressRepo.updateQuestionMeta(
      user?.id,
      question,
      meta,
      { group: context.group || activeGroup }
    );
    setProgress(updated);
  }

  function playCompletedQuizScoreVoice(results) {
    const score = calculateScore(results);

    playScoreVoice(score.percentage).then(result => {
      if (!result.played && result.reason !== 'score_band_silent') {
        console.warn('[scoreVoice] Playback skipped:', result.reason);
      }

      resumeStudyMusicAfterVoice({
        mode: 'background',
        delayMs: result.reason === 'score_band_silent'
          ? SILENT_SCORE_MUSIC_RESUME_DELAY_MS
          : SCORE_VOICE_MUSIC_RESUME_DELAY_MS,
      });
    }).catch(error => {
      console.warn('[scoreVoice] Playback failed:', error.message);
      resumeStudyMusicAfterVoice({
        mode: 'background',
        delayMs: SCORE_VOICE_MUSIC_RESUME_DELAY_MS,
      });
    });
  }

  if (loading) {
    return (
      <main className="app app-centered">
        <div className="loading-card">Loading Nexus...</div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="app app-centered">
        <div className="error-card">
          <p>Failed to load quiz data.</p>
          <p className="error-detail">{error}</p>
        </div>
      </main>
    );
  }

  return (
    <>
      <AnimatePresence>
        {introActive && <IntroSplash key="intro" onDone={handleIntroDone} />}
      </AnimatePresence>
      {themeWipe && (
        <MeteorShower dark={!wipeTargetLight} onDone={handleThemeWipeDone} />
      )}

      <SpaceBackdrop theme={theme} />

      <div
        className={`app ${showBottomNav ? 'has-bottom-nav' : 'quiz-mode'}${
          appRevealed ? ' app--intro-reveal' : ''
        }`}
      >
        <div className="app-controls">
          {isSupabaseConfigured && showBottomNav && (
            <button
              className="account-chip"
              type="button"
              onClick={() => setView('account')}
            >
              <span className="account-chip__dot" aria-hidden="true" />
              <span>{user ? accountChipLabel(user) : 'Sign in'}</span>
            </button>
          )}
          <ThemeToggle theme={theme} onToggle={handleToggleTheme} />
          {view !== 'quiz' && (
            <MusicToggle enabled={studyMusicEnabled} onToggle={handleToggleStudyMusic} />
          )}
        </div>

      <motion.div
        key={view}
        className="page-transition"
        initial={reduceMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.15, ease: [0.22, 1, 0.36, 1] }}
      >
        {renderActiveView()}
      </motion.div>

        {showBottomNav && (
          <BottomNav activeTab={activeTab} onNavigate={handleBottomNav} />
        )}
      </div>
    </>
  );

  // Returns the page element for the current `view`. Kept as one switch so the
  // AnimatePresence wrapper above always animates a single keyed child.
  function renderActiveView() {
    switch (view) {
      case 'home':
        return (
          <HomePage
            stats={stats}
            readiness={readiness}
            resumePoint={resumePoint}
            weeklyActivity={weeklyActivity}
            streak={streak}
            weakArea={weakArea}
            coachContext={coachContext}
            coachGate={coachGate}
            onChooseCourse={handleOpenCourseSelect}
            onResume={handleResumeLast}
            onDrillWeak={handleDrillWeakArea}
          />
        );

      case 'choose-course':
        return (
          <CourseSelectPage
            stats={stats}
            courses={courseSummaries}
            onBack={() => setView('home')}
            onChooseCourse={handleChooseCourse}
          />
        );

      case 'course-detail':
        return activeCourse ? (
          <CourseDetailPage
            course={activeCourse}
            progress={progress}
            sessionSize={activeSessionSize}
            onSessionSizeChange={setActiveSessionSize}
            onBack={handleOpenCourseSelect}
            onStartQuiz={handleStartQuiz}
          />
        ) : null;

      case 'quiz':
        return activeGroup ? (
          <QuizPage
            group={activeGroup}
            sessionSize={activeSessionSize}
            progress={progress}
            scoreVoiceEnabled={scoreVoiceEnabled}
            onToggleScoreVoice={handleToggleScoreVoice}
            studyMusicEnabled={studyMusicEnabled}
            onToggleStudyMusic={handleToggleStudyMusic}
            onExit={handleExitQuiz}
            onComplete={handleQuizComplete}
            onSaveQuestionMeta={handleSaveQuestionMeta}
          />
        ) : null;

      case 'results':
        return (
          <ResultsPage
            results={quizResults}
            group={activeGroup}
            scoreVoiceEnabled={scoreVoiceEnabled}
            onToggleScoreVoice={handleToggleScoreVoice}
            onBackToCourse={handleBackToCourse}
            onRestartQuiz={() => activeGroup && handleStartQuiz(activeGroup)}
            onReviewMissed={() => setView('review')}
            backLabel={activeGroup?.source_type === 'exam' ? 'Back to tools' : 'Back to course'}
          />
        );

      case 'review':
        return (
          <ReviewPage
            progress={progress}
            groups={groups}
            results={quizResults}
            group={activeGroup}
            onSaveQuestionMeta={handleSaveQuestionMeta}
            onBackToQuiz={handleOpenCourseSelect}
            onPracticeWeakest={handlePracticeWeakest}
          />
        );

      case 'tools':
        return (
          <ToolsPage
            progress={progress}
            user={user}
            practiceMode={practiceMode}
            onTogglePractice={() => setPracticeMode(value => !value)}
            onDeleteSession={handleDeleteSession}
            onChooseCourse={handleOpenCourseSelect}
            onOpenFlashcards={() => setView('flashcards')}
            onOpenSubnetTrainer={() => setView('subnet-trainer')}
            onOpenBinaryGame={handleOpenBinaryGame}
            onStartExamChallenge={handleStartExamChallenge}
            onClearProgress={handleClearProgress}
          />
        );

      case 'flashcards':
        return <FlashcardsPage onBackToTools={() => setView('tools')} />;

      case 'subnet-trainer':
        return <SubnetTrainerPage onBackToTools={() => setView('tools')} />;

      case 'binary-game':
        return <BinaryGamePage onBackToTools={() => setView('tools')} />;

      case 'account':
        return (
          <AccountPage
            user={user}
            progress={progress}
            onImport={handleImportLocal}
            onBack={() => setView('home')}
          />
        );

      case 'auth-confirmed':
        return <AuthConfirmedPage user={user} onContinue={handleAuthFlowDone} />;

      case 'reset-password':
        return <ResetPasswordPage onDone={handleAuthFlowDone} />;

      default:
        return null;
    }
  }
}

function scrollToTop() {
  const resetScroll = () => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  };

  resetScroll();
  window.requestAnimationFrame(() => {
    resetScroll();
    window.requestAnimationFrame(resetScroll);
  });
}

// Supabase sends users back with ?auth=confirmed (email verified) or
// ?auth=recovery (password reset). Read it on first render so we land straight
// on the right screen instead of flashing the dashboard.
function initialAuthView() {
  if (typeof window === 'undefined') return 'home';
  const auth = new URLSearchParams(window.location.search).get('auth');
  if (auth === 'recovery') return 'reset-password';
  if (auth === 'confirmed') return 'auth-confirmed';
  return 'home';
}

// Strip the ?auth=... marker (and any leftover token hash) once the flow is
// finished, so a refresh returns to a clean URL.
function clearAuthFlowFromUrl() {
  if (typeof window === 'undefined') return;
  if (window.location.search.includes('auth=') || window.location.hash) {
    window.history.replaceState({}, '', window.location.pathname);
  }
}

// Compact account label for the top-bar chip: the part of the email before @.
function accountChipLabel(user) {
  const handle = (user?.email || '').split('@')[0];
  return handle || 'Account';
}

function getActiveTab(view) {
  if (view === 'home') return 'home';
  if (view === 'review') return 'review';
  if (view === 'tools') return 'tools';
  if (view === 'flashcards') return 'tools';
  if (view === 'subnet-trainer') return 'tools';
  if (view === 'binary-game') return 'tools';
  if (view === 'account') return 'home';
  if (view === 'auth-confirmed') return 'home';
  if (view === 'reset-password') return 'home';
  return 'quiz';
}

function getStudyMusicMode(view) {
  return view === 'quiz' ? 'quiz' : 'background';
}

// Page transitions: a single fast, snappy enter (new screen appears instantly
// and settles in ~150ms). Deliberately enter-only — no exit wait — so switching
// tabs feels responsive, not delayed. Honours reduced-motion via `reduceMotion`.

function getDatasetStats(groups) {
  let totalQuestions = 0;
  let totalExhibits = 0;

  for (const group of groups) {
    totalQuestions += group.questions.length;

    for (const question of group.questions) {
      totalExhibits += question.assets?.images?.length || 0;
    }
  }

  const totalCourses = new Set(groups.map(group => group.course || 'Unknown')).size;

  return {
    totalQuestions,
    totalGroups: groups.length,
    totalExhibits,
    totalCourses,
  };
}

function getCourseSummaries(groups) {
  const courseNames = [...new Set(groups.map(group => group.course || 'Unknown'))];
  const sortedCourseNames = courseNames.sort((a, b) => {
    const aIndex = COURSE_ORDER.indexOf(a);
    const bIndex = COURSE_ORDER.indexOf(b);

    if (aIndex === -1 && bIndex === -1) return a.localeCompare(b);
    if (aIndex === -1) return 1;
    if (bIndex === -1) return -1;
    return aIndex - bIndex;
  });

  return sortedCourseNames.map(courseName => {
    const courseGroups = groups
      .filter(group => group.course === courseName)
      .sort(sortQuizGroups);

    const moduleCount = courseGroups.filter(group => group.source_type !== 'checkpoint').length;
    const checkpointCount = courseGroups.filter(group => group.source_type === 'checkpoint').length;
    const questionCount = courseGroups.reduce((sum, group) => sum + group.questions.length, 0);
    const exhibitCount = courseGroups.reduce((sum, group) => (
      sum + group.questions.reduce((imageSum, question) => (
        imageSum + (question.assets?.images?.length || 0)
      ), 0)
    ), 0);

    return {
      name: courseName,
      label: formatCourseName(courseName),
      description: getCourseDescription(courseName),
      detailSubtitle: getCourseDetailSubtitle(courseName),
      moduleCount,
      checkpointCount,
      questionCount,
      exhibitCount,
      groups: courseGroups,
    };
  });
}

function sortQuizGroups(a, b) {
  return getGroupSortValue(a) - getGroupSortValue(b);
}

function getGroupSortValue(group) {
  const rawModule = String(group.module || '');
  const rangeParts = rawModule.split('-').map(part => Number(part));

  if (group.source_type === 'checkpoint') {
    const endModule = rangeParts.length > 1 ? rangeParts[1] : rangeParts[0];
    return Number.isFinite(endModule) ? endModule + 0.5 : 999;
  }

  const moduleNumber = Number(rawModule);
  return Number.isFinite(moduleNumber) ? moduleNumber : 998;
}

function formatCourseName(courseName) {
  return courseName.replace(/CCNA(\d)/, 'CCNA $1');
}

function getCourseDescription(courseName) {
  const descriptions = {
    CCNA1: 'Network fundamentals, IP addressing, Ethernet, small networks',
    CCNA2: 'Switching, VLANs, routing, wireless, security',
    CCNA3: 'OSPF, ACLs, NAT, WAN, VPN, automation',
  };

  return descriptions[courseName] || 'CCNA study modules and checkpoints';
}

function getCourseDetailSubtitle(courseName) {
  const subtitles = {
    CCNA1: 'Networking fundamentals, addressing, Ethernet, and small networks.',
    CCNA2: 'Switching, VLANs, routing, wireless, and LAN security.',
    CCNA3: 'Advanced routing, security, services, and automation.',
  };

  return subtitles[courseName] || 'Choose a module and start drilling.';
}

export default App;

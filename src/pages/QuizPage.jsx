// QuizPage.jsx
// Focused active quiz mode. The answer checking and result shape are the same
// as the original MVP; this file mainly improves the mobile quiz experience.

import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import QuestionCard from '../components/QuestionCard';
import FeedbackPanel from '../components/FeedbackPanel';
import { getQuestionId } from '../helpers/progressStore';
import { checkAnswer } from '../helpers/scoreQuiz';
import { haptics } from '../helpers/haptics';
import { STAGGER_PAGE, STAGGER_ITEM } from '../helpers/stagger';

function QuizPage({
  group,
  sessionSize,
  progress,
  scoreVoiceEnabled,
  onToggleScoreVoice,
  studyMusicEnabled,
  onToggleStudyMusic,
  onExit,
  onComplete,
  onSaveQuestionMeta,
}) {
  const questions = useMemo(
    () => getSessionQuestions(group.questions, sessionSize),
    [group.questions, sessionSize]
  );

  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState([]);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [currentResult, setCurrentResult] = useState(null);

  const reduceMotion = useReducedMotion();

  // Accumulate results here so onComplete always receives the full list.
  const allResultsRef = useRef([]);
  const feedbackRef = useRef(null);
  const quizTopRef = useRef(null);

  const currentQuestion = questions[currentIndex];
  const currentQuestionId = currentQuestion ? getQuestionId(currentQuestion) : null;
  const currentQuestionMeta = currentQuestionId
    ? progress?.questionStats?.[currentQuestionId] || {}
    : {};
  const isLastQuestion = currentIndex === questions.length - 1;
  const isMatching = currentQuestion?.question_type === 'matching';
  const isMultiAnswer = currentQuestion?.question_type === 'multiple_choice';
  const hasChoices = (currentQuestion?.choices?.length ?? 0) > 0;
  const isAnswerable = hasChoices || isMatching;
  const canSubmit = isMatching || selectedAnswers.length > 0;
  const progressPercent = Math.round(((currentIndex + 1) / questions.length) * 100);

  // Entering quiz mode from a scrolled course list should start at the question.
  useEffect(() => {
    scrollQuizTopIntoView(quizTopRef, 'auto');
  }, []);

  // After submit, bring the result/explanation into view above the sticky action bar.
  useEffect(() => {
    if (!isSubmitted || !feedbackRef.current) return;

    const scrollTimer = window.setTimeout(() => {
      feedbackRef.current?.scrollIntoView({
        behavior: getScrollBehavior(),
        block: 'start',
      });
    }, 80);

    return () => window.clearTimeout(scrollTimer);
  }, [isSubmitted, currentIndex]);

  function handleSelectAnswer(answerText) {
    if (isSubmitted) return;

    if (isMultiAnswer) {
      setSelectedAnswers(prev =>
        prev.includes(answerText)
          ? prev.filter(answer => answer !== answerText)
          : [...prev, answerText]
      );
    } else {
      setSelectedAnswers([answerText]);
    }
  }

  function handleSubmit() {
    const answersToRecord = isMatching ? [] : selectedAnswers;

    if (!isMatching && answersToRecord.length === 0) return;

    const isCorrect = checkAnswer(currentQuestion, answersToRecord);

    if (isMatching) {
      haptics.tap();
    } else if (isCorrect) {
      haptics.success();
    } else {
      haptics.error();
    }

    recordCurrentQuestion(answersToRecord, isCorrect);
  }

  function handleSkip() {
    if (!isAnswerable) {
      handleNext();
      return;
    }

    recordCurrentQuestion([], false);
  }

  function recordCurrentQuestion(answersToRecord, isCorrect) {
    const result = {
      question: currentQuestion,
      selectedAnswers: answersToRecord,
      isCorrect,
    };

    allResultsRef.current = [...allResultsRef.current, result];
    setCurrentResult(result);
    setIsSubmitted(true);
  }

  function handleNext() {
    if (isLastQuestion) {
      onComplete(allResultsRef.current);
      return;
    }

    setCurrentIndex(prev => prev + 1);
    setSelectedAnswers([]);
    setIsSubmitted(false);
    setCurrentResult(null);
    scrollQuizTopIntoView(quizTopRef);
  }

  if (!currentQuestion) {
    return (
      <main className="quiz-page focused-quiz-page">
        <button className="quiz-close-button" type="button" onClick={onExit}>
          &lt;
        </button>
        <div className="warning-card">No questions found in this group.</div>
      </main>
    );
  }

  return (
    <motion.main
      className="quiz-page focused-quiz-page"
      variants={STAGGER_PAGE}
      initial={reduceMotion ? false : 'hidden'}
      animate="show"
    >
      <motion.header ref={quizTopRef} className="quiz-topbar" variants={STAGGER_ITEM}>
        <button className="quiz-close-button" type="button" onClick={onExit} aria-label="Exit quiz">
          &lt;
        </button>

        <div className="quiz-context">
          <p>{formatQuizContext(group)}</p>
        </div>

        <div className="quiz-count">
          Question {currentIndex + 1} / {questions.length}
        </div>
      </motion.header>

      <motion.div className="quiz-settings-row" variants={STAGGER_ITEM}>
        <QuizSettingToggle
          label="Score voice"
          enabled={scoreVoiceEnabled}
          onToggle={onToggleScoreVoice}
          ariaLabel="Toggle score voice"
        />
        <QuizSettingToggle
          label="Music"
          enabled={studyMusicEnabled}
          onToggle={onToggleStudyMusic}
          ariaLabel="Toggle music"
        />
      </motion.div>

      <motion.div className="quiz-progress-row" variants={STAGGER_ITEM}>
        <div
          className="progress-track"
          role="progressbar"
          aria-label="Quiz progress"
          aria-valuenow={progressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className="progress-fill" style={{ transform: `scaleX(${progressPercent / 100})` }} />
        </div>
        <span>{progressPercent}%</span>
      </motion.div>

      <motion.div variants={STAGGER_ITEM}>
        {isAnswerable ? (
          <QuestionCard
            question={currentQuestion}
            selectedAnswers={selectedAnswers}
            isSubmitted={isSubmitted}
            onSelectAnswer={handleSelectAnswer}
          />
        ) : (
          <div className="warning-card">
            <p>This question has no answer choices and is not a matching question.</p>
            {currentQuestion.question && (
              <p className="warning-card-detail">{cleanQuestionText(currentQuestion.question)}</p>
            )}
          </div>
        )}
      </motion.div>

      {isSubmitted && (
        <div ref={feedbackRef} className="feedback-anchor">
          <FeedbackPanel
            question={currentQuestion}
            isCorrect={currentResult?.isCorrect}
            isMatching={isMatching}
            selectedAnswers={currentResult?.selectedAnswers || []}
            questionMeta={currentQuestionMeta}
            onSaveQuestionMeta={meta => onSaveQuestionMeta?.(currentQuestion, meta, { group })}
          />
        </div>
      )}

      <motion.div className="quiz-actions" variants={STAGGER_ITEM}>
        {!isSubmitted && (
          <>
            <p className="quiz-action-helper">{getActionHelperText(isMultiAnswer, isMatching)}</p>
            <button className="btn btn-quiet" type="button" onClick={handleSkip}>
              Skip
            </button>
            <button
              className="btn btn-primary"
              type="button"
              onClick={handleSubmit}
              disabled={!canSubmit}
            >
              {isMatching ? 'Show Answer' : 'Submit Answer'}
              <span className="btn-arrow">-&gt;</span>
            </button>
          </>
        )}

        {isSubmitted && (
          <button className="btn btn-primary btn-wide" type="button" onClick={handleNext}>
            {isLastQuestion ? 'See Results' : 'Next Question'}
            <span className="btn-arrow">-&gt;</span>
          </button>
        )}
      </motion.div>
    </motion.main>
  );
}

function QuizSettingToggle({ label, enabled, onToggle, ariaLabel }) {
  return (
    <section className="score-voice-toggle-card">
      <div>
        <span className="score-voice-label">{label}</span>
        <strong>{enabled ? 'On' : 'Off'}</strong>
      </div>
      <button
        className={`toggle-switch ${enabled ? 'is-on' : ''}`}
        type="button"
        role="switch"
        aria-checked={enabled}
        aria-label={ariaLabel}
        onClick={onToggle}
      >
        <span className="toggle-switch__knob" />
      </button>
    </section>
  );
}

function getSessionQuestions(questions, sessionSize) {
  const shuffledQuestions = shuffleQuestions(questions);

  if (sessionSize === 'All') return shuffledQuestions;

  return shuffledQuestions.slice(0, sessionSize);
}

function shuffleQuestions(questions) {
  const shuffled = [...questions];

  for (let index = shuffled.length - 1; index > 0; index--) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    const currentQuestion = shuffled[index];

    shuffled[index] = shuffled[randomIndex];
    shuffled[randomIndex] = currentQuestion;
  }

  return shuffled;
}

function formatQuizContext(group) {
  if (group.source_type === 'exam') {
    return 'Exam Challenge - Mixed drill';
  }

  const courseLabel = (group.course || 'CCNA').replace(/CCNA(\d)/, 'CCNA $1');

  if (group.source_type === 'checkpoint') {
    return `${courseLabel} - Checkpoint`;
  }

  return `${courseLabel} - M${group.module} ${group.module_title}`;
}

function getActionHelperText(isMultiAnswer, isMatching) {
  if (isMatching) return 'Review the pairs, then show the answer.';
  if (isMultiAnswer) return 'Choose all correct answers.';
  return 'Choose one answer.';
}

function cleanQuestionText(text) {
  return (text || '').replace(/\[IMAGE:[^\]]*\]/g, '').trim();
}

function scrollQuizTopIntoView(quizTopRef, behavior = getScrollBehavior()) {
  window.requestAnimationFrame(() => {
    window.scrollTo({ top: 0, left: 0, behavior });

    if (behavior === 'auto') {
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    }
  });
}

function getScrollBehavior() {
  const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  return prefersReducedMotion ? 'auto' : 'smooth';
}

export default QuizPage;

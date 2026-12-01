import { useEffect, useRef } from 'react';
import { Icon } from '../components/Icon';
import { LESSON_XP_BY_KEY, lessonLabel, TRACKS } from '../data/curriculum';
import { comboTier, currentCombo, currentQuestion, parseLessonKey } from '../domain/rules/quiz';
import { useStreakByteStore } from '../store/useStreakByteStore';

const LETTERS = ['A', 'B', 'C', 'D'] as const;

function isEditableTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  return (
    el.tagName === 'INPUT' ||
    el.tagName === 'TEXTAREA' ||
    el.tagName === 'SELECT' ||
    el.isContentEditable
  );
}

export function QuizView() {
  const quiz = useStreakByteStore((s) => s.quiz);
  const selectQuizChoice = useStreakByteStore((s) => s.selectQuizChoice);
  const submitQuizAnswer = useStreakByteStore((s) => s.submitQuizAnswer);
  const nextQuizQuestion = useStreakByteStore((s) => s.nextQuizQuestion);
  const navigate = useStreakByteStore((s) => s.navigate);

  const questionCardRef = useRef<HTMLElement | null>(null);
  const choiceRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const nextBtnRef = useRef<HTMLButtonElement | null>(null);

  const question = quiz ? currentQuestion(quiz) : null;
  const questionId = question?.id;
  const choicesLength = question?.choices.length ?? 0;
  const submitted = quiz?.submitted ?? false;
  const selected = quiz?.selected ?? null;

  useEffect(() => {
    if (!questionId) return;
    questionCardRef.current?.focus({ preventScroll: true });
  }, [questionId]);

  useEffect(() => {
    if (!submitted) return;
    nextBtnRef.current?.focus({ preventScroll: true });
  }, [submitted]);

  useEffect(() => {
    if (!questionId) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || isEditableTarget(e.target)) return;

      if (!submitted && (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4')) {
        const idx = Number(e.key) - 1;
        if (idx < choicesLength) {
          e.preventDefault();
          selectQuizChoice(idx);
          choiceRefs.current[idx]?.focus();
        }
        return;
      }

      if (e.key === 'Enter') {
        const el = e.target as HTMLElement | null;
        const isEnabledButton = el?.tagName === 'BUTTON' && !(el as HTMLButtonElement).disabled;
        if (!submitted && selected !== null) {
          const selectedBtn = choiceRefs.current[selected];
          if (el?.tagName === 'A' || (isEnabledButton && el !== selectedBtn)) return;
          e.preventDefault();
          submitQuizAnswer();
        } else if (submitted) {
          if (el?.tagName === 'A' || isEnabledButton) return;
          e.preventDefault();
          nextQuizQuestion();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    questionId,
    choicesLength,
    submitted,
    selected,
    selectQuizChoice,
    submitQuizAnswer,
    nextQuizQuestion,
  ]);

  if (!quiz || !question) return null;

  const parsed = parseLessonKey(quiz.lessonKey);
  const track = parsed ? TRACKS[parsed.trackId as keyof typeof TRACKS] : undefined;
  const lesson = track && parsed ? track.lessons[parsed.number - 1] : undefined;
  const quizLabel = lesson && parsed ? lessonLabel(lesson, parsed.number - 1) : 'Knowledge check';

  const total = quiz.questions.length;
  const isLast = quiz.index === total - 1;
  const wasCorrect = quiz.submitted && quiz.selected === question.correctIndex;
  const streak = currentCombo(quiz.answers);
  const tier = comboTier(streak);
  const stepXp = Math.round((LESSON_XP_BY_KEY[quiz.lessonKey] ?? 120) / Math.max(1, total));

  return (
    <div className="w-full bg-panel">
      <div className="px-6 py-3.5 max-[760px]:px-4 border-b border-line bg-panel2 flex items-center justify-between gap-3 flex-wrap">
        <a
          href="#curriculum"
          onClick={(e) => {
            e.preventDefault();
            navigate('curriculum');
          }}
          className="inline-flex items-center justify-center gap-2 min-h-9 px-3.5 border border-line bg-panel text-ink font-bold text-[10.5px] uppercase tracking-[0.06em] no-underline hover:border-ink transition-colors"
        >
          <Icon name="back" className="w-4 h-4" />
          Exit
        </a>
        <div className="flex items-center gap-2 flex-wrap">
          {streak >= 2 && (
            <span
              className={`sb-pop inline-flex items-center gap-1.5 min-h-9 px-3 py-1 font-bold text-[10.5px] uppercase tracking-[0.06em] ${tier.overclocked
                  ? 'bg-cyan text-cyan-ink'
                  : 'border border-cyan text-cyan bg-panel'
                }`}
            >
              <Icon name="bolt" className="w-3.5 h-3.5" />
              {streak}x streak · {tier.label}
            </span>
          )}
          <span className="inline-flex items-center min-h-9 px-3.5 py-1 bg-[var(--dark-card)] text-white font-bold text-[10.5px] uppercase tracking-[0.06em]">
            Question <span className="num mx-1">{quiz.index + 1}</span> of{' '}
            <span className="num ml-1">{total}</span>
          </span>
        </div>
      </div>

      <div className="max-w-[900px] mx-auto px-6 py-7 max-[760px]:px-4">
        <div
          className="grid gap-1 mb-5"
          style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}
          aria-hidden="true"
        >
          {quiz.questions.map((q, idx) => {
            const answered = quiz.answers[idx];
            return (
              <i
                key={q.id}
                className={`h-2.5 ${answered
                    ? answered.correct
                      ? 'bg-green'
                      : 'bg-red'
                    : idx === quiz.index
                      ? 'bg-cyan'
                      : 'bg-panel3'
                  }`}
              />
            );
          })}
        </div>

        <section
          ref={questionCardRef}
          tabIndex={-1}
          key={question.id}
          className={`bg-panel border border-line p-6 max-[760px]:p-4 focus:outline-none ${quiz.submitted && !wasCorrect ? 'sb-shake' : ''
            }`}
        >
          <p className="m-0 mb-1.5 flex items-center gap-2 text-muted text-[10px] font-bold uppercase tracking-[0.09em]">
            <span className="w-1.5 h-1.5 bg-cyan inline-block" aria-hidden="true" />
            {quizLabel}
          </p>
          <h1 id="quiz-prompt" className="m-0 mb-5 font-head text-2xl font-bold leading-snug">
            {question.prompt}
          </h1>

          <div
            role="radiogroup"
            aria-labelledby="quiz-prompt"
            className="grid grid-cols-2 max-[720px]:grid-cols-1 gap-3.5"
          >
            {question.choices.map((choice, idx) => {
              const isSelected = quiz.selected === idx;
              const isCorrect = idx === question.correctIndex;
              const showCorrect = quiz.submitted && isCorrect;
              const showWrong = quiz.submitted && isSelected && !isCorrect;

              let rowClasses =
                'border-line bg-panel2/60 text-ink hover:border-cyan hover:bg-you/70';
              if (showCorrect) {
                rowClasses = 'border-green bg-green/15 text-ink';
              } else if (showWrong) {
                rowClasses = 'border-red bg-red/15 text-ink';
              } else if (quiz.submitted) {
                rowClasses = 'border-line bg-panel text-muted opacity-55';
              } else if (isSelected) {
                rowClasses = 'border-cyan bg-you text-ink';
              }

              return (
                <button
                  key={choice}
                  ref={(el) => {
                    choiceRefs.current[idx] = el;
                  }}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={quiz.submitted}
                  onClick={() => selectQuizChoice(idx)}
                  onKeyDown={(e) => {
                    if (quiz.submitted) return;
                    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
                      e.preventDefault();
                      choiceRefs.current[(idx + 1) % question.choices.length]?.focus();
                    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
                      e.preventDefault();
                      choiceRefs.current[
                        (idx - 1 + question.choices.length) % question.choices.length
                      ]?.focus();
                    }
                  }}
                  className={`w-full min-h-[78px] text-left grid grid-cols-[40px_minmax(0,1fr)] items-center gap-3.5 px-4 py-4 border-2 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan ${rowClasses} ${quiz.submitted ? 'cursor-default' : 'cursor-pointer'
                    }`}
                >
                  <span
                    aria-hidden="true"
                    className={`grid place-items-center w-10 h-10 border-2 font-extrabold text-sm font-mono shrink-0 ${showCorrect
                        ? 'bg-green text-green-ink border-green'
                        : showWrong
                          ? 'bg-red text-white border-red'
                          : isSelected && !quiz.submitted
                            ? 'bg-cyan text-cyan-ink border-cyan'
                            : 'bg-panel text-muted border-line'
                      }`}
                  >
                    {LETTERS[idx]}
                  </span>
                  <div className="grid gap-1 min-w-0">
                    <span className="text-[15px] sm:text-base font-semibold leading-snug">
                      {choice}
                    </span>
                    {showCorrect && (
                      <span className="inline-flex items-center gap-1 text-green font-bold text-xs uppercase tracking-[0.05em]">
                        <Icon name="check" className="w-3.5 h-3.5" strokeWidth={2.5} />
                        Correct answer
                      </span>
                    )}
                    {showWrong && (
                      <span className="text-red font-bold text-xs uppercase tracking-[0.05em]">
                        Your answer
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {quiz.submitted && (
            <div
              role="status"
              className="mt-5 p-4 border border-line bg-panel2 flex items-start justify-between gap-3"
            >
              <div className="text-[13px]">
                <b className={`uppercase tracking-[0.05em] ${wasCorrect ? 'text-green' : 'text-red'}`}>
                  {wasCorrect ? 'Correct!' : 'Not quite.'}
                </b>{' '}
                <span className="text-muted">{question.explanation}</span>
              </div>
              {wasCorrect && (
                <span className="sb-xp-float shrink-0 px-2.5 py-1 bg-green/15 border border-green text-green font-bold text-[10.5px] num">
                  +{stepXp} XP
                </span>
              )}
            </div>
          )}

          <div className="mt-5 flex items-center justify-between gap-3 flex-wrap">
            <span className="max-[760px]:hidden text-[11px] text-muted">
              Keys 1–4 to pick · Tab to switch · Enter to continue
            </span>
            {!quiz.submitted ? (
              <button
                key="check"
                type="button"
                disabled={quiz.selected === null}
                onClick={submitQuizAnswer}
                className="sb-cut ml-auto inline-flex items-center justify-center gap-2 min-h-11 px-5 border border-cyan bg-cyan text-cyan-ink font-bold text-[11px] uppercase tracking-[0.06em] cursor-pointer transition-colors hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed"
              >
                Check answer
              </button>
            ) : (
              <button
                key="next"
                ref={nextBtnRef}
                type="button"
                autoFocus
                onClick={nextQuizQuestion}
                className="sb-cut ml-auto inline-flex items-center justify-center gap-2 min-h-11 px-5 border border-[var(--dark-card)] bg-[var(--dark-card)] text-white font-bold text-[11px] uppercase tracking-[0.06em] cursor-pointer hover:opacity-90"
              >
                {isLast ? 'See results' : 'Next question'}
              </button>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

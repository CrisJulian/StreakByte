import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DuelSubscription } from '../application/ports';
import { playSfx } from '../audio/soundEffects';
import { CornerBrackets } from '../components/ByteMascotSvg';
import { services } from '../composition';
import { LESSON_XP_BY_KEY } from '../data/curriculum';
import { formatXp } from '../data/leaderboard';
import { ARENA_SCENARIO_BY_ID } from '../data/arenaScenarios';
import { getQuizQuestionById } from '../data/quizBank';
import { resolveArenaQuestion } from '../domain/rules/arenaQuestions';
import {
  buildBotDuelAnswers,
  buildDuelReview,
  calculateStreakSpeedBonusMs,
  canAffordWager,
  canEnterStreakWager,
  DUEL_WAGER_OPTIONS,
  formatDuelTime,
  FULL_BYTE_BONUS_XP,
  MAX_STREAK_SHIELDS,
  STREAK_WAGER_REWARD_XP,
  type DuelReviewStatus,
  type DuelTrack,
  type DuelWagerMode,
} from '../domain/rules/duel';
import { calculateTotalXp, effectiveStreak, localDayString } from '../domain/rules/xp';
import { LOCAL_TEST_DUEL_ID, useStreakByteStore } from '../store/useStreakByteStore';
import { PracticeView } from './PracticeView';

const LETTERS = ['A', 'B', 'C', 'D'] as const;

const TRACK_LABELS: Record<DuelTrack, string> = {
  hw: 'Hardware',
  net: 'Networking',
  mixed: 'Mixed',
};

const REVIEW_STATUS_META: Record<DuelReviewStatus, { label: string; badgeClass: string }> = {
  correct: {
    label: 'Correct',
    badgeClass: 'border-green bg-green/15 text-green',
  },
  wrong: {
    label: 'Wrong',
    badgeClass: 'border-red bg-red/15 text-red',
  },
  unanswered: {
    label: 'Unanswered',
    badgeClass: 'border-line bg-panel text-muted',
  },
};

function formatReviewChoice(
  choice: number | null,
  choices: readonly string[],
  status: DuelReviewStatus,
): string {
  if (choice !== null && choices[choice] !== undefined) {
    return `${LETTERS[choice] ?? choice + 1} · ${choices[choice]}`;
  }
  if (status === 'correct') return 'Answered correctly';
  if (status === 'wrong') return 'Answered incorrectly';
  return 'No answer recorded';
}

function BinaryByteBar({
  total,
  bits,
  dark = false,
}: {
  total: number;
  bits: readonly (0 | 1 | undefined)[];
  dark?: boolean;
}) {
  return (
    <div className="grid grid-cols-8 gap-1 mt-2" aria-hidden="true">
      {Array.from({ length: total }, (_, idx) => {
        const bit = bits[idx];
        return (
          <span
            key={idx}
            className={`h-6 border text-xs font-mono font-bold grid place-items-center transition-colors ${bit === 1
              ? 'border-green bg-green/20 text-green'
              : bit === 0
                ? 'border-red bg-red/20 text-red'
                : dark
                  ? 'border-white/20 bg-white/10 text-white/60'
                  : 'border-line bg-panel2 text-muted'
              }`}
          >
            {bit === undefined ? '_' : bit}
          </span>
        );
      })}
    </div>
  );
}

export function ArenaView() {
  const arenaTab = useStreakByteStore((s) => s.arenaTab);
  const setArenaTab = useStreakByteStore((s) => s.setArenaTab);
  const authUser = useStreakByteStore((s) => s.authUser);
  const isGuest = useStreakByteStore((s) => s.isGuest);
  const completions = useStreakByteStore((s) => s.completions);
  const streak = useStreakByteStore((s) => s.streak);
  const labBonusXp = useStreakByteStore((s) => s.labBonusXp);
  const xpSpent = useStreakByteStore((s) => s.xpSpent);
  const soundEnabled = useStreakByteStore((s) => s.profileSettings.soundEffects);
  const classrooms = useStreakByteStore((s) => s.classrooms);
  const storeSelectedClassroomId = useStreakByteStore((s) => s.selectedClassroomId);
  const arenaStats = useStreakByteStore((s) => s.arenaStats);
  const activeDuel = useStreakByteStore((s) => s.activeDuel);
  const openClassroomDuels = useStreakByteStore((s) => s.openClassroomDuels);
  const opponentProgress = useStreakByteStore((s) => s.opponentProgress);
  const refreshClassroomDuels = useStreakByteStore((s) => s.refreshClassroomDuels);
  const createDuelRoom = useStreakByteStore((s) => s.createDuelRoom);
  const startBotTestDuel = useStreakByteStore((s) => s.startBotTestDuel);
  const joinDuelRoom = useStreakByteStore((s) => s.joinDuelRoom);
  const setDuelReady = useStreakByteStore((s) => s.setDuelReady);
  const submitDuelResult = useStreakByteStore((s) => s.submitDuelResult);
  const cancelOrForfeitDuel = useStreakByteStore((s) => s.cancelOrForfeitDuel);
  const setActiveDuel = useStreakByteStore((s) => s.setActiveDuel);
  const setOpponentProgress = useStreakByteStore((s) => s.setOpponentProgress);
  const showToast = useStreakByteStore((s) => s.showToast);

  const availableXp = calculateTotalXp(completions, LESSON_XP_BY_KEY, labBonusXp, xpSpent);
  const activeStreakDays = effectiveStreak(streak, localDayString());
  const canStreakWager = canEnterStreakWager(activeStreakDays);

  const [track, setTrack] = useState<DuelTrack>('mixed');
  const [wagerMode, setWagerMode] = useState<DuelWagerMode>('xp');
  const [wagerXp, setWagerXp] = useState<number>(0);
  const [selectedClassroomId, setSelectedClassroomId] = useState<string>(() => {
    if (storeSelectedClassroomId && classrooms.some((c) => c.id === storeSelectedClassroomId)) {
      return storeSelectedClassroomId;
    }
    return classrooms[0]?.id ?? '';
  });
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [refreshingChallenges, setRefreshingChallenges] = useState(false);
  const hasCustomScopeRef = useRef(false);

  const [qIndex, setQIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [bits, setBits] = useState<Array<0 | 1>>([]);
  const [myAnswers, setMyAnswers] = useState<Array<number | null>>([]);
  const [reviewFilter, setReviewFilter] = useState<'all' | 'missed' | 'correct'>('all');
  const [answerStreak, setAnswerStreak] = useState(0);
  const [maxAnswerStreak, setMaxAnswerStreak] = useState(0);
  const [pickedChoice, setPickedChoice] = useState<number | null>(null);
  const [localDone, setLocalDone] = useState(false);
  const [localElapsedMs, setLocalElapsedMs] = useState<number | null>(null);
  const [localBonusMs, setLocalBonusMs] = useState(0);
  const [submitState, setSubmitState] = useState<'idle' | 'submitting' | 'failed'>('idle');
  const [nowMs, setNowMs] = useState(() => Date.now());

  const subRef = useRef<DuelSubscription | null>(null);
  const pendingSubmissionRef = useRef<{
    score: number;
    timeMs: number;
    answers: Array<number | null>;
  } | null>(null);
  const inFlightSubmitRef = useRef(false);

  const isTestDuel = activeDuel?.id === LOCAL_TEST_DUEL_ID;

  useEffect(() => {
    setQIndex(0);
    setScore(0);
    setBits([]);
    setMyAnswers([]);
    setReviewFilter('all');
    setAnswerStreak(0);
    setMaxAnswerStreak(0);
    setPickedChoice(null);
    setLocalDone(false);
    setLocalElapsedMs(null);
    setLocalBonusMs(0);
    setSubmitState('idle');
    pendingSubmissionRef.current = null;
    inFlightSubmitRef.current = false;
    setOpponentProgress(null);
  }, [activeDuel?.id, activeDuel?.startedAt, setOpponentProgress]);

  useEffect(() => {
    if (wagerMode === 'xp' && !canAffordWager(availableXp, wagerXp)) {
      setWagerXp(0);
    }
    if (wagerMode === 'streak' && !canStreakWager) {
      setWagerMode('xp');
    }
  }, [availableXp, wagerXp, wagerMode, canStreakWager]);

  useEffect(() => {
    const validIds = new Set(classrooms.map((c) => c.id));
    if (selectedClassroomId && !validIds.has(selectedClassroomId)) {
      setSelectedClassroomId(
        storeSelectedClassroomId && validIds.has(storeSelectedClassroomId)
          ? storeSelectedClassroomId
          : (classrooms[0]?.id ?? ''),
      );
      return;
    }
    if (!hasCustomScopeRef.current && selectedClassroomId === '' && classrooms.length > 0) {
      setSelectedClassroomId(
        storeSelectedClassroomId && validIds.has(storeSelectedClassroomId)
          ? storeSelectedClassroomId
          : classrooms[0].id,
      );
    }
  }, [classrooms, storeSelectedClassroomId, selectedClassroomId]);

  const classroomIdsKey = useMemo(
    () =>
      classrooms
        .map((c) => c.id)
        .sort()
        .join(','),
    [classrooms],
  );

  useEffect(() => {
    if (arenaTab !== 'duel' || isGuest || !authUser || activeDuel || !classroomIdsKey) {
      return undefined;
    }

    const ids = classroomIdsKey.split(',');
    void refreshClassroomDuels();
    const unsubscribe = services.duel.subscribeClassroomDuels(ids, () => {
      void refreshClassroomDuels();
    });
    const timer = setInterval(() => {
      void refreshClassroomDuels();
    }, 5000);

    return () => {
      unsubscribe();
      clearInterval(timer);
    };
  }, [arenaTab, isGuest, authUser, activeDuel, classroomIdsKey, refreshClassroomDuels]);

  const playerId = authUser?.id || 'local-guest';
  const isHost = Boolean(activeDuel && activeDuel.hostId === playerId);
  const myServerScore = activeDuel ? (isHost ? activeDuel.hostScore : activeDuel.guestScore) : null;
  const myServerTimeMs = activeDuel ? (isHost ? activeDuel.hostTimeMs : activeDuel.guestTimeMs) : null;
  const effectivelyDone = localDone || myServerScore !== null;
  const isMatchActive = activeDuel?.status === 'active';

  const duelQuestions = useMemo(
    () =>
      (activeDuel?.questionIds ?? [])
        .map((id) => resolveArenaQuestion(id, ARENA_SCENARIO_BY_ID, getQuizQuestionById))
        .filter((item): item is NonNullable<typeof item> => Boolean(item)),
    [activeDuel?.questionIds],
  );

  useEffect(() => {
    if (!activeDuel || activeDuel.id !== LOCAL_TEST_DUEL_ID || activeDuel.status !== 'active') {
      return undefined;
    }

    let step = 0;
    const total = duelQuestions.length;
    const plannedBotAnswers = buildBotDuelAnswers(duelQuestions);
    const botBits: Array<0 | 1> = [];
    const botChoices: Array<number | null> = [];
    let botScore = 0;
    let botStreak = 0;

    const timer = setInterval(() => {
      if (step >= total) return;
      const question = duelQuestions[step];
      const botChoice = plannedBotAnswers[step] ?? null;
      const bit: 0 | 1 =
        question && botChoice !== null
          ? botChoice === question.correctIndex
            ? 1
            : 0
          : (step + 1) % 4 === 0
            ? 0
            : 1;
      step += 1;
      botBits.push(bit);
      botChoices.push(botChoice);
      if (bit === 1) {
        botScore += 1;
        botStreak += 1;
      } else {
        botStreak = 0;
      }
      setOpponentProgress({
        userId: 'byte-bot',
        answered: step,
        total,
        score: botScore,
        bits: [...botBits],
        choices: [...botChoices],
        answerStreak: botStreak,
        finished: step >= total,
      });
    }, 2400);

    return () => clearInterval(timer);
  }, [activeDuel?.id, activeDuel?.status, duelQuestions, setOpponentProgress]);

  useEffect(() => {
    if (!activeDuel || activeDuel.id === LOCAL_TEST_DUEL_ID || isGuest || !authUser) {
      subRef.current = null;
      return undefined;
    }

    const duelId = activeDuel.id;
    const sub = services.duel.subscribeDuel(duelId, {
      onRoomUpdate: (room) => {
        setActiveDuel(room);
      },
      onOpponentProgress: (progress) => {
        if (progress.userId !== authUser.id) {
          setOpponentProgress(progress);
        }
      },
    });
    subRef.current = sub;

    return () => {
      sub.unsubscribe();
      subRef.current = null;
    };
  }, [activeDuel?.id, authUser?.id, isGuest, setActiveDuel, setOpponentProgress]);

  useEffect(() => {
    if (!activeDuel || activeDuel.id === LOCAL_TEST_DUEL_ID || isGuest || !authUser) {
      return undefined;
    }
    if (activeDuel.status !== 'waiting' && activeDuel.status !== 'active') {
      return undefined;
    }

    const duelId = activeDuel.id;
    const poll = () => {
      void services.duel
        .getDuel(duelId)
        .then((room) => {
          if (room) setActiveDuel(room);
        })
        .catch(() => undefined);
    };
    const timer = setInterval(poll, 1500);
    return () => clearInterval(timer);
  }, [activeDuel?.id, activeDuel?.status, authUser?.id, isGuest, setActiveDuel]);

  useEffect(() => {
    if (!isMatchActive || isTestDuel || typeof window === 'undefined') return undefined;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isMatchActive, isTestDuel]);

  useEffect(() => {
    if (activeDuel?.status !== 'active' || effectivelyDone) return undefined;
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 100);
    return () => clearInterval(id);
  }, [activeDuel?.status, activeDuel?.startedAt, effectivelyDone]);

  const submitLockedResult = useCallback(
    async (payload: { score: number; timeMs: number; answers: Array<number | null> }) => {
      if (inFlightSubmitRef.current) return;
      inFlightSubmitRef.current = true;
      setSubmitState('submitting');
      try {
        const ok = await submitDuelResult(payload.score, payload.timeMs, payload.answers);
        if (ok) {
          pendingSubmissionRef.current = null;
          setSubmitState('idle');
          subRef.current?.notifySync();
        } else {
          setSubmitState('failed');
        }
      } finally {
        inFlightSubmitRef.current = false;
      }
    },
    [submitDuelResult],
  );

  useEffect(() => {
    if (
      activeDuel?.status !== 'active' ||
      isTestDuel ||
      !localDone ||
      myServerScore !== null ||
      submitState !== 'failed' ||
      !pendingSubmissionRef.current
    ) {
      return undefined;
    }

    const timer = setTimeout(() => {
      const pending = pendingSubmissionRef.current;
      if (pending) {
        void submitLockedResult(pending);
      }
    }, 3000);
    return () => clearTimeout(timer);
  }, [activeDuel?.status, isTestDuel, localDone, myServerScore, submitState, submitLockedResult]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    await createDuelRoom({
      track,
      wagerXp: wagerMode === 'streak' ? 0 : wagerXp,
      wagerMode,
      classroomId: selectedClassroomId || null,
    });
    setBusy(false);
  };

  const handleJoin = async (code: string) => {
    if (busy || !code.trim()) return;
    setBusy(true);
    const ok = await joinDuelRoom(code);
    if (ok) {
      setJoinCodeInput('');
      subRef.current?.notifySync();
    }
    setBusy(false);
  };

  const handleToggleReady = async () => {
    if (!activeDuel || !authUser || busy) return;
    const isHost = activeDuel.hostId === authUser.id;
    const currentlyReady = isHost ? activeDuel.hostReady : activeDuel.guestReady;
    setBusy(true);
    await setDuelReady(!currentlyReady);
    subRef.current?.notifySync();
    setBusy(false);
  };

  const handleCopyCode = (code: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(code).catch(() => undefined);
    }
    showToast(`Copied room code ${code}`);
  };

  const handleRefreshClassroomDuels = async () => {
    if (refreshingChallenges) return;
    setRefreshingChallenges(true);
    try {
      await refreshClassroomDuels({ syncClassrooms: true, notify: true });
    } finally {
      setRefreshingChallenges(false);
    }
  };

  const handlePickAnswer = (choiceIdx: number) => {
    if (!activeDuel || pickedChoice !== null || localDone) return;
    const q = duelQuestions[qIndex];
    if (!q) return;
    const playerId = authUser?.id || 'local-guest';

    const correct = choiceIdx === q.correctIndex;
    const nextScore = score + (correct ? 1 : 0);
    const nextBits: Array<0 | 1> = [...bits, correct ? 1 : 0];
    const nextAnswers: Array<number | null> = [...myAnswers, choiceIdx];
    const nextAnswerStreak = correct ? answerStreak + 1 : 0;
    const nextMaxAnswerStreak = Math.max(maxAnswerStreak, nextAnswerStreak);
    const nextAnswered = qIndex + 1;
    const isLast = nextAnswered >= duelQuestions.length;

    setPickedChoice(choiceIdx);
    setScore(nextScore);
    setBits(nextBits);
    setMyAnswers(nextAnswers);
    setAnswerStreak(nextAnswerStreak);
    setMaxAnswerStreak(nextMaxAnswerStreak);

    if (!correct) {
      playSfx('error', { enabled: soundEnabled });
    } else if (nextAnswerStreak >= 2) {
      playSfx('combo', { enabled: soundEnabled, combo: nextAnswerStreak });
    } else {
      playSfx('snap', { enabled: soundEnabled });
    }

    subRef.current?.sendProgress({
      userId: playerId,
      answered: nextAnswered,
      total: duelQuestions.length,
      score: nextScore,
      bits: nextBits,
      choices: nextAnswers,
      answerStreak: nextAnswerStreak,
      finished: isLast,
    });

    const startMs = activeDuel.startedAt ? Date.parse(activeDuel.startedAt) : Date.now();
    const rawElapsedMs = Math.max(500, Date.now() - startMs);
    const bonusMs = calculateStreakSpeedBonusMs(nextMaxAnswerStreak);
    const effectiveElapsedMs = Math.max(500, rawElapsedMs - bonusMs);

    setTimeout(() => {
      if (isLast) {
        const payload = {
          score: nextScore,
          timeMs: effectiveElapsedMs,
          answers: nextAnswers,
        };
        pendingSubmissionRef.current = payload;
        setLocalDone(true);
        setLocalElapsedMs(effectiveElapsedMs);
        setLocalBonusMs(bonusMs);
        void submitLockedResult(payload);
      } else {
        setQIndex(nextAnswered);
        setPickedChoice(null);
      }
    }, 260);
  };

  const classroomNameById = useMemo(
    () => new Map(classrooms.map((c) => [c.id, c.name])),
    [classrooms],
  );

  const opponentName = activeDuel
    ? isHost
      ? activeDuel.guestName || 'Opponent'
      : activeDuel.hostName
    : 'Opponent';
  const myRoomReady = activeDuel ? (isHost ? activeDuel.hostReady : activeDuel.guestReady) : false;

  const startMs = activeDuel?.startedAt ? Date.parse(activeDuel.startedAt) : nowMs;
  const countdownSec = Math.max(0, Math.ceil((startMs - nowMs) / 1000));
  const sprintElapsedMs = Math.max(0, nowMs - startMs);
  const frozenElapsedMs = localElapsedMs ?? myServerTimeMs;
  const liveBonusMs = calculateStreakSpeedBonusMs(maxAnswerStreak);

  const currentDuelQuestion = duelQuestions[qIndex];
  const canAnswerDuel = Boolean(
    isMatchActive && countdownSec === 0 && !effectivelyDone && currentDuelQuestion,
  );
  const questionCardRef = useRef<HTMLDivElement | null>(null);
  const pickAnswerRef = useRef<(idx: number) => void>(() => { });
  pickAnswerRef.current = handlePickAnswer;

  useEffect(() => {
    if (!canAnswerDuel) return;
    questionCardRef.current?.focus({ preventScroll: true });
  }, [canAnswerDuel, qIndex, activeDuel?.id]);

  useEffect(() => {
    if (!canAnswerDuel || pickedChoice !== null) return undefined;
    const choiceCount = currentDuelQuestion?.choices.length ?? 0;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (
        el &&
        (el.tagName === 'INPUT' ||
          el.tagName === 'TEXTAREA' ||
          el.tagName === 'SELECT' ||
          el.isContentEditable)
      ) {
        return;
      }
      if (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4') {
        const idx = Number(e.key) - 1;
        if (idx < choiceCount) {
          e.preventDefault();
          pickAnswerRef.current(idx);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canAnswerDuel, pickedChoice, currentDuelQuestion]);

  return (
    <div className="w-full bg-panel">
      {!isMatchActive && (
        <div className="p-6 max-[760px]:p-4 border-b border-line flex justify-between items-end gap-4 flex-wrap">
          <div>
            <h1 className="m-0 sb-page-title text-[32px]">
              Arena
            </h1>
            <p className="mt-1.5 mb-0 text-muted text-[12px]">
              {arenaTab === 'duel'
                ? 'Race 8-bit Bytes 1v1 on accuracy and speed. Build Win Streaks and earn Streak Shields.'
                : 'Review missed topics and keep your lessons sharp.'}
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <span
              className="num inline-flex items-center px-3 py-2 border border-line bg-panel2 text-[10.5px] font-bold uppercase tracking-[0.05em] text-cyan"
              title="Available XP to wager"
            >
              {formatXp(availableXp)} XP available
            </span>

            <div
              role="group"
              aria-label="Arena mode"
              className="inline-flex border border-ink bg-panel"
            >
              <button
                type="button"
                aria-pressed={arenaTab === 'duel'}
                onClick={() => setArenaTab('duel')}
                className={`min-h-10 px-4 border-0 font-bold text-[10.5px] uppercase tracking-[0.06em] cursor-pointer transition-colors ${arenaTab === 'duel'
                  ? 'bg-cyan text-cyan-ink'
                  : 'bg-transparent text-ink hover:bg-panel2'
                  }`}
              >
                Live 1v1 Duels
              </button>
              <button
                type="button"
                disabled={isMatchActive}
                aria-pressed={arenaTab === 'practice'}
                onClick={() => setArenaTab('practice')}
                className={`min-h-10 px-4 border-0 border-l border-ink font-bold text-[10.5px] uppercase tracking-[0.06em] transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${arenaTab === 'practice'
                  ? 'bg-cyan text-cyan-ink'
                  : 'bg-transparent text-ink hover:bg-panel2 cursor-pointer'
                  }`}
              >
                Solo Practice
              </button>
            </div>
          </div>
        </div>
      )}

      {arenaTab === 'duel' && !isGuest && authUser && !isMatchActive && (
        <section
          aria-label="Your Arena record"
          className="grid grid-cols-4 max-[760px]:grid-cols-2 border-b border-line"
        >
          <div className="p-4 border-r border-line max-[760px]:border-b">
            <small className="block text-[10px] font-bold uppercase tracking-[0.08em] text-muted">
              Win Streak
            </small>
            <b className="num font-disp text-2xl text-cyan mt-1 block">
              {arenaStats.winStreak} {arenaStats.winStreak > 0 ? '🔥' : ''}
            </b>
          </div>
          <div
            className="p-4 border-r max-[760px]:border-r-0 max-[760px]:border-b border-line"
            title="Streak Shields absorb 1 duel loss to save your Win Streak. Earn on Streak Breaker wins or 3-win milestones."
          >
            <small className="block text-[10px] font-bold uppercase tracking-[0.08em] text-muted">
              Win Streak Shields
            </small>
            <b className="num font-disp text-2xl text-ink mt-1 block">
              {arenaStats.streakShields} / {MAX_STREAK_SHIELDS}
            </b>
          </div>
          <div className="p-4 border-r border-line">
            <small className="block text-[10px] font-bold uppercase tracking-[0.08em] text-muted">
              1v1 Record
            </small>
            <b className="num font-disp text-2xl mt-1 block">
              {arenaStats.wins}W – {arenaStats.losses}L
            </b>
          </div>
          <div className="p-4">
            <small className="block text-[10px] font-bold uppercase tracking-[0.08em] text-muted">
              Best Win Streak
            </small>
            <b className="num font-disp text-2xl mt-1 block">{arenaStats.bestStreak}</b>
          </div>
        </section>
      )}

      {arenaTab === 'practice' ? (
        <PracticeView />
      ) : (isGuest || !authUser) && !activeDuel ? (
        <div className="p-6 max-[760px]:p-4">
          <section className="p-6 border border-line bg-panel2 grid gap-4 max-w-[640px] mx-auto">
            <h2 className="m-0 font-head text-lg font-bold">Sign in with Google for Live 1v1 Duels</h2>
            <p className="m-0 text-xs text-muted">
              Guest mode runs offline and cannot connect to live 1v1 rooms or wager XP. Sign in with
              Google to challenge classmates, train in Solo Practice, or preview the 8-bit Arena
              questions in Test Mode.
            </p>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => startBotTestDuel('mixed')}
                className="sb-cut min-h-10 px-4 border border-cyan bg-cyan text-cyan-ink font-bold text-[11px] uppercase tracking-[0.06em] cursor-pointer hover:brightness-110"
              >
                Test 1v1 vs BYTE Bot
              </button>
              <button
                type="button"
                onClick={() => setArenaTab('practice')}
                className="min-h-10 px-4 border border-line bg-panel text-ink font-bold text-[11px] uppercase tracking-[0.06em] cursor-pointer hover:border-ink"
              >
                Open Solo Practice
              </button>
            </div>
          </section>
        </div>
      ) : !activeDuel ? (
        <div className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] max-[960px]:grid-cols-1 items-stretch">
          <form
            onSubmit={(e) => void handleCreate(e)}
            className="p-6 max-[760px]:p-4 border-r border-line max-[960px]:border-r-0 max-[960px]:border-b grid gap-4 content-start"
          >
            <div>
              <h2 className="m-0 font-head text-lg font-bold">Create an 8-Bit 1v1 Duel</h2>
            </div>

            <div>
              <span className="block mb-2 text-[10px] font-bold uppercase tracking-[0.07em] text-muted">
                Topic track
              </span>
              <div className="grid grid-cols-3 border border-ink bg-panel">
                {(['hw', 'net', 'mixed'] as const).map((t, idx) => (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={track === t}
                    onClick={() => setTrack(t)}
                    className={`min-h-10 px-3 border-0 text-[10.5px] font-bold uppercase tracking-[0.06em] cursor-pointer transition-colors ${idx > 0 ? 'border-l border-ink' : ''
                      } ${track === t
                        ? 'bg-cyan text-cyan-ink'
                        : 'bg-panel text-ink hover:bg-panel2'
                      }`}
                  >
                    {TRACK_LABELS[t]}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block mb-2 text-[10px] font-bold uppercase tracking-[0.07em] text-muted">
                Wager stakes
              </span>
              <div className="grid grid-cols-4 max-[640px]:grid-cols-2 gap-1.5">
                {DUEL_WAGER_OPTIONS.map((w) => {
                  const affordable = canAffordWager(availableXp, w);
                  const selected = wagerMode === 'xp' && wagerXp === w;
                  return (
                    <button
                      key={w}
                      type="button"
                      disabled={!affordable}
                      aria-pressed={selected}
                      onClick={() => {
                        setWagerMode('xp');
                        setWagerXp(w);
                      }}
                      className={`min-h-10 px-2 border text-[10.5px] font-bold uppercase tracking-[0.04em] cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${selected
                        ? 'bg-cyan text-cyan-ink border-cyan'
                        : 'bg-panel text-ink border-line hover:border-ink'
                        }`}
                    >
                      {w === 0 ? 'Friendly (0 XP)' : `${w} XP`}
                    </button>
                  );
                })}
                <button
                  type="button"
                  disabled={!canStreakWager}
                  aria-pressed={wagerMode === 'streak'}
                  onClick={() => setWagerMode('streak')}
                  className={`min-h-10 px-2 border text-[10.5px] font-bold uppercase tracking-[0.04em] cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${wagerMode === 'streak'
                    ? 'bg-cyan text-cyan-ink border-cyan'
                    : 'bg-panel text-ink border-line hover:border-ink'
                    }`}
                >
                  🔥 Streak Breaker
                </button>
              </div>
              <small className="block mt-1.5 text-[11px] text-muted">
                {wagerMode === 'streak'
                  ? `Both players stake their Daily Streak: winner earns +${STREAK_WAGER_REWARD_XP} XP & +1 Streak Shield; loser’s Daily Streak breaks (unless saved by a Shield).`
                  : !canStreakWager
                    ? 'Finish 1 lesson today to unlock Streak Breaker wagers.'
                    : 'Choose Friendly (0 XP), stake XP, or risk your Daily Streak.'}
              </small>
            </div>

            <div>
              <label
                htmlFor="duel-scope"
                className="block mb-2 text-[10px] font-bold uppercase tracking-[0.07em] text-muted"
              >
                Invite scope
              </label>
              <select
                id="duel-scope"
                value={selectedClassroomId}
                onChange={(e) => {
                  hasCustomScopeRef.current = true;
                  setSelectedClassroomId(e.target.value);
                }}
                className="w-full min-h-10 px-3 border border-line bg-bg text-ink text-xs focus-visible:outline-none focus-visible:border-ink"
              >
                <option value="">Private room code only</option>
                {classrooms.map((room) => (
                  <option key={room.id} value={room.id}>
                    Classroom: {room.name} ({room.joinCode})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="submit"
                disabled={busy}
                className="sb-cut flex-1 min-h-11 px-5 border border-cyan bg-cyan text-cyan-ink font-bold text-[11px] uppercase tracking-[0.06em] cursor-pointer hover:brightness-110 disabled:opacity-50"
              >
                {busy ? 'Creating room…' : 'Create 1v1 Room'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => startBotTestDuel(track)}
                className="min-h-11 px-4 border border-line bg-panel text-ink font-bold text-[11px] uppercase tracking-[0.06em] cursor-pointer hover:border-ink disabled:opacity-50"
              >
                Test 1v1 vs BYTE Bot
              </button>
            </div>
          </form>

          <div className="p-6 max-[760px]:p-4 bg-panel2 grid gap-4 content-start">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleJoin(joinCodeInput);
              }}
              className="bg-panel border border-line p-5 grid gap-3"
            >
              <h2 className="m-0 font-head text-lg font-bold">Join by Room Code</h2>
              <div className="flex gap-2">
                <input
                  value={joinCodeInput}
                  onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                  placeholder="Enter 6-char code"
                  maxLength={8}
                  aria-label="Duel room code"
                  className="flex-1 min-w-0 min-h-10 px-3 border border-line bg-bg text-ink text-xs font-mono uppercase focus-visible:outline-none focus-visible:border-ink"
                />
                <button
                  type="submit"
                  disabled={busy || !joinCodeInput.trim()}
                  className="sb-cut-sm min-h-10 px-4 border border-cyan bg-cyan text-cyan-ink text-[11px] font-bold uppercase tracking-[0.06em] cursor-pointer disabled:opacity-50"
                >
                  Join Duel
                </button>
              </div>
            </form>

            <section className="bg-panel border border-line p-5 grid gap-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="m-0 font-head text-lg font-bold">Classroom Challenges</h2>
                <button
                  type="button"
                  disabled={refreshingChallenges}
                  onClick={() => void handleRefreshClassroomDuels()}
                  className="min-h-8 px-2.5 border border-line bg-panel2 text-[10px] font-bold uppercase tracking-[0.06em] text-muted hover:text-ink cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {refreshingChallenges ? 'Refreshing…' : 'Refresh'}
                </button>
              </div>

              {classrooms.length === 0 ? (
                <p className="m-0 text-xs text-muted">
                  Join or create a classroom in Leaderboard to see open challenges from classmates.
                </p>
              ) : openClassroomDuels.length === 0 ? (
                <p className="m-0 text-xs text-muted">
                  No open classroom duels right now. Create one and select your classroom!
                </p>
              ) : (
                <ul className="grid gap-2 m-0 p-0 list-none">
                  {openClassroomDuels.map((room) => {
                    const isOwnRoom = room.hostId === playerId;
                    const joinable =
                      room.wagerMode === 'streak'
                        ? canStreakWager
                        : canAffordWager(availableXp, room.wagerXp);
                    const roomLabel = room.classroomId
                      ? classroomNameById.get(room.classroomId)
                      : undefined;
                    const wagerText =
                      room.wagerMode === 'streak'
                        ? '🔥 Streak Breaker'
                        : room.wagerXp === 0
                          ? 'Friendly'
                          : `${room.wagerXp} XP wager`;
                    const blockedReason =
                      !isOwnRoom && !joinable
                        ? room.wagerMode === 'streak'
                          ? 'Finish 1 lesson today to unlock Streak Breaker'
                          : `Need ${room.wagerXp} XP to accept`
                        : undefined;
                    return (
                      <li
                        key={room.id}
                        className="flex items-center justify-between gap-3 p-3 border border-line bg-panel2"
                      >
                        <div className="min-w-0">
                          <b className="block font-head text-sm truncate">
                            {room.hostName}
                            {isOwnRoom ? ' (you)' : ''} · {TRACK_LABELS[room.track]}
                          </b>
                          <small className="block text-[11px] text-muted">
                            {roomLabel ? `${roomLabel} · ` : ''}
                            {wagerText} · Code <code className="font-mono">{room.code}</code>
                          </small>
                        </div>
                        <button
                          type="button"
                          disabled={busy || (!isOwnRoom && !joinable)}
                          title={blockedReason}
                          onClick={() => void handleJoin(room.code)}
                          className="sb-cut-sm min-h-8 px-3 border border-cyan bg-cyan text-cyan-ink text-[10px] font-bold uppercase tracking-[0.06em] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                        >
                          {isOwnRoom ? 'Rejoin' : 'Accept'}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
        </div>
      ) : activeDuel.status === 'waiting' ? (
        <div className="p-6 max-[760px]:p-4">
          <section className="bg-panel border border-line p-6 grid gap-5 max-w-[680px] mx-auto">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-[0.07em] text-muted">
                  {TRACK_LABELS[activeDuel.track]} · {activeDuel.questionIds.length} Bits (1 Byte) ·{' '}
                  {activeDuel.wagerMode === 'streak'
                    ? '🔥 Streak Breaker Wager'
                    : activeDuel.wagerXp === 0
                      ? 'Friendly (0 XP)'
                      : `${activeDuel.wagerXp} XP Wager`}
                </span>
                <h2 className="m-0 mt-1 font-disp text-2xl tracking-wider">
                  Room {activeDuel.code}
                </h2>
                <span className="mt-1 inline-block text-[11px] text-muted">
                  {activeDuel.classroomId
                    ? `Shared with classroom: ${classroomNameById.get(activeDuel.classroomId) ?? 'Classroom'}`
                    : 'Private room code only · Share code above with your opponent'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleCopyCode(activeDuel.code)}
                className="min-h-10 px-4 border border-line bg-panel2 text-ink text-[10.5px] font-bold uppercase tracking-[0.06em] cursor-pointer hover:border-ink"
              >
                Copy Code
              </button>
            </div>

            <div className="grid grid-cols-2 max-[600px]:grid-cols-1 gap-3">
              <div className="p-4 border border-line bg-panel2 flex items-center justify-between gap-2">
                <div>
                  <small className="block text-[10px] uppercase text-muted">Host</small>
                  <b className="font-head text-sm">{activeDuel.hostName}</b>
                </div>
                <span
                  className={`px-2.5 py-1 text-[10px] font-bold uppercase ${activeDuel.hostReady ? 'bg-green/18 text-green' : 'bg-panel3 text-muted'
                    }`}
                >
                  {activeDuel.hostReady ? 'Ready' : 'Waiting'}
                </span>
              </div>

              <div className="p-4 border border-line bg-panel2 flex items-center justify-between gap-2">
                <div>
                  <small className="block text-[10px] uppercase text-muted">Challenger</small>
                  <b className="font-head text-sm">{activeDuel.guestName || 'Waiting to join…'}</b>
                </div>
                <span
                  className={`px-2.5 py-1 text-[10px] font-bold uppercase ${activeDuel.guestReady ? 'bg-green/18 text-green' : 'bg-panel3 text-muted'
                    }`}
                >
                  {activeDuel.guestId ? (activeDuel.guestReady ? 'Ready' : 'Not ready') : 'Empty'}
                </span>
              </div>
            </div>

            <div className="flex gap-2.5 flex-wrap">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleToggleReady()}
                className={`sb-cut min-h-11 px-5 border font-bold text-[11px] uppercase tracking-[0.06em] cursor-pointer transition-colors ${myRoomReady
                  ? 'border-line bg-panel2 text-ink'
                  : 'border-cyan bg-cyan text-cyan-ink hover:brightness-110'
                  }`}
              >
                {myRoomReady ? 'Cancel Ready' : 'Ready Up'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void cancelOrForfeitDuel()}
                className="min-h-11 px-4 border border-line bg-transparent text-muted hover:text-ink text-[11px] font-bold uppercase tracking-[0.06em] cursor-pointer"
              >
                Leave Room
              </button>
            </div>
          </section>
        </div>
      ) : activeDuel.status === 'active' ? (
        <div className="w-full px-[10%] max-[760px]:px-4 py-6 max-[760px]:py-4 grid gap-4">
          {/* Tier 1: Compact Combat HUD + VS Scoreboard */}
          <header className="bg-[var(--dark-card)] text-white border border-[var(--dark-line)]">
            <div className="px-4 py-2.5 border-b border-[var(--dark-line)] flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-bold uppercase tracking-[0.08em] text-white/85">
                  <i className="w-2 h-2 bg-cyan animate-pulse" aria-hidden="true" />
                  {isTestDuel ? 'Test 1v1 Battle' : 'Live 1v1 Battle'}
                </span>
                <span className="px-2 py-0.5 border border-white/15 bg-white/5 text-[10px] font-bold uppercase tracking-[0.06em] text-white/75">
                  {TRACK_LABELS[activeDuel.track]} ·{' '}
                  {activeDuel.wagerMode === 'streak'
                    ? '🔥 Streak Breaker'
                    : activeDuel.wagerXp === 0
                      ? 'Friendly'
                      : `${activeDuel.wagerXp} XP Pot`}
                </span>
                {answerStreak >= 2 && (
                  <span className="px-2 py-0.5 bg-cyan/15 border border-cyan/60 text-cyan text-[10px] font-bold uppercase tracking-[0.05em]">
                    🔥 {answerStreak}x Streak
                    {liveBonusMs > 0 ? ` · -${(liveBonusMs / 1000).toFixed(1)}s` : ''}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono uppercase tracking-[0.07em] text-white/55">
                  Clock
                </span>
                <span className="num font-disp text-2xl sm:text-3xl font-extrabold text-cyan leading-none">
                  {effectivelyDone
                    ? formatDuelTime(frozenElapsedMs)
                    : countdownSec > 0
                      ? `T-${countdownSec}`
                      : formatDuelTime(sprintElapsedMs)}
                </span>
              </div>
            </div>

            <div className="p-3 sm:p-4 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] max-[640px]:grid-cols-1 items-center gap-3">
              <div className="p-3 border border-cyan/60 bg-white/5">
                <div className="flex items-center justify-between gap-2 text-xs font-bold">
                  <span className="text-white truncate">You</span>
                  <span className="num text-cyan whitespace-nowrap">
                    {score}/{duelQuestions.length} right
                  </span>
                </div>
                <BinaryByteBar total={duelQuestions.length} bits={bits} dark />
              </div>

              <div
                aria-hidden="true"
                className="sb-cut-sm px-2.5 py-1 border border-cyan/50 bg-cyan/15 font-disp text-xs font-black tracking-[0.16em] text-cyan justify-self-center"
              >
                VS
              </div>

              <div className="p-3 border border-white/15 bg-white/5">
                <div className="flex items-center justify-between gap-2 text-xs font-bold">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-white truncate">{opponentName}</span>
                    {opponentProgress?.finished && (
                      <span className="px-1.5 py-0.5 border border-green bg-green/20 text-green text-[9px] font-mono font-bold uppercase">
                        DONE
                      </span>
                    )}
                  </div>
                  <span className="num text-white/85 whitespace-nowrap">
                    {opponentProgress?.score ?? 0}/{duelQuestions.length} right
                  </span>
                </div>
                <BinaryByteBar
                  total={duelQuestions.length}
                  bits={opponentProgress?.bits ?? []}
                  dark
                />
              </div>
            </div>
          </header>

          {/* Tier 2: Hero Battle Question & Answer Stage */}
          <section
            aria-label="Battle question stage"
            className="relative bg-panel border-2 border-cyan/45 overflow-hidden"
          >
            <div className="h-1.5 w-full bg-panel2" aria-hidden="true">
              <div
                className="h-full bg-cyan transition-all duration-300"
                style={{
                  width: `${duelQuestions.length > 0 ? Math.min(100, ((effectivelyDone ? duelQuestions.length : qIndex + 1) / duelQuestions.length) * 100) : 0}%`,
                }}
              />
            </div>
            <CornerBrackets />

            <div className="p-6 sm:p-8 max-[640px]:p-4">
              {countdownSec > 0 ? (
                <div className="py-10 text-center grid gap-3">
                  <span className="font-mono text-xs font-bold uppercase tracking-[0.12em] text-muted">
                    Get Ready · 8-Bit Sprint
                  </span>
                  <div className="num font-disp text-7xl sm:text-8xl font-black text-cyan leading-none">
                    {countdownSec}
                  </div>
                  <p className="m-0 text-sm text-muted">
                    Fingers on keys 1–4 or mouse — solve all {duelQuestions.length} questions fastest to win!
                  </p>
                </div>
              ) : effectivelyDone ? (
                <div className="py-10 text-center grid gap-2.5">
                  <h2 className="m-0 font-disp text-2xl sm:text-3xl font-bold text-ink">
                    {(myServerScore ?? score) === duelQuestions.length ? 'Full Byte (8/8)! ' : ''}
                    Score locked: {myServerScore ?? score} / {duelQuestions.length} in{' '}
                    {formatDuelTime(frozenElapsedMs)}
                  </h2>
                  {localBonusMs > 0 && (
                    <p className="m-0 text-sm font-bold text-cyan">
                      Includes -{(localBonusMs / 1000).toFixed(1)}s streak speed bonus!
                    </p>
                  )}
                  {!isTestDuel && myServerScore === null && submitState === 'submitting' ? (
                    <p className="m-0 text-sm text-muted">Saving your score…</p>
                  ) : !isTestDuel && myServerScore === null && submitState === 'failed' ? (
                    <div className="grid gap-3 justify-items-center">
                      <p className="m-0 text-sm font-semibold text-red">
                        Could not save your score yet. Retrying automatically…
                      </p>
                      {pendingSubmissionRef.current && (
                        <button
                          type="button"
                          onClick={() => {
                            const pending = pendingSubmissionRef.current;
                            if (pending) {
                              void submitLockedResult(pending);
                            }
                          }}
                          className="sb-cut-sm min-h-10 px-5 border border-cyan bg-cyan text-cyan-ink text-xs font-bold uppercase tracking-[0.06em] cursor-pointer hover:brightness-110"
                        >
                          Retry Submit
                        </button>
                      )}
                    </div>
                  ) : (
                    <p className="m-0 text-sm text-muted">
                      {opponentProgress?.finished
                        ? 'Finalizing battle results…'
                        : `Waiting for ${opponentName} to finish…`}
                    </p>
                  )}
                </div>
              ) : (
                duelQuestions[qIndex] && (
                  <div ref={questionCardRef} tabIndex={-1} className="grid gap-5 focus:outline-none">
                    <div className="flex items-center justify-between gap-2.5 flex-wrap">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="px-2.5 py-1 bg-cyan text-cyan-ink font-mono text-xs font-extrabold uppercase tracking-[0.06em]">
                          Bit {qIndex + 1} / {duelQuestions.length}
                        </span>
                        <span className="text-xs sm:text-sm font-bold uppercase tracking-[0.07em] text-muted">
                          {duelQuestions[qIndex].topic}
                        </span>
                      </div>
                      {duelQuestions[qIndex].kind !== 'quiz' && (
                        <span
                          className={`px-2.5 py-1 border text-[11px] font-bold uppercase tracking-[0.05em] ${duelQuestions[qIndex].kind === 'generated'
                            ? 'border-cyan/50 bg-you text-cyan'
                            : 'border-line bg-panel3 text-ink'
                            }`}
                        >
                          {duelQuestions[qIndex].kind === 'generated' ? 'Live Generated' : 'Troubleshoot'}
                        </span>
                      )}
                    </div>

                    <h2 className="m-0 font-head text-2xl sm:text-[28px] font-extrabold leading-[1.3] text-ink">
                      {duelQuestions[qIndex].prompt}
                    </h2>

                    <div className="grid grid-cols-2 max-[720px]:grid-cols-1 gap-3.5 mt-1">
                      {duelQuestions[qIndex].choices.map((choice, idx) => {
                        const isPicked = pickedChoice === idx;
                        const isRight = idx === duelQuestions[qIndex].correctIndex;
                        let cls =
                          'border-line bg-panel2/60 text-ink hover:border-cyan hover:bg-you/70';
                        let keyCapCls = 'border-line bg-panel text-muted';
                        if (pickedChoice !== null) {
                          if (isRight) {
                            cls = 'border-green bg-green/15 text-ink';
                            keyCapCls = 'border-green bg-green text-green-ink';
                          } else if (isPicked) {
                            cls = 'border-red bg-red/15 text-ink';
                            keyCapCls = 'border-red bg-red/20 text-red';
                          } else {
                            cls = 'border-line bg-panel text-muted opacity-55';
                          }
                        }
                        return (
                          <button
                            key={choice}
                            type="button"
                            disabled={pickedChoice !== null}
                            onClick={() => handlePickAnswer(idx)}
                            className={`w-full min-h-[76px] text-left px-4 py-4 border-2 text-[15px] sm:text-base font-semibold leading-snug cursor-pointer transition-all grid grid-cols-[40px_minmax(0,1fr)] items-center gap-3.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan ${cls}`}
                          >
                            <span
                              aria-hidden="true"
                              className={`grid place-items-center w-10 h-10 border-2 font-mono text-sm font-extrabold transition-colors ${keyCapCls}`}
                            >
                              {LETTERS[idx]}
                            </span>
                            <span>{choice}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )
              )}
            </div>
          </section>

          {/* Tier 3: Quiet Combat Footer */}
          <div className="flex items-center justify-between gap-3 flex-wrap px-1">
            <span className="max-[760px]:hidden text-xs text-muted">
              Keys 1–4 for A–D · Tab + Enter to switch &amp; answer
            </span>
            <button
              type="button"
              onClick={() => void cancelOrForfeitDuel()}
              className="ml-auto min-h-9 px-3.5 border border-line bg-transparent text-[11px] font-bold uppercase tracking-[0.06em] text-muted hover:text-ink cursor-pointer"
            >
              {isTestDuel ? 'Exit Test Duel' : 'Forfeit Match'}
            </button>
          </div>
        </div>
      ) : (
        <div className="w-full px-[10%] max-[760px]:px-4 py-6 max-[760px]:py-4 grid gap-5">
          {(() => {
            const won = activeDuel.winnerId === playerId;
            const draw = activeDuel.winnerId === null;
            const myScore = isHost ? (activeDuel.hostScore ?? 0) : (activeDuel.guestScore ?? 0);
            const heading = draw ? 'Exact Draw!' : won ? 'Victory!' : 'Defeat';
            const xpLine = isTestDuel
              ? 'Local Test Mode · No XP wagered or saved'
              : activeDuel.wagerMode === 'streak'
                ? draw
                  ? 'Tie match · Daily streaks kept safe'
                  : won
                    ? `+${STREAK_WAGER_REWARD_XP} XP & Win Streak Shield earned!`
                    : activeDuel.shieldConsumed
                      ? 'Streak Shield saved your Daily Streak!'
                      : 'Daily Streak broken! Restore it in the top bar (200 XP).'
                : activeDuel.wagerXp === 0
                  ? 'Friendly match · 0 XP wagered'
                  : draw
                    ? 'Tie match · 0 XP transferred'
                    : won
                      ? `+${activeDuel.wagerXp} XP wager won!`
                      : `-${activeDuel.wagerXp} XP wagered`;

            const serverMyAnswers = isHost ? activeDuel.hostAnswers : activeDuel.guestAnswers;
            const serverOpponentAnswers = isHost ? activeDuel.guestAnswers : activeDuel.hostAnswers;
            const effectiveMyAnswers = serverMyAnswers.length > 0 ? serverMyAnswers : myAnswers;
            const effectiveOpponentAnswers =
              serverOpponentAnswers.length > 0
                ? serverOpponentAnswers
                : (opponentProgress?.choices ?? []);
            const review = buildDuelReview(
              duelQuestions,
              effectiveMyAnswers,
              effectiveOpponentAnswers,
              bits,
              opponentProgress?.bits,
            );

            const participantCards = [
              {
                key: 'host',
                id: activeDuel.hostId,
                name: activeDuel.hostName,
                isYou: activeDuel.hostId === playerId,
                score: activeDuel.hostScore ?? 0,
                timeMs: activeDuel.hostTimeMs,
                bits: isHost ? review.myBits : review.opponentBits,
                correct: isHost ? review.myCorrect : review.opponentCorrect,
                wrong: isHost ? review.myWrong : review.opponentWrong,
                unanswered: isHost ? review.myUnanswered : review.opponentUnanswered,
              },
              {
                key: 'guest',
                id: activeDuel.guestId ?? 'challenger',
                name: activeDuel.guestName || 'Challenger',
                isYou: activeDuel.guestId === playerId,
                score: activeDuel.guestScore ?? 0,
                timeMs: activeDuel.guestTimeMs,
                bits: isHost ? review.opponentBits : review.myBits,
                correct: isHost ? review.opponentCorrect : review.myCorrect,
                wrong: isHost ? review.opponentWrong : review.myWrong,
                unanswered: isHost ? review.opponentUnanswered : review.myUnanswered,
              },
            ];

            const filteredReviewItems = review.items.filter((item) => {
              if (reviewFilter === 'missed') return item.myStatus !== 'correct';
              if (reviewFilter === 'correct') return item.myStatus === 'correct';
              return true;
            });

            const filterOptions: Array<{
              id: 'all' | 'missed' | 'correct';
              label: string;
              count: number;
            }> = [
                { id: 'all', label: 'All', count: review.items.length },
                { id: 'missed', label: 'Missed', count: review.myWrong + review.myUnanswered },
                { id: 'correct', label: 'Correct', count: review.myCorrect },
              ];

            return (
              <>
                {/* Tier 1: Hero Outcome Banner */}
                <section className="relative bg-[var(--dark-card)] text-white border border-[var(--dark-line)] p-6 sm:p-7 grid gap-4">
                  <CornerBrackets light />
                  <div className="flex items-center justify-between gap-4 flex-wrap">
                    <div>
                      <span className="inline-block font-mono text-[10.5px] font-bold uppercase tracking-[0.1em] text-white/60 mb-1">
                        {TRACK_LABELS[activeDuel.track]} · {duelQuestions.length}-Bit Sprint Results
                      </span>
                      <h2 className="m-0 font-disp text-3xl sm:text-4xl font-black uppercase tracking-wide text-white">
                        {heading}
                      </h2>
                      <p
                        className={`mt-1.5 mb-0 text-sm sm:text-base font-bold ${won ? 'text-[#34d399]' : draw ? 'text-white/85' : 'text-[#38bdf8]'
                          }`}
                      >
                        {xpLine}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2.5">
                      {isTestDuel && (
                        <button
                          type="button"
                          onClick={() => startBotTestDuel(activeDuel.track)}
                          className="min-h-11 px-4 border border-white/25 bg-white/10 text-white font-bold text-xs uppercase tracking-[0.06em] cursor-pointer hover:border-cyan hover:text-cyan transition-colors"
                        >
                          New Test Duel
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setActiveDuel(null)}
                        className="sb-cut min-h-11 px-6 border border-cyan bg-cyan text-cyan-ink font-bold text-xs uppercase tracking-[0.06em] cursor-pointer hover:brightness-110 transition-all"
                      >
                        Back to Arena
                      </button>
                    </div>
                  </div>

                  {(won && activeDuel.bountyXp > 0) ||
                    (duelQuestions.length > 0 && myScore === duelQuestions.length) ||
                    (won && activeDuel.fullByteBonusXp > 0) ||
                    (won && activeDuel.shieldAwarded) ||
                    (!won && !draw && activeDuel.shieldConsumed) ? (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {won && activeDuel.bountyXp > 0 && (
                        <span className="px-3 py-1 bg-cyan/15 border border-cyan/60 text-cyan text-[11px] font-bold uppercase tracking-[0.05em]">
                          Streak Breaker Bounty: +{activeDuel.bountyXp} XP
                        </span>
                      )}
                      {((won && activeDuel.fullByteBonusXp > 0) ||
                        (duelQuestions.length > 0 && myScore === duelQuestions.length)) && (
                          <span className="px-3 py-1 bg-[#34d399]/15 border border-[#34d399]/60 text-[#34d399] text-[11px] font-bold uppercase tracking-[0.05em]">
                            Full Byte ({duelQuestions.length}/{duelQuestions.length}): +
                            {FULL_BYTE_BONUS_XP} XP
                          </span>
                        )}
                      {won && activeDuel.shieldAwarded && (
                        <span className="px-3 py-1 bg-white/10 border border-white/25 text-white text-[11px] font-bold uppercase tracking-[0.05em]">
                          🛡️ Win Streak Shield Earned (+1)
                        </span>
                      )}
                      {!won && !draw && activeDuel.shieldConsumed && (
                        <span className="px-3 py-1 bg-white/10 border border-white/25 text-white text-[11px] font-bold uppercase tracking-[0.05em]">
                          🛡️ Streak Shield Saved Your Win Streak!
                        </span>
                      )}
                    </div>
                  ) : null}
                </section>

                {/* Tier 2: Head-to-Head VS Scoreboard */}
                <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] max-[700px]:grid-cols-1 items-center gap-4">
                  {participantCards.map((card, cardIdx) => {
                    const isWinner = activeDuel.winnerId === card.id;
                    return (
                      <Fragment key={card.key}>
                        {cardIdx === 1 && (
                          <div
                            aria-hidden="true"
                            className="sb-cut-sm px-3 py-1.5 border border-cyan/50 bg-panel2 font-disp text-xs font-black tracking-[0.16em] text-cyan justify-self-center"
                          >
                            VS
                          </div>
                        )}
                        <div
                          className={`p-5 border-2 bg-panel2 ${card.isYou ? 'border-cyan/60' : 'border-line'}`}
                        >
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <small className="block text-xs uppercase text-muted font-bold tracking-[0.05em]">
                              {card.name} {card.isYou ? '(you)' : ''}
                            </small>
                            {isWinner && (
                              <span className="px-2.5 py-0.5 border border-green bg-green/15 text-green text-[10px] font-bold uppercase tracking-[0.06em]">
                                Winner
                              </span>
                            )}
                          </div>
                          <b className="num font-disp block text-2xl sm:text-3xl mt-1.5 text-ink">
                            {card.score} / {duelQuestions.length}
                          </b>
                          <div className="flex items-center justify-between gap-2 flex-wrap mt-1">
                            <span className="num text-xs text-muted">
                              Time: {formatDuelTime(card.timeMs)}
                            </span>
                            <span className="num text-xs text-muted">
                              {card.correct} right · {card.wrong} wrong
                              {card.unanswered > 0 ? ` · ${card.unanswered} unanswered` : ''}
                            </span>
                          </div>
                          <BinaryByteBar total={duelQuestions.length} bits={card.bits} />
                        </div>
                      </Fragment>
                    );
                  })}
                </div>

                {/* Tier 3: Full-Width Battle Review */}
                {duelQuestions.length > 0 && (
                  <section className="bg-panel border border-line p-5 sm:p-6 grid gap-4">
                    <div className="flex items-center justify-between gap-3 flex-wrap pb-3 border-b border-line">
                      <div>
                        <h3 className="m-0 font-disp text-xl uppercase">Battle Review</h3>
                        <p className="mt-1 mb-0 text-xs sm:text-sm text-muted">
                          You: {review.myCorrect}/{duelQuestions.length} right · {opponentName}:{' '}
                          {review.opponentCorrect}/{duelQuestions.length} right
                        </p>
                      </div>

                      <div
                        className="flex items-center gap-2 flex-wrap"
                        role="group"
                        aria-label="Filter battle review questions"
                      >
                        {filterOptions.map((opt) => {
                          const active = reviewFilter === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              aria-pressed={active}
                              onClick={() => setReviewFilter(opt.id)}
                              className={`min-h-9 px-3.5 border text-xs font-bold uppercase tracking-[0.06em] cursor-pointer transition-colors ${active
                                ? 'border-cyan bg-cyan text-cyan-ink'
                                : 'border-line bg-panel2 text-muted hover:text-ink'
                                }`}
                            >
                              {opt.label} ({opt.count})
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {filteredReviewItems.length === 0 ? (
                      <div className="p-5 border border-line bg-panel2 text-sm text-muted">
                        {reviewFilter === 'missed'
                          ? 'Perfect run — you did not miss any questions in this duel.'
                          : 'No correct answers recorded for this filter.'}
                      </div>
                    ) : (
                      <ol className="m-0 p-0 list-none grid gap-4">
                        {filteredReviewItems.map((item) => {
                          const myMeta = REVIEW_STATUS_META[item.myStatus];
                          const borderAccent =
                            item.myStatus === 'correct'
                              ? 'border-l-4 border-l-green'
                              : item.myStatus === 'wrong'
                                ? 'border-l-4 border-l-red'
                                : 'border-l-4 border-l-line';

                          const sideEntries = [
                            {
                              key: 'you',
                              label: 'You',
                              status: item.myStatus,
                              choice: item.myChoice,
                            },
                            {
                              key: 'opponent',
                              label: opponentName,
                              status: item.opponentStatus,
                              choice: item.opponentChoice,
                            },
                          ];

                          return (
                            <li
                              key={`${item.id}-${item.index}`}
                              className={`p-5 border border-line bg-panel2 grid gap-3.5 ${borderAccent}`}
                            >
                              <div className="flex items-center justify-between gap-2 flex-wrap">
                                <span className="text-xs font-bold uppercase tracking-[0.06em] text-muted">
                                  Bit {item.index + 1} · {item.topic}
                                </span>
                                <span
                                  className={`px-2.5 py-0.5 border text-[11px] font-bold uppercase tracking-[0.06em] ${myMeta.badgeClass}`}
                                >
                                  {myMeta.label}
                                </span>
                              </div>

                              <p className="m-0 font-head text-base sm:text-lg font-bold leading-snug text-ink">
                                {item.prompt}
                              </p>

                              <div className="grid grid-cols-2 max-[640px]:grid-cols-1 gap-3">
                                {sideEntries.map((entry) => {
                                  const meta = REVIEW_STATUS_META[entry.status];
                                  return (
                                    <div
                                      key={entry.key}
                                      className="p-3 border border-line bg-panel grid gap-1.5"
                                    >
                                      <div className="flex items-center justify-between gap-2">
                                        <small className="text-[11px] font-bold uppercase tracking-[0.05em] text-muted">
                                          {entry.label}
                                        </small>
                                        <span
                                          className={`px-2 py-0.5 border text-[10px] font-bold uppercase ${meta.badgeClass}`}
                                        >
                                          {meta.label}
                                        </span>
                                      </div>
                                      <span className="text-sm font-bold text-ink">
                                        {formatReviewChoice(entry.choice, item.choices, entry.status)}
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>

                              <div className="p-3.5 border border-line bg-panel grid gap-1.5 text-sm">
                                <div>
                                  <span className="font-bold text-green uppercase text-xs tracking-[0.05em]">
                                    Correct answer:{' '}
                                  </span>
                                  <span className="font-bold text-ink">
                                    {LETTERS[item.correctIndex] ?? item.correctIndex + 1} ·{' '}
                                    {item.choices[item.correctIndex]}
                                  </span>
                                </div>
                                {item.explanation && (
                                  <p className="m-0 text-muted text-[13px] leading-relaxed">
                                    {item.explanation}
                                  </p>
                                )}
                              </div>
                            </li>
                          );
                        })}
                      </ol>
                    )}
                  </section>
                )}
              </>
            );
          })()}
        </div>
      )}
    </div>
  );
}

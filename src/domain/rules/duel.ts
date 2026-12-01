import type { QuizQuestion } from '../entities/quiz';
import { pickRandom, type Rng } from './quiz';

export type DuelTrack = 'hw' | 'net' | 'mixed';
export type DuelWager = 0 | 100 | 200;
export type DuelWagerMode = 'xp' | 'streak';
export type DuelStatus = 'waiting' | 'active' | 'finished' | 'cancelled';

export const DUEL_WAGER_OPTIONS: readonly DuelWager[] = [0, 100, 200];
export const STREAK_WAGER_REWARD_XP = 100;
export const DUEL_QUESTION_COUNT = 8;
export const MAX_STREAK_SHIELDS = 3;
export const FULL_BYTE_BONUS_XP = 25;
export const STREAK_BREAKER_MIN = 2;
export const STREAK_BREAKER_XP_PER_WIN = 25;
export const SPEED_BONUS_MS_PER_STREAK_3 = 500;
export const OPEN_CLASSROOM_DUEL_MAX_AGE_MS = 2 * 60 * 60 * 1000;

export interface ArenaStats {
  wins: number;
  losses: number;
  winStreak: number;
  bestStreak: number;
  streakShields: number;
}

export function createInitialArenaStats(): ArenaStats {
  return {
    wins: 0,
    losses: 0,
    winStreak: 0,
    bestStreak: 0,
    streakShields: 0,
  };
}

export interface DuelRoom {
  id: string;
  code: string;
  classroomId: string | null;
  classroomName?: string;
  track: DuelTrack;
  wagerXp: number;
  wagerMode: DuelWagerMode;
  status: DuelStatus;
  questionIds: string[];
  hostId: string;
  hostName: string;
  hostReady: boolean;
  hostScore: number | null;
  hostTimeMs: number | null;
  hostAnswers: Array<number | null>;
  guestId: string | null;
  guestName: string | null;
  guestReady: boolean;
  guestScore: number | null;
  guestTimeMs: number | null;
  guestAnswers: Array<number | null>;
  startedAt: string | null;
  createdAt?: string | null;
  winnerId: string | null;
  settled: boolean;
  bountyXp: number;
  fullByteBonusXp: number;
  shieldAwarded: boolean;
  shieldConsumed: boolean;
}

export interface DuelProgressEvent {
  userId: string;
  answered: number;
  total: number;
  score: number;
  bits: Array<0 | 1>;
  choices?: Array<number | null>;
  answerStreak: number;
  finished: boolean;
}

export function pickDuelQuestionIds(
  allQuestionIds: readonly string[],
  track: DuelTrack,
  count: number = DUEL_QUESTION_COUNT,
  rng: Rng = Math.random,
): string[] {
  const filtered = allQuestionIds.filter((id) => {
    if (track === 'hw') return id.startsWith('hw-');
    if (track === 'net') return id.startsWith('net-');
    return true;
  });

  return pickRandom(filtered, count, rng);
}

export function determineDuelWinner(
  host: { id: string; score: number; timeMs: number },
  guest: { id: string; score: number; timeMs: number },
): string | null {
  if (host.score > guest.score) return host.id;
  if (guest.score > host.score) return guest.id;
  if (host.timeMs < guest.timeMs) return host.id;
  if (guest.timeMs < host.timeMs) return guest.id;
  return null;
}

export function canAffordWager(availableXp: number, wagerXp: number): boolean {
  return wagerXp <= 0 || availableXp >= wagerXp;
}

export function canEnterStreakWager(activeStreakDays: number): boolean {
  return activeStreakDays >= 1;
}

export function calculateStreakSpeedBonusMs(maxAnswerStreak: number): number {
  return Math.floor(Math.max(0, maxAnswerStreak) / 3) * SPEED_BONUS_MS_PER_STREAK_3;
}

export function calculateStreakBountyXp(opponentWinStreak: number): number {
  return opponentWinStreak >= STREAK_BREAKER_MIN
    ? opponentWinStreak * STREAK_BREAKER_XP_PER_WIN
    : 0;
}

export function shouldAwardStreakShield(
  nextWinStreak: number,
  opponentWinStreak: number,
  currentShields: number,
): boolean {
  if (currentShields >= MAX_STREAK_SHIELDS) return false;
  return opponentWinStreak >= STREAK_BREAKER_MIN || (nextWinStreak > 0 && nextWinStreak % 3 === 0);
}

export function resolveLoserStreakAfterLoss(
  currentWinStreak: number,
  currentShields: number,
): { nextWinStreak: number; nextShields: number; shieldConsumed: boolean } {
  if (currentWinStreak > 0 && currentShields > 0) {
    return {
      nextWinStreak: currentWinStreak,
      nextShields: currentShields - 1,
      shieldConsumed: true,
    };
  }
  return {
    nextWinStreak: 0,
    nextShields: Math.max(0, currentShields),
    shieldConsumed: false,
  };
}

export function formatDuelTime(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || ms < 0) return '—';
  return `${(ms / 1000).toFixed(1)}s`;
}

/** Filters out stale waiting classroom duels older than `OPEN_CLASSROOM_DUEL_MAX_AGE_MS`. */
export function isFreshOpenClassroomDuel(
  room: Pick<DuelRoom, 'createdAt'>,
  nowMs: number = Date.now(),
): boolean {
  if (!room.createdAt) return true;
  const createdMs = Date.parse(room.createdAt);
  if (!Number.isFinite(createdMs)) return true;
  return nowMs - createdMs <= OPEN_CLASSROOM_DUEL_MAX_AGE_MS;
}

export type DuelReviewStatus = 'correct' | 'wrong' | 'unanswered';

export interface DuelQuestionReviewItem {
  index: number;
  id: string;
  topic: string;
  prompt: string;
  choices: readonly string[];
  correctIndex: number;
  explanation: string;
  myChoice: number | null;
  myStatus: DuelReviewStatus;
  opponentChoice: number | null;
  opponentStatus: DuelReviewStatus;
}

export interface DuelReviewSummary {
  items: DuelQuestionReviewItem[];
  myCorrect: number;
  myWrong: number;
  myUnanswered: number;
  opponentCorrect: number;
  opponentWrong: number;
  opponentUnanswered: number;
  myBits: Array<0 | 1 | undefined>;
  opponentBits: Array<0 | 1 | undefined>;
}

/** Normalizes persisted or broadcast answer-index arrays into bounded integer/null entries. */
export function sanitizeDuelAnswers(raw: unknown, maxLength?: number): Array<number | null> {
  if (!Array.isArray(raw)) return [];
  const slice = maxLength === undefined ? raw : raw.slice(0, Math.max(0, maxLength));
  return slice.map((entry) =>
    typeof entry === 'number' && Number.isInteger(entry) && entry >= 0 ? Math.trunc(entry) : null,
  );
}

/** Picks either the correct index or a deterministic incorrect choice index for the simulated bot. */
export function pickBotChoiceForQuestion(
  correctIndex: number,
  choiceCount: number,
  questionIndex: number,
  isCorrect: boolean,
): number {
  if (isCorrect || choiceCount <= 1) return correctIndex;
  return (correctIndex + 1 + (questionIndex % (choiceCount - 1))) % choiceCount;
}

/** Preserves already-simulated bot choices and fills remaining questions using the 6/8 pattern. */
export function buildBotDuelAnswers(
  questions: readonly Pick<QuizQuestion, 'choices' | 'correctIndex'>[],
  existingChoices?: readonly (number | null)[],
): number[] {
  return questions.map((q, idx) => {
    const existing = existingChoices?.[idx];
    if (
      typeof existing === 'number' &&
      Number.isInteger(existing) &&
      existing >= 0 &&
      existing < q.choices.length
    ) {
      return existing;
    }
    const isCorrect = (idx + 1) % 4 !== 0;
    return pickBotChoiceForQuestion(q.correctIndex, q.choices.length, idx, isCorrect);
  });
}

function resolveParticipantOutcome(
  rawChoice: number | null | undefined,
  choiceCount: number,
  correctIndex: number,
  fallbackBit: 0 | 1 | undefined,
): { choice: number | null; status: DuelReviewStatus; bit: 0 | 1 | undefined } {
  const validChoice =
    typeof rawChoice === 'number' &&
    Number.isInteger(rawChoice) &&
    rawChoice >= 0 &&
    rawChoice < choiceCount
      ? rawChoice
      : null;

  if (validChoice !== null) {
    const right = validChoice === correctIndex;
    return {
      choice: validChoice,
      status: right ? 'correct' : 'wrong',
      bit: right ? 1 : 0,
    };
  }

  if (fallbackBit === 1 || fallbackBit === 0) {
    return {
      choice: null,
      status: fallbackBit === 1 ? 'correct' : 'wrong',
      bit: fallbackBit,
    };
  }

  return { choice: null, status: 'unanswered', bit: undefined };
}

/** Combines duel questions with both players' answers (or bit fallbacks) into a per-question review. */
export function buildDuelReview(
  questions: readonly QuizQuestion[],
  myAnswers: readonly (number | null)[],
  opponentAnswers: readonly (number | null)[],
  myFallbackBits?: readonly (0 | 1 | undefined)[],
  opponentFallbackBits?: readonly (0 | 1 | undefined)[],
): DuelReviewSummary {
  let myCorrect = 0;
  let myWrong = 0;
  let myUnanswered = 0;
  let opponentCorrect = 0;
  let opponentWrong = 0;
  let opponentUnanswered = 0;
  const myBits: Array<0 | 1 | undefined> = [];
  const opponentBits: Array<0 | 1 | undefined> = [];

  const items: DuelQuestionReviewItem[] = questions.map((q, index) => {
    const mine = resolveParticipantOutcome(
      myAnswers[index],
      q.choices.length,
      q.correctIndex,
      myFallbackBits?.[index],
    );
    const opp = resolveParticipantOutcome(
      opponentAnswers[index],
      q.choices.length,
      q.correctIndex,
      opponentFallbackBits?.[index],
    );

    if (mine.status === 'correct') myCorrect += 1;
    else if (mine.status === 'wrong') myWrong += 1;
    else myUnanswered += 1;

    if (opp.status === 'correct') opponentCorrect += 1;
    else if (opp.status === 'wrong') opponentWrong += 1;
    else opponentUnanswered += 1;

    myBits.push(mine.bit);
    opponentBits.push(opp.bit);

    return {
      index,
      id: q.id,
      topic: q.topic,
      prompt: q.prompt,
      choices: q.choices,
      correctIndex: q.correctIndex,
      explanation: q.explanation,
      myChoice: mine.choice,
      myStatus: mine.status,
      opponentChoice: opp.choice,
      opponentStatus: opp.status,
    };
  });

  return {
    items,
    myCorrect,
    myWrong,
    myUnanswered,
    opponentCorrect,
    opponentWrong,
    opponentUnanswered,
    myBits,
    opponentBits,
  };
}

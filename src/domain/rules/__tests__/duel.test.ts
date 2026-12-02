import { describe, expect, it } from 'vitest';
import { ALL_QUIZ_QUESTIONS, getQuizQuestionById } from '../../../data/quizBank';
import {
  buildBotDuelAnswers,
  buildDuelReview,
  calculateStreakBountyXp,
  calculateStreakSpeedBonusMs,
  canAffordWager,
  canEnterStreakWager,
  determineDuelWinner,
  DUEL_QUESTION_COUNT,
  DUEL_WAGER_OPTIONS,
  formatDuelTime,
  isFreshOpenClassroomDuel,
  OPEN_CLASSROOM_DUEL_MAX_AGE_MS,
  pickBotChoiceForQuestion,
  pickDuelQuestionIds,
  resolveLoserStreakAfterLoss,
  sanitizeDuelAnswers,
  shouldAwardStreakShield,
} from '../duel';

describe('duel domain rules', () => {
  it('picks 8 (1 Byte) track-filtered question IDs from the quiz bank without duplicates', () => {
    const allIds = ALL_QUIZ_QUESTIONS.map((q) => q.id);
    expect(DUEL_QUESTION_COUNT).toBe(8);

    const hwIds = pickDuelQuestionIds(allIds, 'hw', DUEL_QUESTION_COUNT, () => 0.42);
    expect(hwIds).toHaveLength(8);
    expect(new Set(hwIds).size).toBe(8);
    expect(hwIds.every((id) => id.startsWith('hw-'))).toBe(true);

    const netIds = pickDuelQuestionIds(allIds, 'net', DUEL_QUESTION_COUNT, () => 0.17);
    expect(netIds).toHaveLength(8);
    expect(netIds.every((id) => id.startsWith('net-'))).toBe(true);

    const mixedIds = pickDuelQuestionIds(allIds, 'mixed', DUEL_QUESTION_COUNT, () => 0.73);
    expect(mixedIds).toHaveLength(8);
    expect(mixedIds.every((id) => Boolean(getQuizQuestionById(id)))).toBe(true);
  });

  it('ranks accuracy first and uses fastest time as tiebreaker', () => {
    expect(
      determineDuelWinner(
        { id: 'host', score: 7, timeMs: 30_000 },
        { id: 'guest', score: 6, timeMs: 8_000 },
      ),
    ).toBe('host');

    expect(
      determineDuelWinner(
        { id: 'host', score: 8, timeMs: 14_200 },
        { id: 'guest', score: 8, timeMs: 11_800 },
      ),
    ).toBe('guest');

    expect(
      determineDuelWinner(
        { id: 'host', score: 8, timeMs: 12_000 },
        { id: 'guest', score: 8, timeMs: 12_000 },
      ),
    ).toBeNull();
  });

  it('calculates answer-streak speed bonuses, breaker bounties, and win-streak shields', () => {
    expect(calculateStreakSpeedBonusMs(2)).toBe(0);
    expect(calculateStreakSpeedBonusMs(3)).toBe(500);
    expect(calculateStreakSpeedBonusMs(6)).toBe(1000);

    expect(calculateStreakBountyXp(1)).toBe(0);
    expect(calculateStreakBountyXp(2)).toBe(50);
    expect(calculateStreakBountyXp(4)).toBe(100);

    expect(shouldAwardStreakShield(1, 0, 0)).toBe(false);
    expect(shouldAwardStreakShield(3, 0, 0)).toBe(true);
    expect(shouldAwardStreakShield(1, 2, 1)).toBe(true);
    expect(shouldAwardStreakShield(3, 4, 3)).toBe(false);

    expect(resolveLoserStreakAfterLoss(4, 1)).toEqual({
      nextWinStreak: 4,
      nextShields: 0,
      shieldConsumed: true,
    });
    expect(resolveLoserStreakAfterLoss(4, 0)).toEqual({
      nextWinStreak: 0,
      nextShields: 0,
      shieldConsumed: false,
    });
  });

  it('validates XP/streak wagers and formats elapsed milliseconds', () => {
    expect(DUEL_WAGER_OPTIONS).toEqual([0, 100, 200]);
    expect(canAffordWager(0, 0)).toBe(true);
    expect(canAffordWager(99, 100)).toBe(false);
    expect(canAffordWager(100, 100)).toBe(true);
    expect(canEnterStreakWager(0)).toBe(false);
    expect(canEnterStreakWager(1)).toBe(true);
    expect(formatDuelTime(14_260)).toBe('14.3s');
    expect(formatDuelTime(null)).toBe('—');
  });

  it('sanitizes duel answer arrays and generates deterministic bot choices', () => {
    expect(sanitizeDuelAnswers('not-an-array')).toEqual([]);
    expect(sanitizeDuelAnswers([0, -1, 2.5, 'bad', 3, null, 1], 6)).toEqual([
      0,
      null,
      null,
      null,
      3,
      null,
    ]);

    expect(pickBotChoiceForQuestion(2, 4, 0, true)).toBe(2);
    const wrong = pickBotChoiceForQuestion(2, 4, 3, false);
    expect(wrong).not.toBe(2);
    expect(wrong).toBeGreaterThanOrEqual(0);
    expect(wrong).toBeLessThan(4);

    const sampleQuestions = ALL_QUIZ_QUESTIONS.slice(0, 8);
    const botChoices = buildBotDuelAnswers(sampleQuestions, [1]);
    expect(botChoices).toHaveLength(8);
    expect(botChoices[0]).toBe(1);
    // Pattern marks indices 3 and 7 (questions #4 and #8) wrong, others correct
    expect(botChoices[3]).not.toBe(sampleQuestions[3].correctIndex);
    expect(botChoices[7]).not.toBe(sampleQuestions[7].correctIndex);
    expect(botChoices[1]).toBe(sampleQuestions[1].correctIndex);
    expect(botChoices[2]).toBe(sampleQuestions[2].correctIndex);
  });

  it('builds per-question duel review with choice details and bit fallbacks', () => {
    const questions = ALL_QUIZ_QUESTIONS.slice(0, 3);
    const wrong0 = (questions[0].correctIndex + 1) % questions[0].choices.length;
    const wrong1 = (questions[1].correctIndex + 1) % questions[1].choices.length;

    const review = buildDuelReview(
      questions,
      [questions[0].correctIndex, wrong1, null],
      [wrong0],
      undefined,
      [0, 1, 0],
    );

    expect(review.myCorrect).toBe(1);
    expect(review.myWrong).toBe(1);
    expect(review.myUnanswered).toBe(1);
    expect(review.opponentCorrect).toBe(1);
    expect(review.opponentWrong).toBe(2);
    expect(review.opponentUnanswered).toBe(0);
    expect(review.myBits).toEqual([1, 0, undefined]);
    expect(review.opponentBits).toEqual([0, 1, 0]);

    expect(review.items[0]).toMatchObject({
      index: 0,
      myChoice: questions[0].correctIndex,
      myStatus: 'correct',
      opponentChoice: wrong0,
      opponentStatus: 'wrong',
    });
    expect(review.items[1]).toMatchObject({
      index: 1,
      myChoice: wrong1,
      myStatus: 'wrong',
      opponentChoice: null,
      opponentStatus: 'correct',
    });
    expect(review.items[2]).toMatchObject({
      index: 2,
      myChoice: null,
      myStatus: 'unanswered',
      opponentChoice: null,
      opponentStatus: 'wrong',
    });
  });

  it('filters out stale open classroom duels older than two hours', () => {
    const now = Date.parse('2026-12-01T12:00:00.000Z');
    const freshIso = new Date(now - 30 * 60 * 1000).toISOString();
    const staleIso = new Date(now - OPEN_CLASSROOM_DUEL_MAX_AGE_MS - 1000).toISOString();

    expect(isFreshOpenClassroomDuel({ createdAt: freshIso }, now)).toBe(true);
    expect(isFreshOpenClassroomDuel({ createdAt: staleIso }, now)).toBe(false);
    expect(isFreshOpenClassroomDuel({ createdAt: null }, now)).toBe(true);
    expect(isFreshOpenClassroomDuel({}, now)).toBe(true);
  });
});

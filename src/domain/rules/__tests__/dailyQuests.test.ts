import { describe, expect, it } from 'vitest';
import {
  claimDailyQuest,
  createDailyActivity,
  DAILY_QUEST_MAX_REROLLS,
  deriveDailyQuests,
  ensureDailyActivity,
  pickDailyQuestIds,
  QUEST_BUCKETS,
  rerollDailyQuests,
  type DailyActivityState,
} from '../dailyQuests';

describe('dailyQuests rules', () => {
  it('resets activity on a new calendar day and normalizes legacy persisted state', () => {
    const yesterday: DailyActivityState = {
      ...createDailyActivity('2026-11-24'),
      quizzesPassed: 2,
      perfectQuizzes: 1,
      labsCompleted: 1,
      studyBuddyMessages: 3,
      arenaDuelsFinished: 1,
      claimedIds: ['daily-quiz'],
    };

    expect(ensureDailyActivity(yesterday, '2026-11-25')).toEqual(
      createDailyActivity('2026-11-25'),
    );
    expect(ensureDailyActivity(yesterday, '2026-11-24')).toEqual(yesterday);

    // Backwards-compatible normalization when new counters/activeQuestIds are missing
    const legacy = {
      day: '2026-11-25',
      quizzesPassed: 1,
      perfectQuizzes: 0,
      labsCompleted: 0,
      studyBuddyMessages: 0,
      claimedIds: [],
    } as unknown as DailyActivityState;
    const normalized = ensureDailyActivity(legacy, '2026-11-25');
    expect(normalized.arenaDuelsFinished).toBe(0);
    expect(normalized.quizCorrectAnswers).toBe(0);
    expect(normalized.maxQuizCombo).toBe(0);
    expect(normalized.sectionsRead).toBe(0);
    expect(normalized.pcLabsCompleted).toBe(0);
    expect(normalized.netLabsCompleted).toBe(0);
    expect(normalized.labsWithoutHints).toBe(0);
    expect(normalized.arenaDuelsWon).toBe(0);
    expect(normalized.botDuelsFinished).toBe(0);
    expect(normalized.rerollsUsed).toBe(0);
    expect(normalized.activeQuestIds).toEqual(pickDailyQuestIds('2026-11-25'));
  });

  it('rotates quests deterministically without back-to-back repeats across 30 days', () => {
    const firstDay = pickDailyQuestIds('2026-12-01');
    expect(firstDay).toEqual(pickDailyQuestIds('2026-12-01'));
    expect(firstDay).toHaveLength(4);
    expect(new Set(firstDay).size).toBe(4);

    // Build 32 consecutive ISO calendar days
    const days: string[] = [];
    const baseMs = Date.UTC(2026, 10, 15);
    for (let i = 0; i < 32; i += 1) {
      days.push(new Date(baseMs + i * 86_400_000).toISOString().slice(0, 10));
    }

    for (let i = 1; i < days.length; i += 1) {
      const prev = pickDailyQuestIds(days[i - 1]);
      const curr = pickDailyQuestIds(days[i]);
      curr.forEach((id, slot) => {
        expect(id).not.toBe(prev[slot]);
      });
    }

    // Over any 4 consecutive aligned cycle days, all 16 quests appear across the 4 buckets
    const seen = new Set<string>();
    const cycleStart = Date.UTC(2026, 11, 1);
    for (let i = 0; i < 4; i += 1) {
      const iso = new Date(cycleStart + i * 86_400_000).toISOString().slice(0, 10);
      pickDailyQuestIds(iso).forEach((id) => seen.add(id));
    }
    const allBucketIds = QUEST_BUCKETS.flat();
    expect(allBucketIds).toHaveLength(16);
    allBucketIds.forEach((id) => expect(seen.has(id)).toBe(true));
  });

  it('derives quest completion and prevents claiming inactive, incomplete, or already-claimed quests', () => {
    const base: DailyActivityState = {
      ...createDailyActivity('2026-11-25'),
      activeQuestIds: ['daily-quiz', 'daily-lab', 'daily-arena', 'daily-buddy'],
    };
    expect(deriveDailyQuests(base)).toHaveLength(4);
    expect(deriveDailyQuests(base).every((q) => !q.completed && !q.claimed)).toBe(true);

    // Cannot claim incomplete or inactive quest
    expect(claimDailyQuest(base, 'daily-quiz').rewardXp).toBe(0);
    expect(claimDailyQuest(base, 'daily-arena').rewardXp).toBe(0);

    // Complete quiz + buddy + arena + inactive 'arena-bot'
    const active: DailyActivityState = {
      ...base,
      quizzesPassed: 1,
      studyBuddyMessages: 1,
      arenaDuelsFinished: 1,
      botDuelsFinished: 1,
    };
    const quests = deriveDailyQuests(active);
    expect(quests.find((q) => q.id === 'daily-quiz')?.completed).toBe(true);
    expect(quests.find((q) => q.id === 'daily-lab')?.completed).toBe(false);
    expect(quests.find((q) => q.id === 'daily-arena')?.completed).toBe(true);
    expect(quests.find((q) => q.id === 'daily-buddy')?.completed).toBe(true);
    expect(claimDailyQuest(active, 'arena-bot').rewardXp).toBe(0);

    // Claim once -> +40 XP, second claim -> 0 XP
    const first = claimDailyQuest(active, 'daily-quiz');
    expect(first.rewardXp).toBe(40);
    expect(deriveDailyQuests(first.next).find((q) => q.id === 'daily-quiz')?.claimed).toBe(true);

    const second = claimDailyQuest(first.next, 'daily-quiz');
    expect(second.rewardXp).toBe(0);

    // Claim daily-arena once -> +50 XP, second claim -> 0 XP
    const arenaClaim = claimDailyQuest(first.next, 'daily-arena');
    expect(arenaClaim.rewardXp).toBe(50);
    expect(claimDailyQuest(arenaClaim.next, 'daily-arena').rewardXp).toBe(0);
  });

  it('tracks new varied quests cleanly and supports bounded rerolls while preserving finished quests', () => {
    const varied: DailyActivityState = {
      ...createDailyActivity('2026-12-01'),
      activeQuestIds: ['quiz-combo', 'lab-no-hints', 'arena-win', 'study-sections-2'],
      maxQuizCombo: 5,
      labsWithoutHints: 1,
      arenaDuelsWon: 0,
      sectionsRead: 2,
    };

    const derived = deriveDailyQuests(varied);
    expect(derived.find((q) => q.id === 'quiz-combo')?.completed).toBe(true);
    expect(derived.find((q) => q.id === 'lab-no-hints')?.completed).toBe(true);
    expect(derived.find((q) => q.id === 'arena-win')?.completed).toBe(false);
    expect(derived.find((q) => q.id === 'study-sections-2')?.completed).toBe(true);

    // Claim completed new quest
    const claimed = claimDailyQuest(varied, 'lab-no-hints');
    expect(claimed.rewardXp).toBe(90);

    // First reroll swaps only the incomplete arena slot and preserves the 3 completed/claimed slots
    const reroll1 = rerollDailyQuests(claimed.next);
    expect(reroll1.rerolledCount).toBe(1);
    expect(reroll1.next.rerollsUsed).toBe(1);
    expect(reroll1.next.activeQuestIds[0]).toBe('quiz-combo');
    expect(reroll1.next.activeQuestIds[1]).toBe('lab-no-hints');
    expect(reroll1.next.activeQuestIds[2]).not.toBe('arena-win');
    expect(reroll1.next.activeQuestIds[3]).toBe('study-sections-2');

    // Second reroll reaches cap
    const reroll2 = rerollDailyQuests({ ...reroll1.next, botDuelsFinished: 0, arenaDuelsFinished: 0 });
    expect(reroll2.rerolledCount).toBe(1);
    expect(reroll2.next.rerollsUsed).toBe(DAILY_QUEST_MAX_REROLLS);

    // Third reroll is blocked
    const reroll3 = rerollDailyQuests(reroll2.next);
    expect(reroll3.rerolledCount).toBe(0);
    expect(reroll3.next.rerollsUsed).toBe(DAILY_QUEST_MAX_REROLLS);

    // If all 4 quests are already completed, reroll does not burn a reroll
    const allDone: DailyActivityState = {
      ...createDailyActivity('2026-12-01'),
      activeQuestIds: ['daily-quiz', 'lab-pc', 'arena-bot', 'daily-buddy'],
      quizzesPassed: 1,
      pcLabsCompleted: 1,
      botDuelsFinished: 1,
      studyBuddyMessages: 1,
    };
    const noOp = rerollDailyQuests(allDone);
    expect(noOp.rerolledCount).toBe(0);
    expect(noOp.next.rerollsUsed).toBe(0);
  });
});

import { DEFAULT_PASS_MARK } from './lessonProgress';
import { QUIZ_LENGTH } from './quiz';

export const DAILY_QUEST_MAX_REROLLS = 2;

export type DailyQuestId =
  | 'daily-quiz'
  | 'quiz-perfect'
  | 'quiz-combo'
  | 'quiz-correct-10'
  | 'daily-lab'
  | 'lab-pc'
  | 'lab-net'
  | 'lab-no-hints'
  | 'daily-arena'
  | 'arena-win'
  | 'arena-bot'
  | 'arena-double'
  | 'daily-buddy'
  | 'buddy-deep-dive'
  | 'study-sections-2'
  | 'quiz-double';

export type DailyQuestAction =
  | 'curriculum'
  | 'lab-any'
  | 'lab-pc'
  | 'lab-net'
  | 'arena'
  | 'buddy';

export type DailyQuestTag = 'Quiz' | 'Lab' | 'Arena' | 'Study' | 'Challenge';

export interface DailyActivityState {
  day: string;
  quizzesPassed: number;
  perfectQuizzes: number;
  labsCompleted: number;
  studyBuddyMessages: number;
  arenaDuelsFinished: number;
  quizCorrectAnswers: number;
  maxQuizCombo: number;
  sectionsRead: number;
  pcLabsCompleted: number;
  netLabsCompleted: number;
  labsWithoutHints: number;
  arenaDuelsWon: number;
  botDuelsFinished: number;
  activeQuestIds: DailyQuestId[];
  rerollsUsed: number;
  claimedIds: string[];
}

export interface DailyQuest {
  id: DailyQuestId;
  title: string;
  description: string;
  xpReward: number;
  progress: number;
  target: number;
  completed: boolean;
  claimed: boolean;
  icon: 'book' | 'wrench' | 'term' | 'bolt';
  tag: DailyQuestTag;
  action: DailyQuestAction;
  actionLabel: string;
}

interface DailyQuestDefinition {
  id: DailyQuestId;
  title: string;
  description: string;
  xpReward: number;
  target: number;
  icon: 'book' | 'wrench' | 'term' | 'bolt';
  tag: DailyQuestTag;
  action: DailyQuestAction;
  actionLabel: string;
  getProgress: (activity: DailyActivityState) => number;
}

const QUEST_DEFINITIONS: Record<DailyQuestId, DailyQuestDefinition> = {
  'daily-quiz': {
    id: 'daily-quiz',
    title: 'Pass 1 lesson quiz',
    description: `Score at least ${DEFAULT_PASS_MARK}/${QUIZ_LENGTH} on any lesson quiz today.`,
    xpReward: 40,
    target: 1,
    icon: 'book',
    tag: 'Quiz',
    action: 'curriculum',
    actionLabel: 'Go to lessons',
    getProgress: (a) => a.quizzesPassed,
  },
  'quiz-perfect': {
    id: 'quiz-perfect',
    title: 'Ace a quiz (100%)',
    description: `Score a perfect ${QUIZ_LENGTH}/${QUIZ_LENGTH} on any lesson quiz today.`,
    xpReward: 85,
    target: 1,
    icon: 'book',
    tag: 'Challenge',
    action: 'curriculum',
    actionLabel: 'Go to lessons',
    getProgress: (a) => a.perfectQuizzes,
  },
  'quiz-combo': {
    id: 'quiz-combo',
    title: '5× answer streak',
    description: 'Hit a 5-question combo streak in a lesson quiz.',
    xpReward: 60,
    target: 5,
    icon: 'bolt',
    tag: 'Quiz',
    action: 'curriculum',
    actionLabel: 'Go to lessons',
    getProgress: (a) => a.maxQuizCombo,
  },
  'quiz-correct-10': {
    id: 'quiz-correct-10',
    title: 'Sharp shooter',
    description: 'Answer 10 lesson quiz questions correctly today.',
    xpReward: 55,
    target: 10,
    icon: 'book',
    tag: 'Quiz',
    action: 'curriculum',
    actionLabel: 'Go to lessons',
    getProgress: (a) => a.quizCorrectAnswers,
  },
  'daily-lab': {
    id: 'daily-lab',
    title: 'Finish 1 hands-on lab',
    description: 'Complete either the PC Build or Network Build lab.',
    xpReward: 60,
    target: 1,
    icon: 'wrench',
    tag: 'Lab',
    action: 'lab-any',
    actionLabel: 'Open lab',
    getProgress: (a) => a.labsCompleted,
  },
  'lab-pc': {
    id: 'lab-pc',
    title: 'PC builder shift',
    description: 'Complete the PC Build hands-on lab today.',
    xpReward: 70,
    target: 1,
    icon: 'wrench',
    tag: 'Lab',
    action: 'lab-pc',
    actionLabel: 'Open PC lab',
    getProgress: (a) => a.pcLabsCompleted,
  },
  'lab-net': {
    id: 'lab-net',
    title: 'Network engineer shift',
    description: 'Complete the Network Build hands-on lab today.',
    xpReward: 70,
    target: 1,
    icon: 'wrench',
    tag: 'Lab',
    action: 'lab-net',
    actionLabel: 'Open Network lab',
    getProgress: (a) => a.netLabsCompleted,
  },
  'lab-no-hints': {
    id: 'lab-no-hints',
    title: 'Solo technician',
    description: 'Finish a hands-on lab without unlocking XP hints.',
    xpReward: 90,
    target: 1,
    icon: 'wrench',
    tag: 'Challenge',
    action: 'lab-any',
    actionLabel: 'Open lab',
    getProgress: (a) => a.labsWithoutHints,
  },
  'daily-arena': {
    id: 'daily-arena',
    title: 'Complete 1 Arena 1v1 duel',
    description: 'Finish a live 8-bit 1v1 match in the Arena.',
    xpReward: 50,
    target: 1,
    icon: 'bolt',
    tag: 'Arena',
    action: 'arena',
    actionLabel: 'Enter Arena',
    getProgress: (a) => a.arenaDuelsFinished,
  },
  'arena-win': {
    id: 'arena-win',
    title: 'Arena victor',
    description: 'Win a live 1v1 duel in the Arena today.',
    xpReward: 85,
    target: 1,
    icon: 'bolt',
    tag: 'Challenge',
    action: 'arena',
    actionLabel: 'Enter Arena',
    getProgress: (a) => a.arenaDuelsWon,
  },
  'arena-bot': {
    id: 'arena-bot',
    title: 'Spar with BYTE Bot',
    description: 'Finish a Test 1v1 duel against BYTE Bot in the Arena.',
    xpReward: 35,
    target: 1,
    icon: 'bolt',
    tag: 'Arena',
    action: 'arena',
    actionLabel: 'Enter Arena',
    getProgress: (a) => a.botDuelsFinished,
  },
  'arena-double': {
    id: 'arena-double',
    title: 'Arena double-header',
    description: 'Finish 2 live 1v1 duels in the Arena today.',
    xpReward: 95,
    target: 2,
    icon: 'bolt',
    tag: 'Challenge',
    action: 'arena',
    actionLabel: 'Enter Arena',
    getProgress: (a) => a.arenaDuelsFinished,
  },
  'daily-buddy': {
    id: 'daily-buddy',
    title: 'Ask BYTE 1 question',
    description: 'Chat with Study Buddy about any hardware or network topic.',
    xpReward: 25,
    target: 1,
    icon: 'term',
    tag: 'Study',
    action: 'buddy',
    actionLabel: 'Ask BYTE',
    getProgress: (a) => a.studyBuddyMessages,
  },
  'buddy-deep-dive': {
    id: 'buddy-deep-dive',
    title: 'Curiosity check',
    description: 'Ask Study Buddy 3 questions today.',
    xpReward: 45,
    target: 3,
    icon: 'term',
    tag: 'Study',
    action: 'buddy',
    actionLabel: 'Ask BYTE',
    getProgress: (a) => a.studyBuddyMessages,
  },
  'study-sections-2': {
    id: 'study-sections-2',
    title: 'Read 2 lesson sections',
    description: 'Check off 2 reading sections in Learn mode today.',
    xpReward: 40,
    target: 2,
    icon: 'book',
    tag: 'Study',
    action: 'curriculum',
    actionLabel: 'Go to lessons',
    getProgress: (a) => a.sectionsRead,
  },
  'quiz-double': {
    id: 'quiz-double',
    title: 'Double quiz run',
    description: 'Pass 2 lesson quizzes today.',
    xpReward: 80,
    target: 2,
    icon: 'book',
    tag: 'Challenge',
    action: 'curriculum',
    actionLabel: 'Go to lessons',
    getProgress: (a) => a.quizzesPassed,
  },
};

export const QUEST_BUCKETS: readonly (readonly DailyQuestId[])[] = [
  ['daily-quiz', 'quiz-perfect', 'quiz-combo', 'quiz-correct-10'],
  ['daily-lab', 'lab-pc', 'lab-net', 'lab-no-hints'],
  ['daily-arena', 'arena-win', 'arena-bot', 'arena-double'],
  ['daily-buddy', 'buddy-deep-dive', 'study-sections-2', 'quiz-double'],
];

const KNOWN_QUEST_IDS = new Set<string>(Object.keys(QUEST_DEFINITIONS));

function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function parseUtcDayNumber(day: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const date = Number(match[3]);
  const utcMs = Date.UTC(year, month - 1, date);
  const check = new Date(utcMs);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== date
  ) {
    return null;
  }
  return Math.floor(utcMs / 86_400_000);
}

function rawCyclePermutation(cycle: number, bucketIndex: number, size: number): number[] {
  const indices = Array.from({ length: size }, (_, i) => i);
  let state = hashSeed(`cycle:${cycle}:bucket:${bucketIndex}`) || 1;
  for (let i = size - 1; i > 0; i -= 1) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const j = state % (i + 1);
    const tmp = indices[i];
    indices[i] = indices[j];
    indices[j] = tmp;
  }
  return indices;
}

/**
 * Picks 4 quests (1 per bucket) deterministically for `day` while ensuring that
 * consecutive calendar days never repeat any quest back-to-back and every quest
 * in each 4-item bucket appears once per 4-day cycle.
 */
export function pickDailyQuestIds(day: string): DailyQuestId[] {
  const dayNumber = parseUtcDayNumber(day);
  if (dayNumber === null) {
    return QUEST_BUCKETS.map(
      (bucket, bucketIndex) => bucket[hashSeed(`${day}:slot:${bucketIndex}`) % bucket.length],
    );
  }

  return QUEST_BUCKETS.map((bucket, bucketIndex) => {
    const size = bucket.length;
    const cycle = Math.floor(dayNumber / size);
    const pos = ((dayNumber % size) + size) % size;
    const perm = rawCyclePermutation(cycle, bucketIndex, size);
    const prevCycleLast = rawCyclePermutation(cycle - 1, bucketIndex, size)[size - 1];
    if (perm[0] === prevCycleLast && size > 1) {
      // Swapping only indices 0 and 1 keeps index (size - 1) unchanged for next cycle.
      const tmp = perm[0];
      perm[0] = perm[1];
      perm[1] = tmp;
    }
    return bucket[perm[pos]];
  });
}

function resolveActiveQuestIds(
  ids: readonly string[] | undefined,
  day: string,
): DailyQuestId[] {
  if (
    Array.isArray(ids) &&
    ids.length === QUEST_BUCKETS.length &&
    ids.every((id) => typeof id === 'string' && KNOWN_QUEST_IDS.has(id)) &&
    new Set(ids).size === QUEST_BUCKETS.length
  ) {
    return [...(ids as DailyQuestId[])];
  }
  return pickDailyQuestIds(day);
}

export function createDailyActivity(day: string): DailyActivityState {
  return {
    day,
    quizzesPassed: 0,
    perfectQuizzes: 0,
    labsCompleted: 0,
    studyBuddyMessages: 0,
    arenaDuelsFinished: 0,
    quizCorrectAnswers: 0,
    maxQuizCombo: 0,
    sectionsRead: 0,
    pcLabsCompleted: 0,
    netLabsCompleted: 0,
    labsWithoutHints: 0,
    arenaDuelsWon: 0,
    botDuelsFinished: 0,
    activeQuestIds: pickDailyQuestIds(day),
    rerollsUsed: 0,
    claimedIds: [],
  };
}

/** Resets counters cleanly when the calendar day rolls over or state is missing. */
export function ensureDailyActivity(
  state: Partial<DailyActivityState> | null | undefined,
  today: string,
): DailyActivityState {
  if (!state || state.day !== today) {
    return createDailyActivity(today);
  }
  return {
    day: state.day,
    quizzesPassed: Math.max(0, Number(state.quizzesPassed) || 0),
    perfectQuizzes: Math.max(0, Number(state.perfectQuizzes) || 0),
    labsCompleted: Math.max(0, Number(state.labsCompleted) || 0),
    studyBuddyMessages: Math.max(0, Number(state.studyBuddyMessages) || 0),
    arenaDuelsFinished: Math.max(0, Number(state.arenaDuelsFinished) || 0),
    quizCorrectAnswers: Math.max(0, Number(state.quizCorrectAnswers) || 0),
    maxQuizCombo: Math.max(0, Number(state.maxQuizCombo) || 0),
    sectionsRead: Math.max(0, Number(state.sectionsRead) || 0),
    pcLabsCompleted: Math.max(0, Number(state.pcLabsCompleted) || 0),
    netLabsCompleted: Math.max(0, Number(state.netLabsCompleted) || 0),
    labsWithoutHints: Math.max(0, Number(state.labsWithoutHints) || 0),
    arenaDuelsWon: Math.max(0, Number(state.arenaDuelsWon) || 0),
    botDuelsFinished: Math.max(0, Number(state.botDuelsFinished) || 0),
    activeQuestIds: resolveActiveQuestIds(state.activeQuestIds, state.day),
    rerollsUsed: Math.min(
      DAILY_QUEST_MAX_REROLLS,
      Math.max(0, Math.floor(Number(state.rerollsUsed) || 0)),
    ),
    claimedIds: Array.isArray(state.claimedIds) ? state.claimedIds : [],
  };
}

export function deriveDailyQuests(activity: DailyActivityState): DailyQuest[] {
  const claimed = new Set(activity.claimedIds);
  const activeIds = resolveActiveQuestIds(activity.activeQuestIds, activity.day);

  return activeIds.map((id) => {
    const def = QUEST_DEFINITIONS[id];
    const rawProgress = Math.max(0, Number(def.getProgress(activity)) || 0);
    const progress = Math.min(rawProgress, def.target);
    return {
      id: def.id,
      title: def.title,
      description: def.description,
      xpReward: def.xpReward,
      progress,
      target: def.target,
      completed: progress >= def.target,
      claimed: claimed.has(def.id),
      icon: def.icon,
      tag: def.tag,
      action: def.action,
      actionLabel: def.actionLabel,
    };
  });
}

export function rerollDailyQuests(activity: DailyActivityState): {
  next: DailyActivityState;
  rerolledCount: number;
} {
  const normalized = ensureDailyActivity(activity, activity.day);
  if (normalized.rerollsUsed >= DAILY_QUEST_MAX_REROLLS) {
    return { next: normalized, rerolledCount: 0 };
  }

  const currentQuests = deriveDailyQuests(normalized);
  const nextRerollNum = normalized.rerollsUsed + 1;
  let rerolledCount = 0;

  const nextActiveIds = currentQuests.map((quest, idx) => {
    if (quest.completed || quest.claimed) {
      return quest.id;
    }
    const bucket = QUEST_BUCKETS[idx] ?? QUEST_BUCKETS[0];
    const alternatives = bucket.filter((candidate) => candidate !== quest.id);
    if (alternatives.length === 0) return quest.id;
    const pickIdx = hashSeed(`${normalized.day}:reroll:${nextRerollNum}:slot:${idx}`) % alternatives.length;
    rerolledCount += 1;
    return alternatives[pickIdx];
  });

  if (rerolledCount === 0) {
    return { next: normalized, rerolledCount: 0 };
  }

  return {
    next: {
      ...normalized,
      activeQuestIds: nextActiveIds,
      rerollsUsed: nextRerollNum,
    },
    rerolledCount,
  };
}

export function claimDailyQuest(
  activity: DailyActivityState,
  questId: DailyQuestId,
): { next: DailyActivityState; rewardXp: number } {
  const quest = deriveDailyQuests(activity).find((q) => q.id === questId);
  if (!quest || !quest.completed || quest.claimed) {
    return { next: activity, rewardXp: 0 };
  }
  return {
    next: {
      ...activity,
      claimedIds: [...activity.claimedIds, questId],
    },
    rewardXp: quest.xpReward,
  };
}

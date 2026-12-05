import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import { playSfx } from '../audio/soundEffects';
import { ALL_QUIZ_QUESTIONS, getQuizQuestionById, QUIZ_BANK } from '../data/quizBank';
import { ARENA_SCENARIO_BY_ID, ARENA_SCENARIOS } from '../data/arenaScenarios';
import { getTrackProgress, isLessonKeyLocked, LESSON_XP_BY_KEY, lessonLabel, TRACKS } from '../data/curriculum';
import { LESSON_CONTENT } from '../data/lessons';
import type { LessonCompletion } from '../domain/entities/progress';
import type { QuizSession } from '../domain/entities/quiz';
import {
  DEFAULT_PASS_MARK,
  isQuizPassed,
  lessonKeyFor,
  mergeCompletedSections,
  recordCompletion,
  recordSectionCompletion,
  type CompletedSectionsMap,
} from '../domain/rules/lessonProgress';
import {
  currentCombo,
  isFinished,
  nextQuestion,
  parseLessonKey,
  scoreQuiz,
  selectChoice,
  startQuiz,
  submitAnswer,
} from '../domain/rules/quiz';
import { services } from '../composition';
import type { AuthUser, ClassroomSummary, LeaderboardEntry, SyncOperation } from '../application/ports';
import { generateArenaDuelTokens, resolveArenaQuestion } from '../domain/rules/arenaQuestions';
import {
  buildBotDuelAnswers,
  createInitialArenaStats,
  determineDuelWinner,
  DUEL_QUESTION_COUNT,
  sanitizeDuelAnswers,
  type ArenaStats,
  type DuelProgressEvent,
  type DuelRoom,
  type DuelTrack,
  type DuelWagerMode,
} from '../domain/rules/duel';
import {
  createInitialNetState,
  currentNetworkHintStep,
  hasNextNetworkHint,
  isNetworkBuildComplete,
  isNetworkHintUsedForCurrentStep,
  missingNetworkSteps,
  nextNetworkHint,
  placeDevice,
  runPingCheck,
  saveDeviceConfig,
  selectCable,
  selectDevice,
  wireLink,
} from '../domain/rules/network';
import {
  applyThermalPaste,
  createInitialPcState,
  fastenM2Screw,
  hasNextPcHint,
  installedPcPartsCount,
  isPcBuildComplete,
  isPcHintUsedForCurrentStep,
  missingPcParts,
  nextHint,
  placeM2Screw,
  placePart,
  pressM2Flat,
  removeM2Screw,
  removeRamStick,
  returnToBoardStage,
  rotateCpuPart,
  seatGpuCard,
  seatRamStick,
  selectPart,
  setBuildMode,
  swapCooler,
  swapGpu,
  toggleCpuLever,
  toggleGpuLatch,
  toggleRamClips,
  TOTAL_PC_PARTS,
  TOTAL_PC_STEPS,
  wipeThermalPaste,
  enterCaseStage,
} from '../domain/rules/pcBuild';
import {
  fastenBoardScrew as fastenBoardScrewRule,
  fastenGpuBracketScrew as fastenGpuBracketScrewRule,
  fastenPsuScrew as fastenPsuScrewRule,
  installIoShield as installIoShieldRule,
  lowerBoard as lowerBoardRule,
  placeBoardScrew as placeBoardScrewRule,
  placeCasePart as placeCasePartRule,
  placeCasePsu as placeCasePsuRule,
  placeGpuBracketScrew as placeGpuBracketScrewRule,
  placePsuScrew as placePsuScrewRule,
  selectCase as selectCaseRule,
  swapCasePsu as swapCasePsuRule,
} from '../domain/rules/caseStage';
import {
  connectCableHeader as connectCableHeaderRule,
  connectCablePsu as connectCablePsuRule,
  unplugCable as unplugCableRule,
} from '../domain/rules/cableConnections';
import {
  applyBootFix as applyBootFixRule,
  runPowerOn as runPowerOnRule,
  unmountBoardForFailedPost as unmountBoardRule,
} from '../domain/rules/bootSequence';
import {
  claimDailyQuest as claimDailyQuestRule,
  createDailyActivity,
  DAILY_QUEST_MAX_REROLLS,
  ensureDailyActivity,
  rerollDailyQuests as rerollDailyQuestsRule,
  type DailyActivityState,
  type DailyQuestId,
} from '../domain/rules/dailyQuests';
import {
  canBuyRestore,
  canRestore,
  createInitialStreak,
  MAX_STREAK_RESTORES,
  recordActivity,
  STREAK_RESTORE_COST_XP,
  type StreakState,
} from '../domain/rules/streak';
import { buildLabMistake, buildQuizMistake, type StudyMistake } from '../domain/rules/studyContext';
import {
  summarizeNetworkBuild,
  summarizePcBuild,
  summarizeQuiz,
  type LabNextMission,
} from '../domain/rules/summaries';
import {
  calculateTotalXp,
  calculateWeeklyXp,
  deriveLevel,
  effectiveStreak,
  LAB_HINT_COST_XP,
  localDayString,
} from '../domain/rules/xp';

const ACTIVE_DUEL_LOCK_MSG = 'Finish or forfeit your active 1v1 duel first.';
const isLockedInActiveDuel = (state: { activeDuel: DuelRoom | null }) =>
  state.activeDuel?.status === 'active';

/** Returns a user-facing lock reason when Study Buddy is disabled (quiz, lab exam, or active 1v1 fight). */
export function getStudyBuddyLockReason(state: {
  view: ViewId;
  activeDuel: DuelRoom | null;
}): string | null {
  if (state.activeDuel?.status === 'active') {
    return 'Study Buddy is disabled during a 1v1 Arena fight.';
  }
  if (state.view === 'quiz') {
    return 'Study Buddy is disabled during quizzes.';
  }
  if (state.view === 'lesson') {
    return 'Study Buddy is disabled during hands-on lab exams.';
  }
  return null;
}

function resolveLabNextMission(
  trackId: 'hw' | 'net',
  completions: readonly LessonCompletion[],
): LabNextMission {
  const track = TRACKS[trackId];
  const progress = getTrackProgress(trackId, completions);
  const curIdx = progress.lessons.findIndex((l) => l.status === 'cur');
  if (curIdx < 0) {
    return {
      next: ['Back to the curriculum', 'All lessons in this track complete!', 'Keep your streak going'],
      nextRoute: 'curriculum',
    };
  }
  const lesson = track.lessons[curIdx];
  const curKey = lessonKeyFor(trackId, curIdx);
  const meta = `${lesson.minutes} min · +${lesson.xp} XP`;
  return lesson.kind === 'final'
    ? {
        next: [lessonLabel(lesson, curIdx), 'Take the final quiz to complete this track', meta],
        nextRoute: `quiz/${curKey}`,
      }
    : {
        next: [lessonLabel(lesson, curIdx), lesson.subtitle, meta],
        nextRoute: `learn/${curKey}`,
      };
}
import type {
  AchievementFilter,
  CableHeaderId,
  CableId,
  CableType,
  CaseId,
  CaseSlotId,
  ChatState,
  CompletionSummary,
  LabId,
  LeaderboardPeriod,
  NetDeviceConfig,
  NetDeviceId,
  NetLinkId,
  NetworkLabState,
  PcBuildMode,
  PcBuildState,
  PcComponentId,
  PcSlotId,
  PsuPortId,
  RamSlotId,
  PracticeFilter,
  ProfileSettings,
  SessionLength,
  SessionMode,
  SetupModalState,
  ThemeMode,
  TrackId,
  ViewId,
} from '../types/streakbyte';

const VALID_VIEWS: readonly ViewId[] = [
  'dashboard',
  'curriculum',
  'lesson',
  'arena',
  'practice',
  'achievements',
  'leaderboard',
  'profile',
  'complete',
  'login',
  'quiz',
  'learn',
];

export { PC_HINTS, PC_SLOT_TO_PART } from '../domain/rules/pcBuild';
export { NET_DEVICE_NAMES } from '../domain/rules/network';
export const LOCAL_TEST_DUEL_ID = 'local-test-duel';
const ALL_QUIZ_IDS = ALL_QUIZ_QUESTIONS.map((q) => q.id);

export const CABLE_COLORS: Record<CableType, string> = {
  eth: '#22d3ee',
  fiber: '#34d399',
  coax: '#a3add1',
};

export function parseHash(hash: string): { view: ViewId; lab?: LabId; quiz?: string; learn?: string } {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  const [rawHead, sub] = (raw || 'dashboard').split('/');
  const head = rawHead === 'sandboxes' ? 'lesson' : rawHead;
  const view: ViewId = (VALID_VIEWS as readonly string[]).includes(head)
    ? (head as ViewId)
    : 'dashboard';

  if (view === 'lesson') {
    return { view, lab: sub === 'network' ? 'net' : 'pc' };
  }
  if (view === 'quiz') {
    return { view, quiz: sub ?? '' };
  }
  if (view === 'learn') {
    return { view, learn: sub ?? '' };
  }
  return { view };
}

function createInitialSetupModal(): SetupModalState {
  return {
    open: false,
    target: 'pc',
    title: 'Final Lesson: Build a PC',
    mode: 'guided',
    length: '5',
  };
}

function createInitialProfileSettings(): ProfileSettings {
  return {
    displayName: '',
    email: '',
    selectedTracks: ['hw', 'net'],
    onboardingCompleted: false,
    dailyGoal: '5',
    dailyReminder: true,
    soundEffects: true,
    hintsByDefault: true,
    geminiApiKey: '',
  };
}

function sanitizeTracks(tracks: readonly TrackId[]): TrackId[] {
  const valid = tracks.filter((t): t is TrackId => t === 'hw' || t === 'net');
  return valid.length > 0 ? Array.from(new Set(valid)) : ['hw', 'net'];
}

function learnerFirstName(profileSettings: ProfileSettings, authUser: AuthUser | null): string {
  const full = (profileSettings.displayName || authUser?.displayName || 'Learner').trim();
  return full.split(/\s+/)[0] || 'Learner';
}

function maybeLevelUp(prevXp: number, nextXp: number, soundEnabled: boolean) {
  const prev = deriveLevel(prevXp);
  const next = deriveLevel(nextXp);
  if (next.level > prev.level) {
    playSfx('levelUp', { enabled: soundEnabled });
    return { level: next.level, title: next.title, tick: Date.now() };
  }
  return null;
}

function createInitialChatState(): ChatState {
  return {
    open: false,
    hasOpened: false,
    showSuggestions: true,
    isLoading: false,
    messages: [],
  };
}

let msgCounter = 0;
function nextMsgId(): string {
  msgCounter += 1;
  return `msg-${Date.now()}-${msgCounter}`;
}

async function syncCurrentUserLeaderboard(get: () => StreakByteStore): Promise<void> {
  const state = get();
  if (state.isGuest || !state.authUser) return;
  const today = localDayString();
  const totalXp = calculateTotalXp(state.completions, LESSON_XP_BY_KEY, state.labBonusXp, state.xpSpent);
  await services.progress.syncLeaderboardEntry({
    displayName: state.profileSettings.displayName || state.authUser.displayName || 'Learner',
    avatarUrl: state.authUser.avatarUrl,
    weeklyXp: calculateWeeklyXp(state.completions, LESSON_XP_BY_KEY, new Date(), state.labBonusXp, state.xpSpent),
    allTimeXp: totalXp,
    streakDays: effectiveStreak(state.streak, today),
  });
}

async function persistOrQueue(
  get: () => StreakByteStore,
  set: (partial: Partial<StreakByteStore>) => void,
  op: Omit<SyncOperation, 'id' | 'createdAt'>,
  saveFn: () => Promise<void>,
): Promise<void> {
  // Always enqueue synchronously so offline writes are durable immediately.
  void services.syncQueue.enqueue(op).catch(() => undefined);

  const isSignedIn = !get().isGuest && Boolean(get().authUser);
  if (!isSignedIn) {
    await saveFn().catch(() => undefined);
    return;
  }

  if (get().isOnline) {
    // Batch ops enqueued in the same synchronous turn, then flush once to backend.
    await Promise.resolve();
    await get().flushSyncQueue();
    return;
  }

  await saveFn().catch(() => undefined);
  const pending = await services.syncQueue.pending().catch(() => []);
  set({ pendingSyncCount: pending.length });
}

function buyLabHint(
  current: StreakByteStore,
  get: () => StreakByteStore,
  set: (partial: Partial<StreakByteStore>) => void,
  hasHint: boolean,
): boolean {
  if (current.labTimedOut || current.labSessionMode === 'timed' || !hasHint) return false;
  const availableXp = calculateTotalXp(
    current.completions,
    LESSON_XP_BY_KEY,
    current.labBonusXp,
    current.xpSpent,
  );
  if (availableXp < LAB_HINT_COST_XP) {
    get().showToast(`Need ${LAB_HINT_COST_XP} XP to buy a hint.`);
    return false;
  }
  const nextSpent = current.xpSpent + LAB_HINT_COST_XP;
  set({ xpSpent: nextSpent });
  get().showToast(`Hint unlocked (-${LAB_HINT_COST_XP} XP)`);
  void persistOrQueue(
    get,
    set,
    { type: 'save-xp-spent', payload: nextSpent },
    () => services.progress.saveXpSpent(nextSpent),
  );
  if (!current.isGuest && current.authUser) {
    void syncCurrentUserLeaderboard(get)
      .then(() => get().refreshLeaderboard())
      .catch(() => undefined);
  }
  return true;
}

export interface StreakByteStore {
  view: ViewId;
  authUser: AuthUser | null;
  isGuest: boolean;
  isOnline: boolean;
  pendingSyncCount: number;
  isSyncing: boolean;
  activeLab: LabId;
  theme: ThemeMode;
  track: TrackId;
  searchQuery: string;
  practiceFilter: PracticeFilter;
  achievementFilter: AchievementFilter;
  leaderboardPeriod: LeaderboardPeriod;
  lessonSeconds: number;
  labSessionMode: SessionMode;
  labTimedOut: boolean;
  setupModal: SetupModalState;
  pc: PcBuildState;
  net: NetworkLabState;
  completion: CompletionSummary | null;
  quiz: QuizSession | null;
  /** Lesson key shown on the Learn page, e.g. "hw-3". */
  learnKey: string | null;
  /** Most recent quiz or lab error, offered as 1-click context for Study Buddy. */
  lastMistake: StudyMistake | null;
  /** Lessons whose quiz was passed. Locks and unlocks are derived from this. */
  completions: LessonCompletion[];
  /** Per-lesson checked section indices, persisted offline-first and synced across devices. */
  completedSections: CompletedSectionsMap;
  streak: StreakState;
  labBonusXp: number;
  xpSpent: number;
  dailyActivity: DailyActivityState;
  leaderboard: LeaderboardEntry[];
  classrooms: ClassroomSummary[];
  selectedClassroomId: string | null;
  arenaTab: 'duel' | 'practice';
  arenaStats: ArenaStats;
  activeDuel: DuelRoom | null;
  openClassroomDuels: DuelRoom[];
  opponentProgress: DuelProgressEvent | null;
  profileLoaded: boolean;
  profileSettings: ProfileSettings;
  chat: ChatState;
  toastMessage: string | null;
  toastTick: number;
  levelUpEvent: { level: number; title: string; tick: number } | null;
  dismissLevelUp: () => void;
  claimDailyQuest: (questId: DailyQuestId) => void;
  rerollDailyQuests: () => void;
  restoreCurrentStreak: () => Promise<void>;
  buyStreakRestore: () => Promise<void>;

  // Arena & Live 1v1 Duels
  setArenaTab: (tab: 'duel' | 'practice') => void;
  refreshClassroomDuels: (opts?: { syncClassrooms?: boolean; notify?: boolean }) => Promise<void>;
  createDuelRoom: (opts: {
    track: DuelTrack;
    wagerXp: number;
    wagerMode?: DuelWagerMode;
    classroomId: string | null;
  }) => Promise<boolean>;
  startBotTestDuel: (track: DuelTrack) => void;
  joinDuelRoom: (code: string) => Promise<boolean>;
  setDuelReady: (ready: boolean) => Promise<void>;
  submitDuelResult: (score: number, timeMs: number, answers?: Array<number | null>) => Promise<boolean>;
  cancelOrForfeitDuel: () => Promise<void>;
  setActiveDuel: (room: DuelRoom | null) => void;
  setOpponentProgress: (progress: DuelProgressEvent | null) => void;

  // Offline sync
  setOnlineStatus: (online: boolean) => void;
  refreshPendingSyncCount: () => Promise<void>;
  flushSyncQueue: () => Promise<void>;

  // Auth & session
  setAuthUser: (user: AuthUser | null) => void;
  loginAsGuest: () => void;
  logout: () => Promise<void>;
  loadAuthUser: () => Promise<AuthUser | null>;
  loadUserData: () => Promise<void>;
  refreshLeaderboard: () => Promise<void>;
  completeOnboarding: (tracks: TrackId[]) => Promise<void>;
  setSelectedTracks: (tracks: TrackId[]) => void;
  saveProfileSettings: () => Promise<void>;

  // Classrooms
  selectClassroom: (classroomId: string | null) => void;
  createClassroom: (name: string) => Promise<{ ok: boolean; error?: string }>;
  joinClassroom: (code: string) => Promise<{ ok: boolean; error?: string }>;
  leaveClassroom: (classroomId: string) => Promise<void>;

  // Navigation & shell
  syncFromHash: (hash: string) => void;
  navigate: (route: string) => void;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  showToast: (message: string) => void;
  clearToast: () => void;

  // Curriculum & filters
  setTrack: (track: TrackId) => void;
  setSearchQuery: (query: string) => void;
  setPracticeFilter: (filter: PracticeFilter) => void;
  setAchievementFilter: (filter: AchievementFilter) => void;
  setLeaderboardPeriod: (period: LeaderboardPeriod) => void;

  // Session setup modal
  openSetup: (target: 'pc' | 'network', title?: string) => void;
  closeSetup: () => void;
  setSetupMode: (mode: SessionMode) => void;
  setSetupLength: (length: SessionLength) => void;
  startSessionFromModal: () => void;

  // Lesson player timer
  tickLessonTimer: () => void;
  retryTimedLab: () => void;

  // PC Build lab
  selectPcPart: (part: PcComponentId | null) => void;
  placePcPart: (slotId: PcSlotId, draggedPart?: PcComponentId) => boolean;
  toggleCpuLever: () => boolean;
  rotateCpu: () => void;
  applyThermalPaste: (durationMs?: number) => boolean;
  wipeThermalPaste: () => boolean;
  toggleRamClips: (slotId: RamSlotId) => boolean;
  seatRamStick: (slotId: RamSlotId) => boolean;
  removeRamStick: (slotId: RamSlotId) => boolean;
  removeM2Screw: () => boolean;
  pressM2Flat: () => boolean;
  placeM2Screw: () => boolean;
  fastenM2Screw: () => boolean;
  toggleGpuLatch: () => boolean;
  seatGpuCard: () => boolean;
  setPcBuildMode: (mode: PcBuildMode) => boolean;
  enterPcCaseStage: () => boolean;
  returnToPcBoardStage: () => boolean;
  swapPcCooler: () => boolean;
  swapPcGpu: () => boolean;
  placePcCasePart: (slotId: CaseSlotId, draggedPart?: PcComponentId) => boolean;
  selectPcCase: (caseId: CaseId) => boolean;
  installCaseIoShield: () => boolean;
  lowerBoardIntoCase: () => boolean;
  placeBoardScrew: (screwId?: string) => boolean;
  fastenBoardScrew: (screwId?: string) => boolean;
  placeCasePsu: (psuId: PcComponentId) => boolean;
  placePsuScrew: (screwId?: string) => boolean;
  fastenPsuScrew: (screwId?: string) => boolean;
  placeGpuBracketScrew: (screwId?: string) => boolean;
  fastenGpuBracketScrew: (screwId?: string) => boolean;
  connectCablePsu: (cableId: CableId, portId?: PsuPortId) => boolean;
  connectCableHeader: (cableId: CableId, headerId: CableHeaderId) => boolean;
  unplugCable: (cableId: CableId) => boolean;
  swapCasePsu: () => boolean;
  unmountBoardAfterFailedPost: () => boolean;
  powerOnPc: () => boolean;
  applyBootFix: () => boolean;
  triggerPcHint: () => void;
  completePcBuild: () => void;

  // Network Build lab
  selectNetworkDevice: (device: NetDeviceId | null) => void;
  placeNetworkDevice: (spot: NetDeviceId, draggedDevice?: NetDeviceId) => boolean;
  selectNetworkCable: (cable: CableType | null) => void;
  wireNetworkLink: (linkId: NetLinkId, draggedCable?: CableType) => boolean;
  openNetworkConfig: (device: NetDeviceId) => void;
  closeNetworkConfig: () => void;
  saveNetworkConfig: (config: NetDeviceConfig) => boolean;
  triggerNetworkHint: () => void;
  runNetworkPing: () => boolean;
  completeNetworkBuild: () => void;

  // Quiz
  selectQuizChoice: (choiceIndex: number) => void;
  submitQuizAnswer: () => void;
  nextQuizQuestion: () => void;

  // Lesson progress
  loadCompletions: () => Promise<void>;
  markLessonSectionCompleted: (lessonKey: string, sectionIndex: number) => void;
  recordLessonResult: (lessonKey: string, correct: number, total: number) => void;

  // Profile
  updateProfileSettings: (patch: Partial<ProfileSettings>) => void;

  // Chat
  setChatOpen: (open: boolean) => void;
  sendChatMessage: (text: string) => void;

  // Reset helper (for tests)
  resetAll: () => void;
}

const safeStorage: StateStorage = {
  getItem: (name) => {
    try {
      return typeof window !== 'undefined' && window.localStorage
        ? window.localStorage.getItem(name)
        : null;
    } catch {
      return null;
    }
  },
  setItem: (name, value) => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(name, value);
      }
    } catch {
      // Ignore storage quota / private-mode errors
    }
  },
  removeItem: (name) => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(name);
      }
    } catch {
      // Ignore storage errors
    }
  },
};

export const useStreakByteStore = create<StreakByteStore>()(
  persist(
    (set, get) => ({
      view: 'login',
      authUser: null,
      isGuest: false,
      isOnline: typeof navigator === 'undefined' ? true : navigator.onLine,
      pendingSyncCount: 0,
      isSyncing: false,
      activeLab: 'pc',
      theme: 'dark',
      track: 'hw',
      searchQuery: '',
      practiceFilter: 'all',
      achievementFilter: 'all',
      leaderboardPeriod: 'w',
      lessonSeconds: 0,
      labSessionMode: 'guided',
      labTimedOut: false,
      setupModal: createInitialSetupModal(),
      pc: createInitialPcState(),
      net: createInitialNetState(),
      completion: null,
      quiz: null,
      learnKey: null,
      lastMistake: null,
      completions: [],
      completedSections: {},
      streak: createInitialStreak(),
      labBonusXp: 0,
      xpSpent: 0,
      dailyActivity: createDailyActivity(localDayString()),
      leaderboard: [],
      classrooms: [],
      selectedClassroomId: null,
      arenaTab: 'duel',
      arenaStats: createInitialArenaStats(),
      activeDuel: null,
      openClassroomDuels: [],
      opponentProgress: null,
      profileLoaded: false,
      profileSettings: createInitialProfileSettings(),
      chat: createInitialChatState(),
      toastMessage: null,
      toastTick: 0,
      levelUpEvent: null,
      dismissLevelUp: () => set({ levelUpEvent: null }),

      setOnlineStatus: (online) => {
        const wasOffline = !get().isOnline;
        set({ isOnline: online });
        if (online && (wasOffline || get().pendingSyncCount > 0)) {
          void get().flushSyncQueue();
        }
      },

      refreshPendingSyncCount: async () => {
        try {
          const items = await services.syncQueue.pending();
          set({ pendingSyncCount: items.length });
        } catch {
          set({ pendingSyncCount: 0 });
        }
      },

      flushSyncQueue: async () => {
        const current = get();
        if (current.isSyncing || !current.isOnline || current.isGuest || !current.authUser) return;
        const before = await services.syncQueue.pending().catch(() => []);
        if (before.length === 0) {
          set({ pendingSyncCount: 0 });
          return;
        }
        set({ isSyncing: true });
        try {
          await services.syncQueue.flush(async (op) => {
            if (op.type === 'save-streak') {
              await services.progress.saveStreak(op.payload as StreakState);
            } else if (op.type === 'save-settings') {
              await services.progress.saveSettings(op.payload as ProfileSettings);
            } else if (op.type === 'complete-lesson') {
              await services.progress.saveLessonCompletion(op.payload as LessonCompletion);
            } else if (op.type === 'save-completed-sections') {
              await services.progress.saveCompletedSections(op.payload as CompletedSectionsMap);
            } else if (op.type === 'save-lab-bonus-xp') {
              await services.progress.saveLabBonusXp(Number(op.payload) || 0);
            } else if (op.type === 'save-xp-spent') {
              await services.progress.saveXpSpent(Number(op.payload) || 0);
            }
          });
          const after = await services.syncQueue.pending().catch(() => []);
          const syncedCount = Math.max(0, before.length - after.length);
          const hasUserVisibleSync = before.some((op) => op.type !== 'save-completed-sections');
          set({ pendingSyncCount: after.length, isSyncing: false });
          if (syncedCount > 0 && hasUserVisibleSync) {
            void syncCurrentUserLeaderboard(get)
              .then(() => get().refreshLeaderboard())
              .catch(() => undefined);
            get().showToast(
              `Synced ${syncedCount} offline ${syncedCount === 1 ? 'change' : 'changes'}.`,
            );
          }
        } catch {
          const after = await services.syncQueue.pending().catch(() => []);
          set({ pendingSyncCount: after.length, isSyncing: false });
        }
      },

      restoreCurrentStreak: async () => {
        const current = get();
        const today = localDayString();
        if (!canRestore(current.streak, today)) {
          get().showToast('No streak restore available right now.');
          return;
        }
        try {
          const restored = await services.progress.restoreStreakServer(today);
          playSfx('levelUp', { enabled: get().profileSettings.soundEffects });
          set({ streak: restored });
          if (!get().isGuest && get().authUser) {
            void syncCurrentUserLeaderboard(get)
              .then(() => get().refreshLeaderboard())
              .catch(() => undefined);
          }
          get().showToast(`Streak restored! ${restored.current} day streak.`);
        } catch (err) {
          get().showToast(err instanceof Error ? err.message : 'Could not restore streak.');
        }
      },

      buyStreakRestore: async () => {
        const current = get();
        if (current.streak.restoresLeft >= MAX_STREAK_RESTORES) {
          get().showToast('You already hold the maximum number of streak restores.');
          return;
        }
        const availableXp = calculateTotalXp(
          current.completions,
          LESSON_XP_BY_KEY,
          current.labBonusXp,
          current.xpSpent,
        );
        if (!canBuyRestore(current.streak, availableXp)) {
          get().showToast(`You need ${STREAK_RESTORE_COST_XP} XP to buy a streak restore.`);
          return;
        }
        try {
          if (!current.isGuest && current.authUser) {
            await syncCurrentUserLeaderboard(get);
          }
          const { streak, xpSpent } = await services.progress.buyStreakRestore(availableXp);
          playSfx('combo', { enabled: get().profileSettings.soundEffects, combo: 4 });
          set({ streak, xpSpent });
          if (!get().isGuest && get().authUser) {
            void get().refreshLeaderboard();
          }
          get().showToast(`Streak restore bought (-${STREAK_RESTORE_COST_XP} XP).`);
        } catch (err) {
          get().showToast(err instanceof Error ? err.message : 'Could not buy streak restore.');
        }
      },

      claimDailyQuest: (questId) => {
        const current = get();
        const today = localDayString();
        const normalized = ensureDailyActivity(current.dailyActivity, today);
        const { next, rewardXp } = claimDailyQuestRule(normalized, questId);
        if (rewardXp <= 0) return;

        const prevXp = calculateTotalXp(
          current.completions,
          LESSON_XP_BY_KEY,
          current.labBonusXp,
          current.xpSpent,
        );
        const nextBonus = current.labBonusXp + rewardXp;
        const nextXp = calculateTotalXp(
          current.completions,
          LESSON_XP_BY_KEY,
          nextBonus,
          current.xpSpent,
        );
        const nextStreak = recordActivity(current.streak, today);
        const streakChanged = nextStreak !== current.streak;
        const levelUp = maybeLevelUp(prevXp, nextXp, current.profileSettings.soundEffects);
        if (!levelUp) {
          playSfx('combo', { enabled: current.profileSettings.soundEffects, combo: 4 });
        }

        set({
          dailyActivity: next,
          labBonusXp: nextBonus,
          streak: nextStreak,
          ...(levelUp ? { levelUpEvent: levelUp } : {}),
        });
        if (streakChanged) {
          void persistOrQueue(
            get,
            set,
            { type: 'save-streak', payload: nextStreak },
            () => services.progress.saveStreak(nextStreak),
          );
        }
        void persistOrQueue(
          get,
          set,
          { type: 'save-lab-bonus-xp', payload: nextBonus },
          () => services.progress.saveLabBonusXp(nextBonus),
        );

        if (!current.isGuest && current.authUser) {
          void syncCurrentUserLeaderboard(get)
            .then(() => get().refreshLeaderboard())
            .catch(() => undefined);
        }
        get().showToast(`+${rewardXp} XP claimed!`);
      },

      rerollDailyQuests: () => {
        const current = get();
        const today = localDayString();
        const normalized = ensureDailyActivity(current.dailyActivity, today);
        const { next, rerolledCount } = rerollDailyQuestsRule(normalized);
        if (rerolledCount === 0) {
          get().showToast(
            normalized.rerollsUsed >= DAILY_QUEST_MAX_REROLLS
              ? 'No rerolls left today.'
              : 'All quests are already complete!',
          );
          return;
        }
        playSfx('combo', { enabled: current.profileSettings.soundEffects, combo: 1 });
        set({ dailyActivity: next });
        get().showToast('Swapped in fresh daily quests!');
      },

      setAuthUser: (user) => {
        const prevId = get().authUser?.id ?? null;
        const nextId = user?.id ?? null;
        if (prevId !== nextId) {
          set({
            authUser: user,
            isGuest: false,
            pendingSyncCount: 0,
            isSyncing: false,
            completions: [],
            completedSections: {},
            streak: createInitialStreak(),
            labBonusXp: 0,
            xpSpent: 0,
            dailyActivity: createDailyActivity(localDayString()),
            leaderboard: [],
            classrooms: [],
            selectedClassroomId: null,
            arenaStats: createInitialArenaStats(),
            activeDuel: null,
            openClassroomDuels: [],
            opponentProgress: null,
            lastMistake: null,
            profileLoaded: false,
            levelUpEvent: null,
            profileSettings: {
              ...createInitialProfileSettings(),
              displayName: user?.displayName || '',
              email: user?.email || '',
            },
          });
          return;
        }
        set({ authUser: user, isGuest: false });
        if (user) {
          set((state) => ({
            profileSettings: {
              ...state.profileSettings,
              displayName: user.displayName || state.profileSettings.displayName,
              email: user.email || state.profileSettings.email,
            },
          }));
        }
      },

      loginAsGuest: () => {
        const guestUser: AuthUser = {
          id: 'local-guest',
          email: 'guest@streakbyte.local',
          displayName: 'Guest Learner',
        };
        set({
          authUser: guestUser,
          isGuest: true,
          profileLoaded: true,
          view: 'dashboard',
          profileSettings: {
            ...get().profileSettings,
            displayName: 'Guest Learner',
            email: 'guest@streakbyte.local',
            selectedTracks: ['hw', 'net'],
            onboardingCompleted: true,
          },
        });
        get().showToast('Welcome, Guest! (Dev Mode)');
        get().navigate('dashboard');
      },

      logout: async () => {
        if (get().isOnline && !get().isGuest && get().authUser) {
          await get().flushSyncQueue().catch(() => undefined);
        }
        try {
          await services.auth.signOut();
        } catch {
          // Ignore
        }
        services.progress.clearLocalCache();
        set({
          authUser: null,
          isGuest: false,
          pendingSyncCount: 0,
          isSyncing: false,
          view: 'login',
          completions: [],
          completedSections: {},
          streak: createInitialStreak(),
          labBonusXp: 0,
          xpSpent: 0,
          dailyActivity: createDailyActivity(localDayString()),
          leaderboard: [],
          classrooms: [],
          selectedClassroomId: null,
          arenaTab: 'duel',
          arenaStats: createInitialArenaStats(),
          activeDuel: null,
          openClassroomDuels: [],
          opponentProgress: null,
          lastMistake: null,
          profileLoaded: false,
          levelUpEvent: null,
          profileSettings: createInitialProfileSettings(),
        });
        get().showToast('Logged out.');
        get().navigate('login');
      },

      loadAuthUser: async () => {
        try {
          const user = await services.auth.currentUser();
          if (user) {
            get().setAuthUser(user);
            return user;
          }
        } catch {
          // ignore
        }
        return null;
      },

      loadUserData: async () => {
        const currentAuth = get().authUser;
        const isGuest = get().isGuest;
        try {
          const [
            savedCompletions,
            savedSections,
            savedStreak,
            savedBonusXp,
            savedXpSpent,
            savedArenaStats,
            remoteSettings,
            myClassrooms,
          ] = await Promise.all([
            services.progress.loadLessonCompletions(),
            services.progress.loadCompletedSections(),
            services.progress.loadStreak(),
            services.progress.loadLabBonusXp(),
            services.progress.loadXpSpent(),
            currentAuth && !isGuest
              ? services.progress.loadArenaStats()
              : Promise.resolve(createInitialArenaStats()),
            currentAuth && !isGuest ? services.progress.loadSettings() : Promise.resolve(null),
            currentAuth && !isGuest ? services.progress.loadMyClassrooms() : Promise.resolve([]),
          ]);

          if (currentAuth && !isGuest && get().authUser?.id !== currentAuth.id) {
            return;
          }

          set((state) => {
            if (!currentAuth || isGuest) {
              const mergedCompletions = savedCompletions.reduce(
                (all, c) => recordCompletion(all, c),
                state.completions,
              );
              const mergedSections = mergeCompletedSections(state.completedSections, savedSections);
              return {
                completions: mergedCompletions,
                completedSections: mergedSections,
                streak: savedStreak,
                labBonusXp: savedBonusXp,
                xpSpent: savedXpSpent,
                arenaStats: createInitialArenaStats(),
                classrooms: [],
                selectedClassroomId: null,
                profileLoaded: true,
              };
            }

            const selectedTracks = remoteSettings
              ? sanitizeTracks(remoteSettings.selectedTracks)
              : state.profileSettings.selectedTracks;
            const nextSettings: ProfileSettings = remoteSettings
              ? {
                ...state.profileSettings,
                ...remoteSettings,
                selectedTracks,
                displayName: remoteSettings.displayName || currentAuth.displayName || 'Learner',
                email: remoteSettings.email || currentAuth.email || '',
              }
              : {
                ...state.profileSettings,
                displayName: currentAuth.displayName || state.profileSettings.displayName,
                email: currentAuth.email || state.profileSettings.email,
                selectedTracks: ['hw', 'net'],
                onboardingCompleted: false,
              };

            return {
              completions: savedCompletions,
              completedSections: savedSections,
              streak: savedStreak,
              labBonusXp: savedBonusXp,
              xpSpent: savedXpSpent,
              arenaStats: savedArenaStats,
              classrooms: myClassrooms,
              selectedClassroomId: myClassrooms.some((c) => c.id === state.selectedClassroomId)
                ? state.selectedClassroomId
                : null,
              profileSettings: nextSettings,
              track: selectedTracks.includes(state.track) ? state.track : selectedTracks[0],
              profileLoaded: true,
            };
          });

          await get().refreshPendingSyncCount();
          if (currentAuth && !isGuest && get().isOnline) {
            await get().flushSyncQueue();
          }

          if (currentAuth && !isGuest && get().profileSettings.onboardingCompleted) {
            await syncCurrentUserLeaderboard(get);
          }
          if (currentAuth && !isGuest) {
            await get().refreshLeaderboard();
          }
        } catch {
          set({ profileLoaded: true });
        }
      },

      refreshLeaderboard: async () => {
        if (get().isGuest || !get().authUser) return;
        try {
          const rows = await services.progress.loadLeaderboard(
            get().leaderboardPeriod,
            get().selectedClassroomId,
          );
          set({ leaderboard: rows });
        } catch {
          // Offline / unavailable: keep current leaderboard state
        }
      },

      selectClassroom: (classroomId) => {
        set({ selectedClassroomId: classroomId });
        void get().refreshLeaderboard();
      },

      createClassroom: async (name) => {
        try {
          const room = await services.progress.createClassroom(name);
          set((state) => ({
            classrooms: [...state.classrooms, room],
            selectedClassroomId: room.id,
          }));
          await get().refreshLeaderboard();
          void get().refreshClassroomDuels();
          get().showToast(`Classroom created (${room.joinCode}).`);
          return { ok: true };
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Could not create classroom.';
          get().showToast(msg);
          return { ok: false, error: msg };
        }
      },

      joinClassroom: async (code) => {
        try {
          const room = await services.progress.joinClassroom(code);
          set((state) => {
            const exists = state.classrooms.some((c) => c.id === room.id);
            return {
              classrooms: exists
                ? state.classrooms.map((c) => (c.id === room.id ? room : c))
                : [...state.classrooms, room],
              selectedClassroomId: room.id,
            };
          });
          await get().refreshLeaderboard();
          void get().refreshClassroomDuels();
          get().showToast(`Joined ${room.name}!`);
          return { ok: true };
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Could not join classroom.';
          get().showToast(msg);
          return { ok: false, error: msg };
        }
      },

      leaveClassroom: async (classroomId) => {
        try {
          await services.progress.leaveClassroom(classroomId);
          set((state) => ({
            classrooms: state.classrooms.filter((c) => c.id !== classroomId),
            selectedClassroomId:
              state.selectedClassroomId === classroomId ? null : state.selectedClassroomId,
          }));
          await get().refreshLeaderboard();
          get().showToast('Left classroom.');
        } catch (err) {
          get().showToast(err instanceof Error ? err.message : 'Could not leave classroom.');
        }
      },

      setArenaTab: (arenaTab) => {
        if (isLockedInActiveDuel(get()) && arenaTab !== 'duel') {
          get().showToast(ACTIVE_DUEL_LOCK_MSG);
          return;
        }
        set({ arenaTab });
      },

      setOpponentProgress: (opponentProgress) => set({ opponentProgress }),

      setActiveDuel: (room) => {
        if (room?.status === 'cancelled') {
          set({ activeDuel: null, opponentProgress: null });
          get().showToast('Duel room was closed.');
          return;
        }
        const prev = get().activeDuel;
        set((state) => ({
          activeDuel: room,
          ...(room?.status === 'active' ? { chat: { ...state.chat, open: false } } : {}),
        }));
        if (room && room.status === 'finished' && (!prev || prev.status !== 'finished')) {
          const authId = get().authUser?.id || 'local-guest';
          if (room.winnerId) {
            playSfx(room.winnerId === authId ? 'levelUp' : 'error', {
              enabled: get().profileSettings.soundEffects,
            });
          }
          if (room.id === LOCAL_TEST_DUEL_ID) {
            const today = localDayString();
            const prevDaily = ensureDailyActivity(get().dailyActivity, today);
            set({
              dailyActivity: {
                ...prevDaily,
                botDuelsFinished: prevDaily.botDuelsFinished + 1,
              },
            });
          } else {
            const playerScore = room.hostId === authId ? room.hostScore : room.guestScore;
            if (playerScore !== null || room.winnerId === authId) {
              const today = localDayString();
              const prevDaily = ensureDailyActivity(get().dailyActivity, today);
              const prevStreak = get().streak;
              const nextStreak = recordActivity(prevStreak, today);
              set({
                dailyActivity: {
                  ...prevDaily,
                  arenaDuelsFinished: prevDaily.arenaDuelsFinished + 1,
                  arenaDuelsWon: prevDaily.arenaDuelsWon + (room.winnerId === authId ? 1 : 0),
                },
                streak: nextStreak,
              });
              if (nextStreak !== prevStreak) {
                void persistOrQueue(
                  get,
                  set,
                  { type: 'save-streak', payload: nextStreak },
                  () => services.progress.saveStreak(nextStreak),
                );
              }
            }
            void get().loadUserData();
          }
        }
      },

      startBotTestDuel: (track) => {
        const current = get();
        const hostId = current.authUser?.id || 'local-guest';
        const hostName =
          current.profileSettings.displayName || current.authUser?.displayName || 'Learner';
        const questionIds = generateArenaDuelTokens(
          track,
          ARENA_SCENARIOS,
          DUEL_QUESTION_COUNT,
          Math.random,
          ALL_QUIZ_IDS,
        );
        set((state) => ({
          opponentProgress: null,
          chat: { ...state.chat, open: false },
          activeDuel: {
            id: LOCAL_TEST_DUEL_ID,
            code: 'TEST1V',
            classroomId: null,
            track,
            wagerXp: 0,
            wagerMode: 'xp',
            status: 'active',
            questionIds,
            hostId,
            hostName,
            hostReady: true,
            hostScore: null,
            hostTimeMs: null,
            hostAnswers: [],
            guestId: 'byte-bot',
            guestName: 'BYTE Bot (Test)',
            guestReady: true,
            guestScore: null,
            guestTimeMs: null,
            guestAnswers: [],
            startedAt: new Date(Date.now() + 2000).toISOString(),
            winnerId: null,
            settled: true,
            bountyXp: 0,
            fullByteBonusXp: 0,
            shieldAwarded: false,
            shieldConsumed: false,
          },
        }));
      },

      refreshClassroomDuels: async (opts) => {
        if (get().isGuest || !get().authUser) {
          set({ openClassroomDuels: [] });
          return;
        }
        try {
          if (opts?.syncClassrooms) {
            const myClassrooms = await services.progress.loadMyClassrooms();
            set((state) => ({
              classrooms: myClassrooms,
              selectedClassroomId: myClassrooms.some((c) => c.id === state.selectedClassroomId)
                ? state.selectedClassroomId
                : (myClassrooms[0]?.id ?? null),
            }));
          }

          const ids = get().classrooms.map((c) => c.id);
          if (ids.length === 0) {
            set({ openClassroomDuels: [] });
            if (opts?.notify) {
              get().showToast('Join or create a classroom in Leaderboard first.');
            }
            return;
          }

          const list = await services.duel.listOpenClassroomDuels(ids);
          set({ openClassroomDuels: list });
          if (opts?.notify) {
            get().showToast(
              list.length === 0
                ? 'No open classroom challenges right now.'
                : `Found ${list.length} open classroom ${list.length === 1 ? 'challenge' : 'challenges'}.`,
            );
          }
        } catch (err) {
          if (opts?.notify) {
            get().showToast(
              err instanceof Error ? err.message : 'Could not refresh classroom challenges.',
            );
          }
        }
      },

      createDuelRoom: async ({ track, wagerXp, wagerMode = 'xp', classroomId }) => {
        try {
          if ((wagerXp > 0 || wagerMode === 'streak') && !get().isGuest && get().authUser) {
            await services.progress.saveStreak(get().streak).catch(() => undefined);
            await syncCurrentUserLeaderboard(get);
          }
          const questionIds = generateArenaDuelTokens(
            track,
            ARENA_SCENARIOS,
            DUEL_QUESTION_COUNT,
            Math.random,
            ALL_QUIZ_IDS,
          );
          const room = await services.duel.createDuel({
            track,
            wagerXp: wagerMode === 'streak' ? 0 : wagerXp,
            wagerMode,
            questionIds,
            classroomId,
          });
          set({ activeDuel: room, opponentProgress: null });
          get().showToast(`Duel room ${room.code} ready!`);
          return true;
        } catch (err) {
          get().showToast(err instanceof Error ? err.message : 'Could not create duel room.');
          return false;
        }
      },

      joinDuelRoom: async (code) => {
        try {
          if (!get().isGuest && get().authUser) {
            await syncCurrentUserLeaderboard(get);
          }
          const room = await services.duel.joinDuel(code);
          set({ activeDuel: room, opponentProgress: null });
          get().showToast(`Joined duel ${room.code}!`);
          return true;
        } catch (err) {
          get().showToast(err instanceof Error ? err.message : 'Could not join duel.');
          return false;
        }
      },

      setDuelReady: async (ready) => {
        const active = get().activeDuel;
        if (!active) return;
        try {
          const updated = await services.duel.setReady(active.id, ready);
          get().setActiveDuel(updated);
        } catch (err) {
          get().showToast(err instanceof Error ? err.message : 'Could not update ready state.');
        }
      },

      submitDuelResult: async (score, timeMs, answers = []) => {
        const active = get().activeDuel;
        if (!active) return false;
        if (active.id === LOCAL_TEST_DUEL_ID) {
          const opp = get().opponentProgress;
          const duelQuestions = active.questionIds
            .map((id) => resolveArenaQuestion(id, ARENA_SCENARIO_BY_ID, getQuizQuestionById))
            .filter((item): item is NonNullable<typeof item> => Boolean(item));
          const hostAnswers = sanitizeDuelAnswers(answers, duelQuestions.length);
          const botAnswers = buildBotDuelAnswers(duelQuestions, opp?.choices);
          const botScore =
            duelQuestions.length > 0
              ? duelQuestions.reduce((acc, q, idx) => acc + (botAnswers[idx] === q.correctIndex ? 1 : 0), 0)
              : opp && opp.finished
                ? opp.score
                : Math.min(active.questionIds.length, Math.max(4, active.questionIds.length - 2));
          const botTimeMs = Math.max(8000, Math.round(timeMs * 1.15));
          const winnerId = determineDuelWinner(
            { id: active.hostId, score, timeMs },
            { id: active.guestId || 'byte-bot', score: botScore, timeMs: botTimeMs },
          );
          get().setActiveDuel({
            ...active,
            status: 'finished',
            hostScore: score,
            hostTimeMs: timeMs,
            hostAnswers,
            guestScore: botScore,
            guestTimeMs: botTimeMs,
            guestAnswers: botAnswers,
            winnerId,
          });
          return true;
        }
        try {
          const updated = await services.duel.submitResult(active.id, score, timeMs, answers);
          get().setActiveDuel(updated);
          return true;
        } catch (err) {
          get().showToast(err instanceof Error ? err.message : 'Could not submit duel score.');
          return false;
        }
      },

      cancelOrForfeitDuel: async () => {
        const active = get().activeDuel;
        if (!active) return;
        if (active.id === LOCAL_TEST_DUEL_ID) {
          set({ activeDuel: null, opponentProgress: null });
          get().showToast('Exited test duel.');
          return;
        }
        try {
          const updated = await services.duel.cancelOrForfeitDuel(active.id);
          if (active.status === 'waiting') {
            set({ activeDuel: null, opponentProgress: null });
            get().showToast('Left duel room.');
          } else {
            get().setActiveDuel(updated);
          }
        } catch (err) {
          get().showToast(err instanceof Error ? err.message : 'Could not leave duel.');
        }
      },

      completeOnboarding: async (tracks) => {
        const selectedTracks = sanitizeTracks(tracks);
        const currentAuth = get().authUser;
        const nextSettings: ProfileSettings = {
          ...get().profileSettings,
          displayName: get().profileSettings.displayName || currentAuth?.displayName || 'Learner',
          email: get().profileSettings.email || currentAuth?.email || '',
          selectedTracks,
          onboardingCompleted: true,
        };
        set({
          profileSettings: nextSettings,
          track: selectedTracks[0],
          profileLoaded: true,
        });
        await Promise.all([
          persistOrQueue(
            get,
            set,
            { type: 'save-settings', payload: nextSettings },
            () => services.progress.saveSettings(nextSettings),
          ),
          persistOrQueue(
            get,
            set,
            { type: 'save-streak', payload: get().streak },
            () => services.progress.saveStreak(get().streak),
          ),
          syncCurrentUserLeaderboard(get).catch(() => undefined),
        ]);
        await get().refreshLeaderboard();
        get().navigate('dashboard');
      },

      setSelectedTracks: (tracks) => {
        const selectedTracks = sanitizeTracks(tracks);
        set((state) => ({
          profileSettings: { ...state.profileSettings, selectedTracks },
          track: selectedTracks.includes(state.track) ? state.track : selectedTracks[0],
        }));
        const updated = get().profileSettings;
        void persistOrQueue(
          get,
          set,
          { type: 'save-settings', payload: updated },
          () => services.progress.saveSettings(updated),
        );
      },

      saveProfileSettings: async () => {
        const settings = get().profileSettings;
        const currentAuth = get().authUser;
        await persistOrQueue(
          get,
          set,
          { type: 'save-settings', payload: settings },
          () => services.progress.saveSettings(settings),
        );
        if (!get().isGuest && currentAuth) {
          await syncCurrentUserLeaderboard(get).catch(() => undefined);
          await get().refreshLeaderboard();
        }
        get().showToast('Changes saved');
      },

      syncFromHash: (hash) => {
        const parsed = parseHash(hash);

        if (isLockedInActiveDuel(get()) && parsed.view !== 'arena') {
          if (typeof window !== 'undefined' && window.location.hash !== '#arena') {
            window.location.hash = '#arena';
          }
          set({ view: 'arena', arenaTab: 'duel' });
          get().showToast(ACTIVE_DUEL_LOCK_MSG);
          return;
        }

        if (parsed.view === 'learn') {
          const key = parsed.learn ?? '';
          if (!LESSON_CONTENT[key]) {
            get().navigate('curriculum');
            return;
          }
          if (isLessonKeyLocked(key, get().completions)) {
            get().showToast('Finish the earlier lessons to unlock this one.');
            get().navigate('curriculum');
            return;
          }
          // Safe to run twice for one navigation: it only sets state.
          set({ view: 'learn', learnKey: key });
          return;
        }

        if (parsed.view === 'quiz') {
          const key = parsed.quiz ?? '';
          const bank = QUIZ_BANK[key];
          if (!bank) {
            get().navigate('curriculum');
            return;
          }
          if (isLessonKeyLocked(key, get().completions)) {
            get().showToast('Finish the earlier lessons to unlock this one.');
            get().navigate('curriculum');
            return;
          }
          // Opening a quiz draws a new set. Hash sync can fire twice for one navigation,
          // so never restart the quiz that is already on screen.
          if (get().view !== 'quiz' || get().quiz?.lessonKey !== key) {
            set((state) => ({
              view: 'quiz',
              quiz: startQuiz(key, bank),
              chat: { ...state.chat, open: false },
            }));
          } else {
            set((state) => ({
              view: 'quiz',
              chat: { ...state.chat, open: false },
            }));
          }
          return;
        }

        set((state) => ({
          view: parsed.view,
          activeLab: parsed.lab ?? state.activeLab,
          labTimedOut: parsed.view === 'lesson' ? state.labTimedOut : false,
          ...(parsed.view === 'lesson' ? { chat: { ...state.chat, open: false } } : {}),
          arenaTab:
            parsed.view === 'practice'
              ? 'practice'
              : parsed.view === 'arena'
                ? 'duel'
                : state.arenaTab,
        }));
      },

      navigate: (route) => {
        const normalized = route.startsWith('#') ? route : `#${route}`;
        const parsed = parseHash(normalized);
        if (isLockedInActiveDuel(get()) && parsed.view !== 'arena') {
          get().showToast(ACTIVE_DUEL_LOCK_MSG);
          return;
        }
        if (typeof window !== 'undefined') {
          if (window.location.hash !== normalized) {
            window.location.hash = normalized;
          }
        }
        get().syncFromHash(normalized);
      },

      setTheme: (theme) => set({ theme }),

      toggleTheme: () =>
        set((state) => ({ theme: state.theme === 'light' ? 'dark' : 'light' })),

      showToast: (message) =>
        set((state) => ({ toastMessage: message, toastTick: state.toastTick + 1 })),

      clearToast: () => set({ toastMessage: null }),

      setTrack: (track) => set({ track }),
      setSearchQuery: (searchQuery) => set({ searchQuery }),
      setPracticeFilter: (practiceFilter) => set({ practiceFilter }),
      setAchievementFilter: (achievementFilter) => set({ achievementFilter }),
      setLeaderboardPeriod: (leaderboardPeriod) => {
        set({ leaderboardPeriod });
        void get().refreshLeaderboard();
      },

      openSetup: (target, title) => {
        const isNet = target === 'network';
        set((state) => ({
          setupModal: {
            ...state.setupModal,
            open: true,
            target: isNet ? 'network' : 'pc',
            title: title || (isNet ? 'Final Lesson: Build a Network' : 'Final Lesson: Build a PC'),
          },
        }));
      },

      closeSetup: () =>
        set((state) => ({
          setupModal: { ...state.setupModal, open: false },
        })),

      setSetupMode: (mode) =>
        set((state) => ({
          setupModal: { ...state.setupModal, mode },
        })),

      setSetupLength: (length) =>
        set((state) => ({
          setupModal: { ...state.setupModal, length },
        })),

      startSessionFromModal: () => {
        const { target, mode, length } = get().setupModal;
        const durationSec = (length === '10' ? 10 : 5) * 60;
        set((state) =>
          target === 'network'
            ? {
                net: createInitialNetState(),
                labSessionMode: mode,
                lessonSeconds: mode === 'timed' ? durationSec : 0,
                labTimedOut: false,
                chat: { ...state.chat, open: false },
              }
            : {
                pc: createInitialPcState(),
                labSessionMode: mode,
                lessonSeconds: mode === 'timed' ? durationSec : 0,
                labTimedOut: false,
                chat: { ...state.chat, open: false },
              },
        );
        get().closeSetup();
        get().navigate(`lesson/${target}`);
      },

      retryTimedLab: () => {
        const current = get();
        const durationSec = (current.setupModal.length === '10' ? 10 : 5) * 60;
        set(
          current.activeLab === 'net'
            ? {
                net: createInitialNetState(),
                labTimedOut: false,
                lessonSeconds: current.labSessionMode === 'timed' ? durationSec : 0,
              }
            : {
                pc: createInitialPcState(),
                labTimedOut: false,
                lessonSeconds: current.labSessionMode === 'timed' ? durationSec : 0,
              },
        );
      },

      tickLessonTimer: () => {
        const current = get();
        if (current.labTimedOut) return;
        if (current.labSessionMode === 'timed') {
          if (current.lessonSeconds <= 1) {
            set({ lessonSeconds: 0, labTimedOut: true });
            playSfx('error', { enabled: current.profileSettings.soundEffects });
            return;
          }
          set({ lessonSeconds: current.lessonSeconds - 1 });
          return;
        }
        set({ lessonSeconds: current.lessonSeconds + 1 });
      },

      selectPcPart: (part) => set((state) => ({ pc: selectPart(state.pc, part) })),

      placePcPart: (slotId, draggedPart) => {
        if (get().labTimedOut) return false;
        const { state, placed } = placePart(get().pc, slotId, draggedPart, undefined, {
          hideHints: get().labSessionMode === 'timed',
        });
        set({
          pc: state,
          lastMistake: placed ? null : buildLabMistake('pc', state.message),
        });
        playSfx(placed ? 'snap' : 'error', { enabled: get().profileSettings.soundEffects });
        return placed;
      },

      toggleCpuLever: () => {
        if (get().labTimedOut) return false;
        const { state, placed } = toggleCpuLever(get().pc);
        set({
          pc: state,
          lastMistake: placed ? null : buildLabMistake('pc', state.message),
        });
        playSfx(placed ? 'snap' : 'error', { enabled: get().profileSettings.soundEffects });
        return placed;
      },

      rotateCpu: () => {
        const current = get();
        if (current.labTimedOut) return;
        const prevRot = current.pc.cpuRotation;
        const nextPc = rotateCpuPart(current.pc);
        if (nextPc.cpuRotation === prevRot) return;
        set({ pc: nextPc });
        playSfx('snap', { enabled: current.profileSettings.soundEffects });
      },

      applyThermalPaste: (durationMs) => {
        if (get().labTimedOut) return false;
        const { state, placed } = applyThermalPaste(get().pc, durationMs);
        set({
          pc: state,
          lastMistake: placed ? null : buildLabMistake('pc', state.message),
        });
        playSfx(placed ? 'snap' : 'error', { enabled: get().profileSettings.soundEffects });
        return placed;
      },

      wipeThermalPaste: () => {
        if (get().labTimedOut) return false;
        const { state, placed } = wipeThermalPaste(get().pc);
        set({
          pc: state,
          lastMistake: placed ? null : buildLabMistake('pc', state.message),
        });
        playSfx(placed ? 'snap' : 'error', { enabled: get().profileSettings.soundEffects });
        return placed;
      },

      toggleRamClips: (slotId) => {
        if (get().labTimedOut) return false;
        const { state, placed } = toggleRamClips(get().pc, slotId);
        set({
          pc: state,
          lastMistake: placed ? null : buildLabMistake('pc', state.message),
        });
        playSfx(placed ? 'snap' : 'error', { enabled: get().profileSettings.soundEffects });
        return placed;
      },

      seatRamStick: (slotId) => {
        if (get().labTimedOut) return false;
        const { state, placed } = seatRamStick(get().pc, slotId);
        set({
          pc: state,
          lastMistake: placed ? null : buildLabMistake('pc', state.message),
        });
        playSfx(placed ? 'snap' : 'error', { enabled: get().profileSettings.soundEffects });
        return placed;
      },

      removeRamStick: (slotId) => {
        if (get().labTimedOut) return false;
        const { state, placed } = removeRamStick(get().pc, slotId);
        set({
          pc: state,
          lastMistake: placed ? null : buildLabMistake('pc', state.message),
        });
        playSfx(placed ? 'snap' : 'error', { enabled: get().profileSettings.soundEffects });
        return placed;
      },

      removeM2Screw: () => {
        if (get().labTimedOut) return false;
        const { state, placed } = removeM2Screw(get().pc);
        set({
          pc: state,
          lastMistake: placed ? null : buildLabMistake('pc', state.message),
        });
        playSfx(placed ? 'snap' : 'error', { enabled: get().profileSettings.soundEffects });
        return placed;
      },

      pressM2Flat: () => {
        if (get().labTimedOut) return false;
        const { state, placed } = pressM2Flat(get().pc);
        set({
          pc: state,
          lastMistake: placed ? null : buildLabMistake('pc', state.message),
        });
        playSfx(placed ? 'snap' : 'error', { enabled: get().profileSettings.soundEffects });
        return placed;
      },

      placeM2Screw: () => {
        if (get().labTimedOut) return false;
        const { state, placed } = placeM2Screw(get().pc);
        set({
          pc: state,
          lastMistake: placed ? null : buildLabMistake('pc', state.message),
        });
        playSfx(placed ? 'snap' : 'error', { enabled: get().profileSettings.soundEffects });
        return placed;
      },

      fastenM2Screw: () => {
        if (get().labTimedOut) return false;
        const { state, placed } = fastenM2Screw(get().pc);
        set({
          pc: state,
          lastMistake: placed ? null : buildLabMistake('pc', state.message),
        });
        playSfx(placed ? 'snap' : 'error', { enabled: get().profileSettings.soundEffects });
        return placed;
      },

      toggleGpuLatch: () => {
        if (get().labTimedOut) return false;
        const { state, placed } = toggleGpuLatch(get().pc);
        set({
          pc: state,
          lastMistake: placed ? null : buildLabMistake('pc', state.message),
        });
        playSfx(placed ? 'snap' : 'error', { enabled: get().profileSettings.soundEffects });
        return placed;
      },

      seatGpuCard: () => {
        if (get().labTimedOut) return false;
        const { state, placed } = seatGpuCard(get().pc);
        set({
          pc: state,
          lastMistake: placed ? null : buildLabMistake('pc', state.message),
        });
        playSfx(placed ? 'snap' : 'error', { enabled: get().profileSettings.soundEffects });
        return placed;
      },

      setPcBuildMode: (mode) => {
        if (get().labTimedOut) return false;
        const { state, placed } = setBuildMode(get().pc, mode);
        set({ pc: state });
        playSfx(placed ? 'snap' : 'error', { enabled: get().profileSettings.soundEffects });
        return placed;
      },

      enterPcCaseStage: () => {
        if (get().labTimedOut) return false;
        const { state, placed } = enterCaseStage(get().pc);
        set({
          pc: state,
          lastMistake: placed ? null : buildLabMistake('pc', state.message),
        });
        playSfx(placed ? 'snap' : 'error', { enabled: get().profileSettings.soundEffects });
        return placed;
      },

      returnToPcBoardStage: () => {
        if (get().labTimedOut) return false;
        const { state, placed } = returnToBoardStage(get().pc);
        set({
          pc: state,
          lastMistake: placed ? null : buildLabMistake('pc', state.message),
        });
        playSfx(placed ? 'snap' : 'error', { enabled: get().profileSettings.soundEffects });
        return placed;
      },

      swapPcCooler: () => {
        if (get().labTimedOut) return false;
        const { state, placed } = swapCooler(get().pc);
        set({
          pc: state,
          lastMistake: placed ? null : buildLabMistake('pc', state.message),
        });
        playSfx(placed ? 'snap' : 'error', { enabled: get().profileSettings.soundEffects });
        return placed;
      },

      swapPcGpu: () => {
        if (get().labTimedOut) return false;
        const { state, placed } = swapGpu(get().pc);
        set({
          pc: state,
          lastMistake: placed ? null : buildLabMistake('pc', state.message),
        });
        playSfx(placed ? 'snap' : 'error', { enabled: get().profileSettings.soundEffects });
        return placed;
      },

      placePcCasePart: (slotId, draggedPart) => {
        if (get().labTimedOut) return false;
        const { state, placed } = placeCasePartRule(
          get().pc,
          slotId,
          draggedPart,
          undefined,
          undefined,
          { hideHints: get().labSessionMode === 'timed' },
        );
        set({
          pc: state,
          lastMistake: placed ? null : buildLabMistake('pc', state.message),
        });
        playSfx(placed ? 'snap' : 'error', { enabled: get().profileSettings.soundEffects });
        return placed;
      },

      selectPcCase: (caseId) => {
        if (get().labTimedOut) return false;
        const { state, placed } = selectCaseRule(get().pc, caseId);
        set({
          pc: state,
          lastMistake: placed ? null : buildLabMistake('pc', state.message),
        });
        playSfx(placed ? 'snap' : 'error', { enabled: get().profileSettings.soundEffects });
        return placed;
      },

      installCaseIoShield: () => {
        if (get().labTimedOut) return false;
        const { state, placed } = installIoShieldRule(get().pc);
        set({
          pc: state,
          lastMistake: placed ? null : buildLabMistake('pc', state.message),
        });
        playSfx(placed ? 'snap' : 'error', { enabled: get().profileSettings.soundEffects });
        return placed;
      },

      lowerBoardIntoCase: () => {
        if (get().labTimedOut) return false;
        const { state, placed } = lowerBoardRule(get().pc);
        set({
          pc: state,
          lastMistake: placed ? null : buildLabMistake('pc', state.message),
        });
        playSfx(placed ? 'snap' : 'error', { enabled: get().profileSettings.soundEffects });
        return placed;
      },

      placeBoardScrew: (screwId) => {
        if (get().labTimedOut) return false;
        const { state, placed } = placeBoardScrewRule(get().pc, screwId);
        set({
          pc: state,
          lastMistake: placed ? null : buildLabMistake('pc', state.message),
        });
        playSfx(placed ? 'snap' : 'error', { enabled: get().profileSettings.soundEffects });
        return placed;
      },

      fastenBoardScrew: (screwId) => {
        if (get().labTimedOut) return false;
        const { state, placed } = fastenBoardScrewRule(get().pc, screwId);
        set({
          pc: state,
          lastMistake: placed ? null : buildLabMistake('pc', state.message),
        });
        playSfx(placed ? 'snap' : 'error', { enabled: get().profileSettings.soundEffects });
        return placed;
      },

      placeCasePsu: (psuId) => {
        if (get().labTimedOut) return false;
        const { state, placed } = placeCasePsuRule(get().pc, psuId);
        set({
          pc: state,
          lastMistake: placed ? null : buildLabMistake('pc', state.message),
        });
        playSfx(placed ? 'snap' : 'error', { enabled: get().profileSettings.soundEffects });
        return placed;
      },

      placePsuScrew: (screwId) => {
        if (get().labTimedOut) return false;
        const { state, placed } = placePsuScrewRule(get().pc, screwId);
        set({
          pc: state,
          lastMistake: placed ? null : buildLabMistake('pc', state.message),
        });
        playSfx(placed ? 'snap' : 'error', { enabled: get().profileSettings.soundEffects });
        return placed;
      },

      fastenPsuScrew: (screwId) => {
        if (get().labTimedOut) return false;
        const { state, placed } = fastenPsuScrewRule(get().pc, screwId);
        set({
          pc: state,
          lastMistake: placed ? null : buildLabMistake('pc', state.message),
        });
        playSfx(placed ? 'snap' : 'error', { enabled: get().profileSettings.soundEffects });
        return placed;
      },

      placeGpuBracketScrew: (screwId) => {
        if (get().labTimedOut) return false;
        const { state, placed } = placeGpuBracketScrewRule(get().pc, screwId);
        set({
          pc: state,
          lastMistake: placed ? null : buildLabMistake('pc', state.message),
        });
        playSfx(placed ? 'snap' : 'error', { enabled: get().profileSettings.soundEffects });
        return placed;
      },

      fastenGpuBracketScrew: (screwId) => {
        if (get().labTimedOut) return false;
        const { state, placed } = fastenGpuBracketScrewRule(get().pc, screwId);
        set({
          pc: state,
          lastMistake: placed ? null : buildLabMistake('pc', state.message),
        });
        playSfx(placed ? 'snap' : 'error', { enabled: get().profileSettings.soundEffects });
        return placed;
      },

      connectCablePsu: (cableId, portId) => {
        if (get().labTimedOut) return false;
        const { state, placed } = connectCablePsuRule(get().pc, cableId, portId);
        set({
          pc: state,
          lastMistake: placed ? null : buildLabMistake('pc', state.message),
        });
        playSfx(placed ? 'snap' : 'error', { enabled: get().profileSettings.soundEffects });
        return placed;
      },

      connectCableHeader: (cableId, headerId) => {
        if (get().labTimedOut) return false;
        const { state, placed } = connectCableHeaderRule(get().pc, cableId, headerId);
        set({
          pc: state,
          lastMistake: placed ? null : buildLabMistake('pc', state.message),
        });
        playSfx(placed ? 'snap' : 'error', { enabled: get().profileSettings.soundEffects });
        return placed;
      },

      unplugCable: (cableId) => {
        if (get().labTimedOut) return false;
        const { state, placed } = unplugCableRule(get().pc, cableId);
        set({ pc: state });
        playSfx(placed ? 'snap' : 'error', { enabled: get().profileSettings.soundEffects });
        return placed;
      },

      swapCasePsu: () => {
        if (get().labTimedOut) return false;
        const { state, placed } = swapCasePsuRule(get().pc);
        set({
          pc: state,
          lastMistake: placed ? null : buildLabMistake('pc', state.message),
        });
        playSfx(placed ? 'snap' : 'error', { enabled: get().profileSettings.soundEffects });
        return placed;
      },

      unmountBoardAfterFailedPost: () => {
        if (get().labTimedOut) return false;
        const { state, placed } = unmountBoardRule(get().pc);
        set({
          pc: state,
          lastMistake: placed ? null : buildLabMistake('pc', state.message),
        });
        playSfx(placed ? 'snap' : 'error', { enabled: get().profileSettings.soundEffects });
        return placed;
      },

      powerOnPc: () => {
        if (get().labTimedOut) return false;
        const { state, placed } = runPowerOnRule(get().pc);
        set({
          pc: state,
          lastMistake: placed ? null : buildLabMistake('pc', state.message),
        });
        playSfx(placed ? 'postBeep' : 'error', {
          enabled: get().profileSettings.soundEffects,
        });
        return placed;
      },

      applyBootFix: () => {
        if (get().labTimedOut) return false;
        const { state, placed } = applyBootFixRule(get().pc);
        set({ pc: state });
        playSfx(placed ? 'snap' : 'error', { enabled: get().profileSettings.soundEffects });
        return placed;
      },

      triggerPcHint: () => {
        const current = get();
        if (
          current.labTimedOut ||
          current.labSessionMode === 'timed' ||
          isPcHintUsedForCurrentStep(current.pc)
        ) {
          return;
        }
        if (isPcBuildComplete(current.pc)) {
          set({ pc: nextHint(current.pc) });
          return;
        }
        if (buyLabHint(current, get, set, hasNextPcHint(current.pc))) {
          set({ pc: nextHint(current.pc) });
        }
      },

      completePcBuild: () => {
        const current = get();
        if (current.labTimedOut) return;
        if (!isPcBuildComplete(current.pc)) {
          const installed = installedPcPartsCount(current.pc);
          const missing = missingPcParts(current.pc);
          const message = `Build incomplete (${installed}/${TOTAL_PC_STEPS} steps completed). Still missing: ${missing.join(', ')}.`;
          set({
            pc: { ...current.pc, bad: current.pc.bad + 1, message },
            lastMistake: buildLabMistake('pc', message),
          });
          playSfx('error', { enabled: current.profileSettings.soundEffects });
          get().showToast(`Complete all ${TOTAL_PC_STEPS} steps first (${installed}/${TOTAL_PC_PARTS}).`);
          return;
        }
        const today = localDayString();
        const name = learnerFirstName(current.profileSettings, current.authUser);
        const prevXp = calculateTotalXp(current.completions, LESSON_XP_BY_KEY, current.labBonusXp, current.xpSpent);
        const finalUnlocked = !isLessonKeyLocked('hw-6', current.completions);
        const finalCompletion: LessonCompletion | null = finalUnlocked
          ? { lessonKey: 'hw-6', correct: 4, total: 4, completedAt: new Date().toISOString() }
          : null;
        const nextCompletions = finalCompletion
          ? recordCompletion(current.completions, finalCompletion)
          : current.completions;
        const nextBonus = current.labBonusXp + 120;
        const nextXp = calculateTotalXp(nextCompletions, LESSON_XP_BY_KEY, nextBonus, current.xpSpent);
        const nextStreak = recordActivity(current.streak, today);
        const prevDaily = ensureDailyActivity(current.dailyActivity, today);
        const usedHints = (current.pc.unlockedHintSteps?.length ?? 0) > 0;
        const nextDaily = {
          ...prevDaily,
          labsCompleted: prevDaily.labsCompleted + 1,
          pcLabsCompleted: prevDaily.pcLabsCompleted + 1,
          labsWithoutHints: prevDaily.labsWithoutHints + (usedHints ? 0 : 1),
        };
        const levelUp = maybeLevelUp(prevXp, nextXp, current.profileSettings.soundEffects);
        if (!levelUp) {
          playSfx('postBeep', { enabled: current.profileSettings.soundEffects });
        }
        set({
          completion: summarizePcBuild(
            current.pc,
            name,
            resolveLabNextMission('hw', nextCompletions),
          ),
          completions: nextCompletions,
          labBonusXp: nextBonus,
          streak: nextStreak,
          dailyActivity: nextDaily,
          lastMistake: null,
          ...(levelUp ? { levelUpEvent: levelUp } : {}),
        });
        if (finalCompletion) {
          void persistOrQueue(
            get,
            set,
            { type: 'complete-lesson', payload: finalCompletion },
            () => services.progress.saveLessonCompletion(finalCompletion),
          );
        }
        void persistOrQueue(
          get,
          set,
          { type: 'save-lab-bonus-xp', payload: nextBonus },
          () => services.progress.saveLabBonusXp(nextBonus),
        );
        void persistOrQueue(
          get,
          set,
          { type: 'save-streak', payload: nextStreak },
          () => services.progress.saveStreak(nextStreak),
        );
        if (!get().isGuest && get().authUser) {
          void syncCurrentUserLeaderboard(get)
            .then(() => get().refreshLeaderboard())
            .catch(() => undefined);
        }
        get().navigate('complete');
      },

      selectNetworkDevice: (device) =>
        set((state) => ({ net: selectDevice(state.net, device) })),

      placeNetworkDevice: (spot, draggedDevice) => {
        if (get().labTimedOut) return false;
        const { state, placed } = placeDevice(get().net, spot, draggedDevice, {
          hideHints: get().labSessionMode === 'timed',
        });
        set({
          net: state,
          lastMistake: placed ? null : buildLabMistake('net', state.message),
        });
        playSfx(placed ? 'snap' : 'error', { enabled: get().profileSettings.soundEffects });
        return placed;
      },

      selectNetworkCable: (cable) =>
        set((state) => ({ net: selectCable(state.net, cable) })),

      wireNetworkLink: (linkId, draggedCable) => {
        if (get().labTimedOut) return false;
        const { state, wired } = wireLink(get().net, linkId, draggedCable, {
          hideHints: get().labSessionMode === 'timed',
        });
        set({
          net: state,
          lastMistake: wired ? null : buildLabMistake('net', state.message),
        });
        playSfx(wired ? 'snap' : 'error', { enabled: get().profileSettings.soundEffects });
        return wired;
      },

      openNetworkConfig: (device) => {
        if (device === 'router') {
          set((state) => ({
            net: {
              ...state.net,
              message:
                'Router gateway is pre-set to 192.168.1.1 (/24). Click Workstation PC or Laptop to configure its IPv4 address.',
            },
          }));
          return;
        }
        if (device === 'switch') {
          set((state) => ({
            net: {
              ...state.net,
              message:
                '8-Port L2 Switch forwards Ethernet frames between LAN ports automatically — no IP setup needed.',
            },
          }));
          return;
        }

        set((state) => ({
          net: {
            ...state.net,
            openDevice: device,
            errors: {},
          },
        }));
      },

      closeNetworkConfig: () =>
        set((state) => ({
          net: {
            ...state.net,
            openDevice: null,
            errors: {},
          },
        })),

      saveNetworkConfig: (config) => {
        if (get().labTimedOut) return false;
        const { state, saved } = saveDeviceConfig(get().net, config);
        const errText = Object.values(state.errors).filter(Boolean).join(' ') || state.message;
        set({
          net: state,
          lastMistake: saved ? null : buildLabMistake('net', errText),
        });
        playSfx(saved ? 'ping' : 'error', { enabled: get().profileSettings.soundEffects });
        return saved;
      },

      triggerNetworkHint: () => {
        const current = get();
        if (
          current.labTimedOut ||
          current.labSessionMode === 'timed' ||
          isNetworkHintUsedForCurrentStep(current.net)
        ) {
          return;
        }
        if (currentNetworkHintStep(current.net) === null) {
          set({ net: nextNetworkHint(current.net) });
          return;
        }
        if (buyLabHint(current, get, set, hasNextNetworkHint(current.net))) {
          set({ net: nextNetworkHint(current.net) });
        }
      },

      runNetworkPing: () => {
        if (get().labTimedOut) return false;
        const { state, passed } = runPingCheck(get().net);
        set({
          net: state,
          lastMistake: passed ? null : buildLabMistake('net', state.message),
        });
        playSfx(passed ? 'ping' : 'error', { enabled: get().profileSettings.soundEffects });
        if (!passed) {
          get().showToast('Finish placing, cabling, and configuring IPs before testing.');
        }
        return passed;
      },

      completeNetworkBuild: () => {
        const current = get();
        if (current.labTimedOut) return;
        if (!isNetworkBuildComplete(current.net)) {
          const missing = missingNetworkSteps(current.net);
          const message = `Connection test failed. Still needed: ${missing.join(', ')}.`;
          set({
            net: { ...current.net, bad: current.net.bad + 1, message },
            lastMistake: buildLabMistake('net', message),
          });
          playSfx('error', { enabled: current.profileSettings.soundEffects });
          get().showToast('Build and configure the full office LAN before finishing.');
          return;
        }
        const today = localDayString();
        const name = learnerFirstName(current.profileSettings, current.authUser);
        const prevXp = calculateTotalXp(current.completions, LESSON_XP_BY_KEY, current.labBonusXp, current.xpSpent);
        const finalUnlocked = !isLessonKeyLocked('net-5', current.completions);
        const finalCompletion: LessonCompletion | null = finalUnlocked
          ? { lessonKey: 'net-5', correct: 4, total: 4, completedAt: new Date().toISOString() }
          : null;
        const nextCompletions = finalCompletion
          ? recordCompletion(current.completions, finalCompletion)
          : current.completions;
        const nextBonus = current.labBonusXp + 150;
        const nextXp = calculateTotalXp(nextCompletions, LESSON_XP_BY_KEY, nextBonus, current.xpSpent);
        const nextStreak = recordActivity(current.streak, today);
        const prevDaily = ensureDailyActivity(current.dailyActivity, today);
        const usedHints = (current.net.unlockedHintSteps?.length ?? 0) > 0;
        const nextDaily = {
          ...prevDaily,
          labsCompleted: prevDaily.labsCompleted + 1,
          netLabsCompleted: prevDaily.netLabsCompleted + 1,
          labsWithoutHints: prevDaily.labsWithoutHints + (usedHints ? 0 : 1),
        };
        const levelUp = maybeLevelUp(prevXp, nextXp, current.profileSettings.soundEffects);
        if (!levelUp) {
          playSfx('ping', { enabled: current.profileSettings.soundEffects });
        }
        set({
          completion: summarizeNetworkBuild(
            current.net,
            name,
            resolveLabNextMission('net', nextCompletions),
          ),
          completions: nextCompletions,
          labBonusXp: nextBonus,
          streak: nextStreak,
          dailyActivity: nextDaily,
          lastMistake: null,
          ...(levelUp ? { levelUpEvent: levelUp } : {}),
        });
        if (finalCompletion) {
          void persistOrQueue(
            get,
            set,
            { type: 'complete-lesson', payload: finalCompletion },
            () => services.progress.saveLessonCompletion(finalCompletion),
          );
        }
        void persistOrQueue(
          get,
          set,
          { type: 'save-lab-bonus-xp', payload: nextBonus },
          () => services.progress.saveLabBonusXp(nextBonus),
        );
        void persistOrQueue(
          get,
          set,
          { type: 'save-streak', payload: nextStreak },
          () => services.progress.saveStreak(nextStreak),
        );
        if (!get().isGuest && get().authUser) {
          void syncCurrentUserLeaderboard(get)
            .then(() => get().refreshLeaderboard())
            .catch(() => undefined);
        }
        get().navigate('complete');
      },

      selectQuizChoice: (choiceIndex) =>
        set((state) => (state.quiz ? { quiz: selectChoice(state.quiz, choiceIndex) } : {})),

      submitQuizAnswer: () => {
        const current = get();
        if (!current.quiz) return;
        const nextQuiz = submitAnswer(current.quiz);
        if (nextQuiz === current.quiz) return;
        const last = nextQuiz.answers[nextQuiz.answers.length - 1];
        const q = current.quiz.questions[current.quiz.index];
        const mistake = last && !last.correct && q ? buildQuizMistake(q, last.choiceIndex) : null;
        if (last?.correct) {
          const combo = currentCombo(nextQuiz.answers);
          const today = localDayString();
          const prevDaily = ensureDailyActivity(current.dailyActivity, today);
          set({
            quiz: nextQuiz,
            lastMistake: mistake,
            dailyActivity: {
              ...prevDaily,
              quizCorrectAnswers: prevDaily.quizCorrectAnswers + 1,
              maxQuizCombo: Math.max(prevDaily.maxQuizCombo, combo),
            },
          });
          playSfx('combo', {
            enabled: current.profileSettings.soundEffects,
            combo,
          });
        } else {
          set({ quiz: nextQuiz, lastMistake: mistake });
          playSfx('error', { enabled: current.profileSettings.soundEffects });
        }
      },

      nextQuizQuestion: () => {
        const session = get().quiz;
        if (!session || !session.submitted) return;

        const next = nextQuestion(session);
        if (!isFinished(next)) {
          set({ quiz: next });
          return;
        }

        const parsed = parseLessonKey(next.lessonKey);
        const track = parsed ? TRACKS[parsed.trackId as keyof typeof TRACKS] : undefined;
        const lessonIdx = parsed ? parsed.number - 1 : -1;
        const lesson = track?.lessons[lessonIdx];
        const following = track?.lessons[lessonIdx + 1];
        const score = scoreQuiz(next);
        const passed = isQuizPassed(score.correct, score.total);

        // Passing the quiz completes the lesson. Saving twice keeps one record (idempotent).
        if (passed) get().recordLessonResult(next.lessonKey, score.correct, score.total);

        const progress = track
          ? getTrackProgress(track.id, get().completions)
          : null;
        const followingLock = progress?.lessons[lessonIdx + 1]?.lockMessage;
        const followingKey = following && track ? lessonKeyFor(track.id, lessonIdx + 1) : null;
        const nextRoute = followingKey && !followingLock ? `learn/${followingKey}` : 'curriculum';
        const followingMeta = following
          ? `${following.minutes} min · +${following.xp} XP`
          : '';

        const name = learnerFirstName(get().profileSettings, get().authUser);
        set({
          quiz: null,
          lastMistake: null,
          completion: summarizeQuiz(
            {
              lessonTitle: lesson && parsed ? lessonLabel(lesson, lessonIdx) : 'this lesson',
              lessonXp: lesson?.xp ?? 0,
              score,
              passed,
              passMark: DEFAULT_PASS_MARK,
              next: following
                ? [
                  lessonLabel(following, lessonIdx + 1),
                  followingLock ?? following.subtitle,
                  followingMeta,
                ]
                : ['Back to the curriculum', 'Pick your next lesson', 'Keep your streak going'],
              nextRoute,
            },
            name,
          ),
        });
        get().navigate('complete');
      },

      loadCompletions: async () => {
        try {
          const [saved, savedSections] = await Promise.all([
            services.progress.loadLessonCompletions(),
            services.progress.loadCompletedSections(),
          ]);
          if (saved.length === 0 && Object.keys(savedSections).length === 0) return;
          set((state) => ({
            completions: saved.reduce(
              (all, c) => recordCompletion(all, c),
              state.completions,
            ),
            completedSections: mergeCompletedSections(state.completedSections, savedSections),
          }));
        } catch {
          // Progress could not be read (private mode, storage error): start with none.
        }
      },

      markLessonSectionCompleted: (lessonKey, sectionIndex) => {
        const current = get().completedSections;
        const next = recordSectionCompletion(current, lessonKey, sectionIndex);
        if (next === current) return;
        const today = localDayString();
        const prevDaily = ensureDailyActivity(get().dailyActivity, today);
        set({
          completedSections: next,
          dailyActivity: { ...prevDaily, sectionsRead: prevDaily.sectionsRead + 1 },
        });
        void persistOrQueue(
          get,
          set,
          { type: 'save-completed-sections', payload: next },
          () => services.progress.saveCompletedSections(next),
        );
      },

      recordLessonResult: (lessonKey, correct, total) => {
        const completion: LessonCompletion = {
          lessonKey,
          correct,
          total,
          completedAt: new Date().toISOString(),
        };
        const current = get();
        const today = localDayString();
        const prevXp = calculateTotalXp(current.completions, LESSON_XP_BY_KEY, current.labBonusXp, current.xpSpent);
        const nextCompletions = recordCompletion(current.completions, completion);
        const nextXp = calculateTotalXp(nextCompletions, LESSON_XP_BY_KEY, current.labBonusXp, current.xpSpent);
        const nextStreak = recordActivity(current.streak, today);
        const prevDaily = ensureDailyActivity(current.dailyActivity, today);
        const nextDaily = {
          ...prevDaily,
          quizzesPassed: prevDaily.quizzesPassed + 1,
          perfectQuizzes: prevDaily.perfectQuizzes + (correct === total ? 1 : 0),
        };
        const levelUp = maybeLevelUp(prevXp, nextXp, current.profileSettings.soundEffects);
        set({
          completions: nextCompletions,
          streak: nextStreak,
          dailyActivity: nextDaily,
          ...(levelUp ? { levelUpEvent: levelUp } : {}),
        });
        void persistOrQueue(
          get,
          set,
          { type: 'complete-lesson', payload: completion },
          () => services.progress.saveLessonCompletion(completion),
        );
        void persistOrQueue(
          get,
          set,
          { type: 'save-streak', payload: nextStreak },
          () => services.progress.saveStreak(nextStreak),
        );
        if (!get().isGuest && get().authUser) {
          void syncCurrentUserLeaderboard(get)
            .then(() => get().refreshLeaderboard())
            .catch(() => undefined);
        }
      },

      updateProfileSettings: (patch) =>
        set((state) => ({
          profileSettings: { ...state.profileSettings, ...patch },
        })),

      setChatOpen: (open) => {
        if (open) {
          const reason = getStudyBuddyLockReason(get());
          if (reason) {
            get().showToast(reason);
            return;
          }
        }
        set((state) => {
          if (open && !state.chat.hasOpened) {
            return {
              chat: {
                ...state.chat,
                open: true,
                hasOpened: true,
                messages: [{ id: nextMsgId(), role: 'bot', text: services.studyBuddy.greeting }],
              },
            };
          }
          return { chat: { ...state.chat, open } };
        });
      },

      sendChatMessage: (raw) => {
        const text = raw.trim();
        if (!text) return;

        const reason = getStudyBuddyLockReason(get());
        if (reason) {
          get().showToast(reason);
          return;
        }

        const today = localDayString();
        const prevDaily = ensureDailyActivity(get().dailyActivity, today);
        const prevStreak = get().streak;
        const nextStreak = recordActivity(prevStreak, today);
        set({
          dailyActivity: { ...prevDaily, studyBuddyMessages: prevDaily.studyBuddyMessages + 1 },
          streak: nextStreak,
        });
        if (nextStreak !== prevStreak) {
          void persistOrQueue(
            get,
            set,
            { type: 'save-streak', payload: nextStreak },
            () => services.progress.saveStreak(nextStreak),
          );
        }

        const appendBot = (reply: string) =>
          set((state) => ({
            chat: {
              ...state.chat,
              isLoading: false,
              messages: [...state.chat.messages, { id: nextMsgId(), role: 'bot', text: reply }],
            },
          }));

        const history = get().chat.messages.map((m) => ({
          role: m.role === 'me' ? ('user' as const) : ('model' as const),
          text: m.text,
        }));

        const state = get();
        const currentLesson =
          state.learnKey ??
          state.quiz?.lessonKey ??
          (state.view === 'lesson' ? (state.activeLab === 'net' ? 'net-lab' : 'hw-lab') : undefined);
        const inActiveQuiz = state.view === 'quiz' && Boolean(state.quiz) && !state.quiz?.submitted;

        const reply = services.studyBuddy.reply(text, {
          history,
          currentLesson,
          recentMistake: state.lastMistake?.summary,
          inActiveQuiz,
          apiKey: state.profileSettings.geminiApiKey || undefined,
        });

        if (typeof reply === 'string') {
          set((state) => ({
            chat: {
              ...state.chat,
              showSuggestions: false,
              isLoading: false,
              messages: [...state.chat.messages, { id: nextMsgId(), role: 'me', text }],
            },
          }));
          appendBot(reply);
        } else {
          set((state) => ({
            chat: {
              ...state.chat,
              showSuggestions: false,
              isLoading: true,
              messages: [...state.chat.messages, { id: nextMsgId(), role: 'me', text }],
            },
          }));
          reply
            .then(appendBot)
            .catch(() => {
              appendBot('I couldn’t reach the study buddy right now. Try again in a moment.');
            });
        }
      },

      resetAll: () =>
        set({
          view: 'login',
          authUser: null,
          isGuest: false,
          isOnline: typeof navigator === 'undefined' ? true : navigator.onLine,
          pendingSyncCount: 0,
          isSyncing: false,
          activeLab: 'pc',
          theme: 'dark',
          track: 'hw',
          searchQuery: '',
          practiceFilter: 'all',
          achievementFilter: 'all',
          leaderboardPeriod: 'w',
          lessonSeconds: 0,
          labSessionMode: 'guided',
          labTimedOut: false,
          setupModal: createInitialSetupModal(),
          pc: createInitialPcState(),
          net: createInitialNetState(),
          completion: null,
          quiz: null,
          learnKey: null,
          lastMistake: null,
          completions: [],
          completedSections: {},
          streak: createInitialStreak(),
          labBonusXp: 0,
          xpSpent: 0,
          dailyActivity: createDailyActivity(localDayString()),
          leaderboard: [],
          classrooms: [],
          selectedClassroomId: null,
          arenaTab: 'duel',
          arenaStats: createInitialArenaStats(),
          activeDuel: null,
          openClassroomDuels: [],
          opponentProgress: null,
          profileLoaded: false,
          levelUpEvent: null,
          profileSettings: createInitialProfileSettings(),
          chat: createInitialChatState(),
          toastMessage: null,
          toastTick: 0,
        }),
    }),
    {
      name: 'streakbyte-session',
      storage: createJSONStorage(() => safeStorage),
      partialize: (state) => ({
        theme: state.theme,
        profileSettings: state.profileSettings,
        authUser: state.authUser,
        isGuest: state.isGuest,
        dailyActivity: state.dailyActivity,
      }),
    },
  ),
);

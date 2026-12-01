export type ViewId =
  | 'dashboard'
  | 'curriculum'
  | 'lesson'
  | 'arena'
  | 'practice'
  | 'achievements'
  | 'leaderboard'
  | 'profile'
  | 'complete'
  | 'login'
  | 'quiz'
  | 'learn';

export type TrackId = 'hw' | 'net';
export type LabId = 'pc' | 'net';
export type ThemeMode = 'dark' | 'light';
export type SessionMode = 'guided' | 'timed';
export type SessionLength = '5' | '10';

export type PcStage = 'board' | 'case';
export type PcBuildMode = 'guided' | 'sandbox';
export type PcPartId = 'cpu' | 'cooler' | 'ram' | 'm2' | 'gpu' | 'psu';
export type CaseId = 'case_atx_mid' | 'case_itx_compact';
export type CableId =
  | 'cable_atx_24'
  | 'cable_eps_8'
  | 'cable_eps_4plus4'
  | 'cable_pcie_8'
  | 'cable_atx12v_4'
  | 'cable_sata';
export type PsuPortId = 'PSU_24PIN' | 'PSU_EPS' | 'PSU_PCIE' | 'PSU_SATA';
export type CableHeaderId = 'HEADER_24PIN' | 'HEADER_EPS' | 'HEADER_PCIE';
export type CableStatus = 'in_tray' | 'psu_connected' | 'fully_connected';
export interface CableConnectionState {
  status: CableStatus;
  psuPortId: PsuPortId | null;
  headerId: CableHeaderId | null;
}
export type DiagnosticLedId = 'CPU' | 'DRAM' | 'VGA' | 'BOOT' | 'PSU';
export type BootStageId =
  | 'power'
  | 'cpu'
  | 'memory'
  | 'graphics'
  | 'storage'
  | 'thermals'
  | 'power_budget';
export type BootStageStatus = 'ok' | 'warning' | 'fail';
export interface BootStageResult {
  id: BootStageId;
  label: string;
  status: BootStageStatus;
  explanation: string;
}
export type BootOutcome = 'boot_ok' | 'boot_ok_with_warnings' | 'no_post';
export interface BootResult {
  stages: BootStageResult[];
  outcome: BootOutcome;
  failedStage?: BootStageId;
  diagnosticLed?: DiagnosticLedId;
  cpuTempC: number;
  healthScore: number;
  warnings: string[];
  summaryLines: {
    cpu: string;
    memory: string;
    storage: string;
    gpu: string;
  };
}
export type PcComponentId =
  | 'cpu_am5'
  | 'cpu_lga1700'
  | 'thermal_paste'
  | 'cooler'
  | 'cooler_lga1700'
  | 'cooler_tall_am5'
  | 'ram'
  | 'ram_ddr4'
  | 'm2'
  | 'ssd_sata'
  | 'm2_screw'
  | 'gpu'
  | 'gpu_capture_x1'
  | 'gpu_long_x16'
  | 'psu'
  | 'psu_300w'
  | 'io_shield'
  | 'assembled_board'
  | 'board_screw'
  | 'psu_screw'
  | 'gpu_bracket_screw'
  | CaseId
  | CableId;
export type RamSlotId = 'A1' | 'A2' | 'B1' | 'B2';
export type PcSlotId = 'CPU' | 'COOLER' | RamSlotId | 'M2' | 'PCIE';
export type CaseSlotId =
  | 'CASE_BAY'
  | 'IO_CUTOUT'
  | 'BOARD_BAY'
  | 'PSU_BAY'
  | 'GPU_BRACKET'
  | 'PSU_PORTS'
  | PsuPortId
  | CableHeaderId;
export type PcHintStep =
  | 'cpu'
  | 'cooler'
  | 'ram'
  | 'm2'
  | 'gpu'
  | 'enter_case'
  | 'case'
  | 'io_shield'
  | 'board_mount'
  | 'psu'
  | 'gpu_bracket'
  | 'cables'
  | 'power_on';
export type CpuSocketState = 'lever_down' | 'lever_up' | 'cpu_placed' | 'locked';
export type CpuRotation = 0 | 90 | 180 | 270;
export type ThermalPasteState = 'none' | 'too_little' | 'good' | 'too_much';
export type RamSlotState = 'clips_closed' | 'clips_open' | 'placed_unseated' | 'seated';
export type M2SlotStatus =
  | 'screw_installed'
  | 'screw_removed'
  | 'ssd_angled'
  | 'ssd_flat'
  | 'secured';
export type ScrewLocation = 'standoff' | 'tray';

export interface M2SlotState {
  status: M2SlotStatus;
  screwLocation: ScrewLocation;
}

export type GpuSlotStatus =
  | 'latch_closed'
  | 'latch_open'
  | 'placed_unseated'
  | 'seated'
  | 'bracket_secured';

export interface GpuSlotState {
  status: GpuSlotStatus;
  installedGpuId: PcComponentId | null;
  bracketSecured: boolean;
}

export type CaseScrewStatus = 'tray' | 'placed' | 'fastened';
export type CaseBoardStatus = 'not_placed' | 'board_placed' | 'board_secured';
export type CasePsuStatus = 'not_placed' | 'psu_placed' | 'psu_secured';

export interface CaseStageState {
  selectedCaseId: CaseId | null;
  ioShieldInstalled: boolean;
  ioShieldSkippedInSandbox: boolean;
  boardStatus: CaseBoardStatus;
  boardScrews: Record<string, CaseScrewStatus>;
  psuStatus: CasePsuStatus;
  installedPsuId: PcComponentId | null;
  psuScrews: Record<string, CaseScrewStatus>;
  gpuBracketScrew: Record<string, CaseScrewStatus>;
}

export type NetDeviceId = 'router' | 'switch' | 'pc' | 'laptop';
export type NetConfigurableDeviceId = 'pc' | 'laptop';
export type NetLinkId = 'wan' | 'uplink' | 'pc' | 'laptop';
export type CableType = 'eth' | 'fiber' | 'coax';

export type PracticeFilter = 'all' | 'need' | 'hw' | 'net';
export type AchievementFilter = 'all' | 'on' | 'off';
export type LeaderboardPeriod = 'w' | 'a';

export type IconName =
  | 'home'
  | 'book'
  | 'target'
  | 'medal'
  | 'trophy'
  | 'bolt'
  | 'flame'
  | 'check'
  | 'play'
  | 'cpu'
  | 'net'
  | 'term'
  | 'bell'
  | 'lock'
  | 'x'
  | 'send'
  | 'wrench'
  | 'clock'
  | 'bulb'
  | 'back'
  | 'warn'
  | 'search'
  | 'shield'
  | 'sun'
  | 'moon';

export interface LessonReference {
  title: string;
  url: string;
}

export interface CurriculumLesson {
  title: string;
  subtitle: string;
  minutes: number;
  xp: number;
  /** "final" = Final Lesson (opens a lab). It stays locked until every lesson before it is complete. */
  kind: 'learn' | 'final';
}

export interface CurriculumTrack {
  id: TrackId;
  heading: string;
  description: string;
  badge: string;
  defaultTarget: 'pc' | 'network';
  lessons: CurriculumLesson[];
}

export interface PracticeItem {
  lessonKey: string;
  title: string;
  meta: string;
  best: number;
  state: 'need' | 'ok';
  track: TrackId;
}

export interface AchievementItem {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  icon: IconName;
  accent?: 'cyan' | 'amber';
  progressPct?: number;
  progressText?: string;
  statusText?: string;
}

export interface LeaderboardStudent {
  userId: string;
  name: string;
  initial: string;
  avatarUrl?: string;
  weeklyXp: number;
  allTimeXp: number;
  streakDays: number;
  isYou?: boolean;
}

export interface PcBuildState {
  stage: PcStage;
  buildMode: PcBuildMode;
  modeLocked: boolean;
  selectedPart: PcComponentId | null;
  cpu: boolean;
  cpuSocketState: CpuSocketState;
  cpuRotation: CpuRotation;
  installedCpuId: PcComponentId | null;
  thermalPaste: ThermalPasteState;
  cooler: boolean;
  installedCoolerId: PcComponentId | null;
  coolerWarnings: string[];
  ram: Partial<Record<RamSlotId, boolean>>;
  ramSlots: Record<RamSlotId, RamSlotState>;
  ramWarnings: string[];
  m2State: M2SlotState;
  m2Warnings: string[];
  gpuState: GpuSlotState;
  caseState: CaseStageState;
  cables: Record<CableId, CableConnectionState>;
  cablesStepCompleted: boolean;
  bootResult: BootResult | null;
  bootPassed: boolean;
  failedBootStages: BootStageId[];
  buildWarnings: string[];
  buildErrors: string[];
  m2: boolean;
  gpu: boolean;
  psu: boolean;
  ok: number;
  bad: number;
  message: string;
  hintSlots: PcSlotId[];
  caseHintTargets: CaseSlotId[];
  hintTick: number;
  hintedStep: PcHintStep | null;
  unlockedHintSteps?: PcHintStep[];
  lastPlacedSlot: PcSlotId | CaseSlotId | null;
  lastPlacedTick: number;
}

export type NetworkHintStep =
  | 'place-router'
  | 'place-switch'
  | 'place-pc'
  | 'place-laptop'
  | 'wire-wan'
  | 'wire-uplink'
  | 'wire-pc'
  | 'wire-laptop'
  | 'config-pc'
  | 'config-laptop';

export interface NetDeviceConfig {
  ip: string;
  mask: string;
  gw: string;
}

export interface NetFormErrors {
  ip?: string;
  mask?: string;
  gw?: string;
}

export interface NetworkLabState {
  selectedDevice: NetDeviceId | null;
  selectedCable: CableType | null;
  placed: Record<NetDeviceId, boolean>;
  links: Partial<Record<NetLinkId, CableType>>;
  cfg: Partial<Record<NetConfigurableDeviceId, NetDeviceConfig>>;
  savedDevices: Partial<Record<NetConfigurableDeviceId, boolean>>;
  openDevice: NetConfigurableDeviceId | null;
  pingPassed: boolean;
  pingLog: string[];
  bad: number;
  issues: string[];
  message: string;
  errors: NetFormErrors;
  hintTarget: NetDeviceId | NetLinkId | null;
  hintTick: number;
  hintedStep: NetworkHintStep | null;
  unlockedHintSteps?: NetworkHintStep[];
}

export interface CompletionSummary {
  title: string;
  subtitle: string;
  xp: string;
  accuracy: string;
  partsLabel: string;
  partsValue: string;
  review: [string, string][];
  next: [string, string, string];
  nextRoute?: string;
}

export interface SetupModalState {
  open: boolean;
  target: 'pc' | 'network';
  title: string;
  mode: SessionMode;
  length: SessionLength;
}

export interface ProfileSettings {
  displayName: string;
  email: string;
  selectedTracks: TrackId[];
  onboardingCompleted: boolean;
  dailyGoal: '5' | '10';
  dailyReminder: boolean;
  soundEffects: boolean;
  hintsByDefault: boolean;
  geminiApiKey?: string;
}

export interface ChatMessage {
  id: string;
  role: 'bot' | 'me';
  text: string;
}

export interface ChatState {
  open: boolean;
  hasOpened: boolean;
  showSuggestions: boolean;
  isLoading?: boolean;
  messages: ChatMessage[];
}

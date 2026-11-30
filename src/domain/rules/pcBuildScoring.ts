import {
  DEFAULT_MOTHERBOARD,
  PC_COMPONENTS,
  type MotherboardData,
  type PcComponentData,
} from '../../data/pcLabData';
import type { PcBuildState, RamSlotId, RamSlotState } from '../../types/streakbyte';
import { areRequiredCablesConnected } from './cableConnections';
import { evaluateBuild } from './compatibilityEngine';
import { TOTAL_PC_STEPS } from './pcBuildConstants';
import { RAM_SLOT_IDS } from './ramSlot';

export function withDerivedEvaluation(
  state: PcBuildState,
  board: MotherboardData = DEFAULT_MOTHERBOARD,
  components: readonly PcComponentData[] = PC_COMPONENTS,
): PcBuildState {
  const evaluation = evaluateBuild(state, board, components);
  return {
    ...state,
    buildWarnings: evaluation.warnings.map((w) => w.explanation),
    buildErrors: evaluation.errors.map((e) => e.explanation),
  };
}

export const withDerivedWarnings = withDerivedEvaluation;

export function seatedRamMap(
  ramSlots: Record<RamSlotId, RamSlotState>,
): Partial<Record<RamSlotId, boolean>> {
  const map: Partial<Record<RamSlotId, boolean>> = {};
  for (const id of RAM_SLOT_IDS) {
    if (ramSlots[id] === 'seated') {
      map[id] = true;
    }
  }
  return map;
}

export function ramCount(pc: PcBuildState): number {
  return Object.keys(pc.ram).length;
}

export function isBoardStageComplete(pc: PcBuildState): boolean {
  return pc.cpu && pc.cooler && ramCount(pc) >= 2 && pc.m2 && pc.gpu;
}

/**
 * 12-step progress flags across Board stage (1–5) and Case stage (6–12).
 * In Sandbox mode, skipping the I/O shield marks step 7 complete with a warning flag,
 * and booting with warnings marks step 12 complete with a warning flag.
 */
export function derivePcStepFlags(pc: PcBuildState): boolean[] {
  const cablesDone = pc.cablesStepCompleted || areRequiredCablesConnected(pc);
  const bootDone =
    pc.bootResult?.outcome === 'boot_ok' ||
    pc.bootResult?.outcome === 'boot_ok_with_warnings';
  return [
    pc.cpu,
    pc.cooler,
    ramCount(pc) >= 2,
    pc.m2,
    pc.gpu,
    pc.caseState.selectedCaseId !== null,
    pc.caseState.ioShieldInstalled || pc.caseState.ioShieldSkippedInSandbox,
    pc.caseState.boardStatus === 'board_secured',
    pc.caseState.psuStatus === 'psu_secured',
    pc.gpuState.bracketSecured,
    cablesDone,
    bootDone,
  ];
}

export function derivePcStepWarnings(pc: PcBuildState): boolean[] {
  return [
    false,
    false,
    false,
    false,
    false,
    false,
    pc.caseState.ioShieldSkippedInSandbox && !pc.caseState.ioShieldInstalled,
    false,
    false,
    false,
    false,
    pc.bootResult?.outcome === 'boot_ok_with_warnings',
  ];
}

export function installedPcPartsCount(pc: PcBuildState): number {
  return derivePcStepFlags(pc).filter(Boolean).length;
}

/** Returns true once all 12 PC build steps across board and case stages are complete. */
export function isPcBuildComplete(pc: PcBuildState): boolean {
  return installedPcPartsCount(pc) === TOTAL_PC_STEPS;
}

/** Lists human-readable names of required PC build steps that are still incomplete. */
export function missingPcParts(pc: PcBuildState): string[] {
  const missing: string[] = [];
  if (!pc.cpu) missing.push('CPU');
  if (!pc.cooler) missing.push('CPU cooler');
  if (ramCount(pc) < 2) missing.push(ramCount(pc) === 0 ? '2 RAM sticks' : '1 more RAM stick');
  if (!pc.m2) missing.push('M.2 SSD');
  if (!pc.gpu) missing.push('Graphics card');
  if (!pc.caseState.selectedCaseId) missing.push('PC case');
  if (!pc.caseState.ioShieldInstalled && !pc.caseState.ioShieldSkippedInSandbox) {
    missing.push('Rear I/O shield');
  }
  if (pc.caseState.boardStatus !== 'board_secured') missing.push('Board screws');
  if (pc.caseState.psuStatus !== 'psu_secured') missing.push('Power supply');
  if (!pc.gpuState.bracketSecured) missing.push('GPU bracket screw');
  if (!pc.cablesStepCompleted && !areRequiredCablesConnected(pc)) missing.push('Power cables');
  if (
    pc.bootResult?.outcome !== 'boot_ok' &&
    pc.bootResult?.outcome !== 'boot_ok_with_warnings'
  ) {
    missing.push('Power on');
  }
  return missing;
}

export interface PcBuildScore {
  accuracyPct: number;
  missedDualChannel: boolean;
  usedRamSlots: string;
}

export function scorePcBuild(pc: PcBuildState): PcBuildScore {
  const missedDualChannel = !(pc.ram.A2 && pc.ram.B2);
  const usedRamSlots = Object.keys(pc.ram).sort().join(' and ') || 'A1 and B1';
  const accuracyPct =
    pc.ok + pc.bad > 0
      ? Math.round((pc.ok / (pc.ok + pc.bad + (missedDualChannel ? 1 : 0))) * 100)
      : 0;
  return { accuracyPct, missedDualChannel, usedRamSlots };
}

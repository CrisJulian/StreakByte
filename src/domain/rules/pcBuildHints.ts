import type { CaseSlotId, PcBuildState, PcHintStep } from '../../types/streakbyte';
import { areRequiredCablesConnected, isConnectorFullyConnected } from './cableConnections';
import { evaluateBuild } from './compatibilityEngine';
import { isCpuAligned } from './cpuSocket';
import { PC_HINTS } from './pcBuildConstants';
import { isBoardStageComplete, ramCount } from './pcBuildScoring';
import { RAM_SLOT_IDS } from './ramSlot';

/** Returns the active next build step needing action, or null when all 12 steps are complete. */
export function currentPcHintStep(pc: PcBuildState): PcHintStep | null {
  if (!pc.cpu) return 'cpu';
  if (!pc.cooler) return 'cooler';
  if (ramCount(pc) < 2) return 'ram';
  if (!pc.m2) return 'm2';
  if (!pc.gpu) return 'gpu';
  if (pc.stage === 'board' && isBoardStageComplete(pc)) return 'enter_case';
  if (!pc.caseState.selectedCaseId) return 'case';
  if (!pc.caseState.ioShieldInstalled && !pc.caseState.ioShieldSkippedInSandbox) return 'io_shield';
  if (pc.caseState.boardStatus !== 'board_secured') return 'board_mount';
  if (pc.caseState.psuStatus !== 'psu_secured') return 'psu';
  if (!pc.gpuState.bracketSecured) return 'gpu_bracket';
  if (!areRequiredCablesConnected(pc)) return 'cables';
  if (
    pc.bootResult?.outcome !== 'boot_ok' &&
    pc.bootResult?.outcome !== 'boot_ok_with_warnings'
  ) {
    return 'power_on';
  }
  return null;
}

function withUnlockedPcStep(pc: PcBuildState, step: PcHintStep): PcHintStep[] {
  const prev = pc.unlockedHintSteps ?? [];
  return prev.includes(step) ? prev : [...prev, step];
}

/** Returns true if specific sub-steps / hint guidance for `step` were unlocked with XP. */
export function isPcStepHintUnlocked(
  pc: Pick<PcBuildState, 'hintedStep' | 'unlockedHintSteps'>,
  step: PcHintStep,
): boolean {
  return pc.hintedStep === step || (pc.unlockedHintSteps ?? []).includes(step);
}

/** Returns true if a hint was already purchased for the current incomplete step. */
export function isPcHintUsedForCurrentStep(pc: PcBuildState): boolean {
  const step = currentPcHintStep(pc);
  return step !== null && isPcStepHintUnlocked(pc, step);
}

/** Returns true when at least one required build step remains and hasn't been unlocked yet. */
export function hasNextPcHint(pc: PcBuildState): boolean {
  const step = currentPcHintStep(pc);
  return step !== null && !isPcStepHintUnlocked(pc, step);
}

/** Next hint: points at the first step the learner hasn't finished across board & case stages. */
export function nextHint(pc: PcBuildState): PcBuildState {
  const bump = pc.hintTick + 1;
  const step = currentPcHintStep(pc);
  if (step === 'cpu') {
    const cpuHint =
      pc.cpuSocketState === 'lever_down'
        ? 'Install the CPU. Lift the socket lever first, then place the AM5 CPU.'
        : pc.cpuSocketState === 'lever_up'
          ? isCpuAligned(pc.cpuRotation, 0)
            ? `Install the CPU. Place the AM5 CPU in the open socket. ${PC_HINTS.cpu}`
            : 'Install the CPU. Rotate the AM5 CPU so its corner triangle matches the socket, then place it.'
          : 'Install the CPU. Click the socket lever to lock the CPU in place.';
    return {
      ...pc,
      message: cpuHint,
      hintSlots: ['CPU'],
      caseHintTargets: [],
      hintTick: bump,
      hintedStep: step,
      unlockedHintSteps: withUnlockedPcStep(pc, step),
    };
  }
  if (step === 'cooler') {
    const coolerHint =
      pc.thermalPaste === 'none'
        ? 'Mount the CPU cooler. Apply a pea-sized dot of thermal paste on the locked CPU, then mount the AM5 cooler.'
        : `Mount the CPU cooler. ${PC_HINTS.cooler}`;
    return {
      ...pc,
      message: coolerHint,
      hintSlots: ['COOLER'],
      caseHintTargets: [],
      hintTick: bump,
      hintedStep: step,
      unlockedHintSteps: withUnlockedPcStep(pc, step),
    };
  }
  if (step === 'ram') {
    const unseated = RAM_SLOT_IDS.filter((id) => pc.ramSlots[id] === 'placed_unseated');
    const ramHint =
      unseated.length > 0
        ? `Press the DDR5 RAM stick in ${unseated.join(' and ')} to seat it until the clips click. Use A2 and B2 for dual-channel.`
        : `Insert the RAM. ${PC_HINTS.ram} Open clips first, then use A2 and B2 for dual-channel.`;
    return {
      ...pc,
      message: ramHint,
      hintSlots: ['A2', 'B2'],
      caseHintTargets: [],
      hintTick: bump,
      hintedStep: step,
      unlockedHintSteps: withUnlockedPcStep(pc, step),
    };
  }
  if (step === 'm2') {
    const { status, screwLocation } = pc.m2State;
    const m2Hint =
      status === 'screw_installed'
        ? 'Install the M.2 SSD. Press and hold the M.2 screw to remove it first.'
        : status === 'screw_removed'
          ? `Install the M.2 SSD. ${PC_HINTS.m2}`
          : status === 'ssd_angled'
            ? 'Press the angled M.2 SSD down flat over the standoff.'
            : screwLocation === 'tray'
              ? 'Drag or tap the M.2 screw from Loose screws onto the M.2 standoff.'
              : 'Press and hold the M.2 screw on the standoff to fasten the SSD.';
    return {
      ...pc,
      message: m2Hint,
      hintSlots: ['M2'],
      caseHintTargets: [],
      hintTick: bump,
      hintedStep: step,
      unlockedHintSteps: withUnlockedPcStep(pc, step),
    };
  }
  if (step === 'gpu') {
    const { status } = pc.gpuState;
    const gpuHint =
      status === 'latch_closed'
        ? 'Install the GPU. Open the PCIe x16 latch at the right end of the slot first.'
        : status === 'latch_open'
          ? `Install the GPU. ${PC_HINTS.gpu}`
          : 'Press the placed graphics card down to seat it until the PCIe latch snaps closed.';
    return {
      ...pc,
      message: gpuHint,
      hintSlots: ['PCIE'],
      caseHintTargets: [],
      hintTick: bump,
      hintedStep: step,
      unlockedHintSteps: withUnlockedPcStep(pc, step),
    };
  }
  if (step === 'enter_case') {
    return {
      ...pc,
      message: 'Board assembly done! Click "Install the board in the case" to continue.',
      hintSlots: [],
      caseHintTargets: [],
      hintTick: bump,
      hintedStep: step,
      unlockedHintSteps: withUnlockedPcStep(pc, step),
    };
  }
  if (step === 'case') {
    return {
      ...pc,
      message: 'Choose the ATX Mid-Tower Case in the tray to place it on the bench.',
      hintSlots: [],
      caseHintTargets: ['CASE_BAY'],
      hintTick: bump,
      hintedStep: step,
      unlockedHintSteps: withUnlockedPcStep(pc, step),
    };
  }
  if (step === 'io_shield') {
    return {
      ...pc,
      message: 'Fit the Rear I/O shield into the case rear cutout before lowering the motherboard.',
      hintSlots: [],
      caseHintTargets: ['IO_CUTOUT'],
      hintTick: bump,
      hintedStep: step,
      unlockedHintSteps: withUnlockedPcStep(pc, step),
    };
  }
  if (step === 'board_mount') {
    const evalRes = evaluateBuild(pc);
    const clearanceErr = evalRes.errors.find(
      (e) => e.id === 'case-cooler-height' || e.id === 'case-gpu-length',
    );
    const boardHint =
      clearanceErr && pc.buildMode === 'guided'
        ? `${clearanceErr.explanation} Click Back to board to swap the oversized part.`
        : pc.caseState.boardStatus === 'not_placed'
          ? 'Select or drag Assembled AM5 board onto the case standoffs.'
          : 'Drag Motherboard screws from Loose screws onto the 4 standoffs, then hold each to fasten.';
    return {
      ...pc,
      message: boardHint,
      hintSlots: [],
      caseHintTargets: ['BOARD_BAY'],
      hintTick: bump,
      hintedStep: step,
      unlockedHintSteps: withUnlockedPcStep(pc, step),
    };
  }
  if (step === 'psu') {
    const psuHint =
      pc.caseState.psuStatus === 'not_placed'
        ? 'Select or drag the 650W Modular PSU into the PSU bay.'
        : 'Drag PSU screws from Loose screws onto the PSU mount, then hold each to fasten.';
    return {
      ...pc,
      message: psuHint,
      hintSlots: [],
      caseHintTargets: ['PSU_BAY'],
      hintTick: bump,
      hintedStep: step,
      unlockedHintSteps: withUnlockedPcStep(pc, step),
    };
  }
  if (step === 'gpu_bracket') {
    return {
      ...pc,
      message:
        'Place the GPU bracket screw from Loose screws onto the rear expansion bracket, then hold to fasten.',
      hintSlots: [],
      caseHintTargets: ['GPU_BRACKET'],
      hintTick: bump,
      hintedStep: step,
      unlockedHintSteps: withUnlockedPcStep(pc, step),
    };
  }
  if (step === 'cables') {
    const targets: CaseSlotId[] = [];
    let msg = 'Connect all required power cables from the PSU to their headers.';
    if (!isConnectorFullyConnected(pc.cables, '24-pin ATX')) {
      targets.push('PSU_24PIN', 'HEADER_24PIN');
      msg = 'Plug the 24-pin ATX Cable into the PSU 24-pin port, then seat it into the 24-pin ATX header.';
    } else if (!isConnectorFullyConnected(pc.cables, '8-pin EPS')) {
      targets.push('PSU_EPS', 'HEADER_EPS');
      msg = 'Plug EPS 8-pin (CPU) or 4+4-pin EPS into the PSU CPU EPS port, then seat it into the CPU 8-pin EPS header.';
    } else if (!isConnectorFullyConnected(pc.cables, '8-pin PCIe')) {
      targets.push('PSU_PCIE', 'HEADER_PCIE');
      msg = 'Plug PCIe 8-pin (GPU) into the PSU PCIe VGA port, then seat it into the GPU 8-pin PCIe power header.';
    }
    return {
      ...pc,
      message: msg,
      hintSlots: [],
      caseHintTargets: targets,
      hintTick: bump,
      hintedStep: step,
      unlockedHintSteps: withUnlockedPcStep(pc, step),
    };
  }
  if (step === 'power_on') {
    return {
      ...pc,
      message: 'All power cables connected! Click Power on to run POST.',
      hintSlots: [],
      caseHintTargets: [],
      hintTick: bump,
      hintedStep: step,
      unlockedHintSteps: withUnlockedPcStep(pc, step),
    };
  }
  return {
    ...pc,
    message: 'POST passed! Click Continue to summary or Check build to complete the lesson.',
    hintSlots: [],
    caseHintTargets: [],
    hintedStep: null,
  };
}

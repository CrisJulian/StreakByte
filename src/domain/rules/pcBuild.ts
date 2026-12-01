import {
  DEFAULT_MOTHERBOARD,
  getComponentById,
  getSlotBySlotId,
  type MotherboardData,
} from '../../data/pcLabData';
import type {
  CpuRotation,
  PcBuildMode,
  PcBuildState,
  PcComponentId,
  PcSlotId,
  RamSlotId,
} from '../../types/streakbyte';
import { createInitialCableStates } from './cableConnections';
import { createInitialCaseState } from './caseStage';
import { transitionCoolerMount } from './coolerMount';
import {
  isCpuAligned,
  isCpuLocked,
  pickRandomMisalignedRotation,
  rotateCpuClockwise,
  transitionCpuSocket,
} from './cpuSocket';
import { createInitialGpuState, isGpuSeated, transitionGpuSlot } from './gpuSlot';
import { createInitialM2State, isM2Secured, transitionM2Slot } from './m2Slot';
import {
  DEFAULT_PASTE_THRESHOLDS,
  PC_HINTS,
  PC_SLOT_TO_PART,
  PC_SUCCESS_COPY,
  TOTAL_PC_PARTS,
  TOTAL_PC_STEPS,
} from './pcBuildConstants';
import {
  currentPcHintStep,
  hasNextPcHint,
  isPcHintUsedForCurrentStep,
  isPcStepHintUnlocked,
  nextHint,
} from './pcBuildHints';
import {
  derivePcStepFlags,
  derivePcStepWarnings,
  installedPcPartsCount,
  isBoardStageComplete,
  isPcBuildComplete,
  missingPcParts,
  ramCount,
  scorePcBuild,
  seatedRamMap,
  withDerivedEvaluation,
  withDerivedWarnings,
  type PcBuildScore,
} from './pcBuildScoring';
import {
  checkDualChannelRam,
  committedRamCount,
  createInitialRamSlots,
  RAM_SLOT_IDS,
  seatedRamCount,
  transitionRamSlot,
} from './ramSlot';

export {
  PC_SLOT_TO_PART,
  PC_HINTS,
  PC_SUCCESS_COPY,
  TOTAL_PC_PARTS,
  TOTAL_PC_STEPS,
  ramCount,
  isBoardStageComplete,
  derivePcStepFlags,
  derivePcStepWarnings,
  installedPcPartsCount,
  isPcBuildComplete,
  missingPcParts,
  scorePcBuild,
  currentPcHintStep,
  isPcHintUsedForCurrentStep,
  isPcStepHintUnlocked,
  hasNextPcHint,
  nextHint,
};
export type { PcBuildScore };

export interface InitialPcStateOptions {
  initialCpuRotation?: CpuRotation;
  buildMode?: PcBuildMode;
  rng?: () => number;
}

export function createInitialPcState(options?: InitialPcStateOptions): PcBuildState {
  const cpuRotation =
    options?.initialCpuRotation ?? pickRandomMisalignedRotation(options?.rng);
  return {
    stage: 'board',
    buildMode: options?.buildMode ?? 'guided',
    modeLocked: false,
    selectedPart: null,
    cpu: false,
    cpuSocketState: 'lever_down',
    cpuRotation,
    installedCpuId: null,
    thermalPaste: 'none',
    cooler: false,
    installedCoolerId: null,
    coolerWarnings: [],
    ram: {},
    ramSlots: createInitialRamSlots(),
    ramWarnings: [],
    m2State: createInitialM2State(),
    m2Warnings: [],
    gpuState: createInitialGpuState(),
    caseState: createInitialCaseState(),
    cables: createInitialCableStates(),
    cablesStepCompleted: false,
    bootResult: null,
    bootPassed: false,
    failedBootStages: [],
    buildWarnings: [],
    buildErrors: [],
    m2: false,
    gpu: false,
    psu: false,
    ok: 0,
    bad: 0,
    message: 'Step 1: Install the CPU on the motherboard. Need specific steps? Unlock a hint with XP.',
    hintSlots: [],
    caseHintTargets: [],
    hintTick: 0,
    hintedStep: null,
    unlockedHintSteps: [],
    lastPlacedSlot: null,
    lastPlacedTick: 0,
  };
}

export interface PlaceResult {
  state: PcBuildState;
  placed: boolean;
}

export function setBuildMode(pc: PcBuildState, mode: PcBuildMode): PlaceResult {
  if (pc.modeLocked) {
    return {
      placed: false,
      state: {
        ...pc,
        message: 'Build mode is locked once installation begins.',
      },
    };
  }
  return {
    placed: true,
    state: {
      ...pc,
      buildMode: mode,
      message:
        mode === 'sandbox'
          ? 'Sandbox mode active: skips and clearance mismatches record warnings/errors without blocking.'
          : 'Guided mode active: physical build order and case clearances are enforced.',
    },
  };
}

export function enterCaseStage(
  pc: PcBuildState,
  board: MotherboardData = DEFAULT_MOTHERBOARD,
): PlaceResult {
  if (pc.buildMode === 'guided' && !isBoardStageComplete(pc)) {
    return {
      placed: false,
      state: {
        ...pc,
        message: 'Complete all 5 motherboard steps (CPU, cooler, RAM, M.2, GPU) before moving to the case stage.',
      },
    };
  }
  const next = withDerivedEvaluation(
    {
      ...pc,
      stage: 'case',
      selectedPart: null,
      hintSlots: [],
      caseHintTargets: [],
      message: pc.caseState.selectedCaseId
        ? 'Returned to the case stage.'
        : 'Choose a PC case in the tray to place on the bench.',
    },
    board,
  );
  return { placed: true, state: next };
}

export function returnToBoardStage(pc: PcBuildState): PlaceResult {
  if (pc.caseState.boardStatus !== 'not_placed') {
    return {
      placed: false,
      state: {
        ...pc,
        message: 'The motherboard is already mounted inside the case and cannot return to the bench.',
      },
    };
  }
  return {
    placed: true,
    state: {
      ...pc,
      stage: 'board',
      selectedPart: null,
      hintSlots: [],
      caseHintTargets: [],
      message: 'Returned to the motherboard bench. You can swap parts before lowering the board.',
    },
  };
}

export function swapCooler(
  pc: PcBuildState,
  board: MotherboardData = DEFAULT_MOTHERBOARD,
): PlaceResult {
  if (pc.caseState.boardStatus !== 'not_placed') {
    return {
      placed: false,
      state: {
        ...pc,
        message: 'Cannot swap the CPU cooler after the board is inside the case.',
      },
    };
  }
  if (!pc.cooler && pc.thermalPaste === 'none') {
    return {
      placed: false,
      state: { ...pc, message: 'No CPU cooler is currently mounted to swap.' },
    };
  }
  const next = withDerivedEvaluation(
    {
      ...pc,
      stage: 'board',
      cooler: false,
      installedCoolerId: null,
      thermalPaste: 'none',
      coolerWarnings: [],
      selectedPart: null,
      hintSlots: [],
      caseHintTargets: [],
      hintedStep: null,
      ok: pc.cooler ? Math.max(0, pc.ok - 1) : pc.ok,
      message: 'Removed the CPU cooler and wiped paste clean. Apply paste and choose a cooler.',
    },
    board,
  );
  return { placed: true, state: next };
}

export function swapGpu(
  pc: PcBuildState,
  board: MotherboardData = DEFAULT_MOTHERBOARD,
): PlaceResult {
  if (pc.caseState.boardStatus !== 'not_placed') {
    return {
      placed: false,
      state: {
        ...pc,
        message: 'Cannot swap the graphics card after the board is inside the case.',
      },
    };
  }
  if (pc.gpuState.status === 'latch_closed' || pc.gpuState.status === 'latch_open') {
    return {
      placed: false,
      state: { ...pc, message: 'No graphics card is currently installed to swap.' },
    };
  }
  const wasSeated = isGpuSeated(pc.gpuState);
  const next = withDerivedEvaluation(
    {
      ...pc,
      stage: 'board',
      gpu: false,
      gpuState: createInitialGpuState(),
      selectedPart: null,
      hintSlots: [],
      caseHintTargets: [],
      hintedStep: null,
      ok: wasSeated ? Math.max(0, pc.ok - 1) : pc.ok,
      message: 'Removed the graphics card and reset the PCIe x16 latch. Open the latch to install another GPU.',
    },
    board,
  );
  return { placed: true, state: next };
}

export function selectPart(pc: PcBuildState, part: PcComponentId | null): PcBuildState {
  const next = pc.selectedPart === part ? null : part;
  let message = pc.message;
  if (next === 'thermal_paste') {
    message =
      'Press and hold on the CPU to dispense a pea-sized dot of thermal paste (or drag/tap to apply).';
  } else if (next === 'm2_screw') {
    message = 'Tap the M.2 standoff (or drag the screw onto it) to place the M.2 screw.';
  } else if (next === 'case_atx_mid' || next === 'case_itx_compact') {
    message = 'Tap the case bench (or drag the case onto it) to place the PC case.';
  } else if (next === 'io_shield') {
    message = 'Tap the rear I/O cutout on the case (or drag onto it) to snap the I/O shield.';
  } else if (next === 'assembled_board') {
    message = 'Tap the motherboard bay (or drag onto the standoffs) to lower the assembled board.';
  } else if (next === 'board_screw') {
    message = 'Tap a motherboard standoff (or drag the screw) to insert a mounting screw.';
  } else if (next === 'psu' || next === 'psu_300w') {
    message = 'Tap the PSU bay at the bottom of the case (or drag the PSU onto it).';
  } else if (next === 'psu_screw') {
    message = 'Tap a PSU mount hole (or drag the screw) to start a PSU screw.';
  } else if (next === 'gpu_bracket_screw') {
    message = 'Tap the rear GPU expansion bracket (or drag the screw) to start the bracket screw.';
  } else if (
    next === 'cable_atx_24' ||
    next === 'cable_eps_8' ||
    next === 'cable_eps_4plus4' ||
    next === 'cable_pcie_8' ||
    next === 'cable_atx12v_4' ||
    next === 'cable_sata'
  ) {
    message = 'Tap a matching PSU port on the power supply first, then tap its header on the board.';
  } else if (next) {
    message = 'Now tap the matching slot on the board, or drag the part onto it.';
  }
  return {
    ...pc,
    selectedPart: next,
    message,
  };
}

export function rotateCpuPart(pc: PcBuildState): PcBuildState {
  if (pc.cpuSocketState === 'cpu_placed' || pc.cpuSocketState === 'locked') {
    return pc;
  }
  const cpuRotation = rotateCpuClockwise(pc.cpuRotation);
  return {
    ...pc,
    cpuRotation,
    message: isCpuAligned(cpuRotation, 0)
      ? 'CPU rotated to 0° — triangle marker aligned with socket.'
      : `CPU rotated to ${cpuRotation}°. Align the corner triangle with the socket.`,
  };
}

export function toggleCpuLever(pc: PcBuildState): PlaceResult {
  const { nextState, error } = transitionCpuSocket(pc.cpuSocketState, {
    type: 'TOGGLE_LEVER',
  });
  if (error) {
    return {
      placed: false,
      state: { ...pc, message: error },
    };
  }

  const locked = isCpuLocked(nextState);
  const message =
    nextState === 'lever_up'
      ? 'Socket lever lifted. Align the AM5 CPU corner triangle and place it in the socket.'
      : nextState === 'lever_down'
        ? 'Socket lever lowered. Lift the lever to install the CPU.'
        : 'CPU locked in the socket. Apply thermal paste, then mount the CPU cooler.';

  const nextPc: PcBuildState = {
    ...pc,
    modeLocked: true,
    cpuSocketState: nextState,
    cpu: locked,
    ok: locked ? pc.ok + 1 : pc.ok,
    message,
  };

  const stepChanged = currentPcHintStep(nextPc) !== pc.hintedStep;
  return {
    placed: true,
    state: stepChanged
      ? { ...nextPc, hintSlots: [], caseHintTargets: [], hintedStep: null }
      : nextPc,
  };
}

export function applyThermalPaste(
  pc: PcBuildState,
  durationMs?: number,
  board: MotherboardData = DEFAULT_MOTHERBOARD,
): PlaceResult {
  const coolerSlot = getSlotBySlotId(board, 'COOLER');
  const thresholds = coolerSlot?.pasteThresholdsMs ?? DEFAULT_PASTE_THRESHOLDS;
  const res = transitionCoolerMount(
    { paste: pc.thermalPaste, mounted: pc.cooler },
    {
      type: 'APPLY_PASTE',
      cpuSocketState: pc.cpuSocketState,
      durationMs,
      thresholds,
    },
  );
  if (res.error) {
    return {
      placed: false,
      state: { ...pc, bad: pc.bad + 1, message: res.error },
    };
  }
  if (res.nextState.paste === 'none') {
    return { placed: false, state: pc };
  }

  const coolerWarnings = res.warnings ?? [];
  const message =
    coolerWarnings.length > 0
      ? `Warning: ${coolerWarnings[0]} You can wipe and reapply, or mount the cooler.`
      : 'Pea-sized thermal paste applied. Next, mount the AM5 CPU cooler.';

  const next = withDerivedWarnings(
    {
      ...pc,
      modeLocked: true,
      thermalPaste: res.nextState.paste,
      coolerWarnings,
      selectedPart: pc.selectedPart === 'thermal_paste' ? null : pc.selectedPart,
      message,
    },
    board,
  );
  return { placed: true, state: next };
}

export function wipeThermalPaste(
  pc: PcBuildState,
  board: MotherboardData = DEFAULT_MOTHERBOARD,
): PlaceResult {
  const res = transitionCoolerMount(
    { paste: pc.thermalPaste, mounted: pc.cooler },
    { type: 'WIPE_PASTE' },
  );
  if (res.error) {
    return {
      placed: false,
      state: { ...pc, message: res.error },
    };
  }
  const next = withDerivedWarnings(
    {
      ...pc,
      thermalPaste: 'none',
      coolerWarnings: res.warnings ?? [],
      message: 'Thermal paste wiped clean. Apply a pea-sized dot before mounting the cooler.',
    },
    board,
  );
  return { placed: true, state: next };
}

export function toggleRamClips(pc: PcBuildState, slotId: RamSlotId): PlaceResult {
  const res = transitionRamSlot(pc.ramSlots[slotId], { type: 'TOGGLE_CLIPS' });
  if (res.error) {
    return {
      placed: false,
      state: { ...pc, message: res.error },
    };
  }
  const nextRamSlots = { ...pc.ramSlots, [slotId]: res.nextState };
  return {
    placed: true,
    state: {
      ...pc,
      modeLocked: true,
      ramSlots: nextRamSlots,
      message:
        res.nextState === 'clips_open'
          ? `RAM slot ${slotId} clips opened. Drop or tap a DDR5 RAM stick here.`
          : `RAM slot ${slotId} clips closed.`,
    },
  };
}

export function seatRamStick(
  pc: PcBuildState,
  slotId: RamSlotId,
  board: MotherboardData = DEFAULT_MOTHERBOARD,
): PlaceResult {
  const res = transitionRamSlot(pc.ramSlots[slotId], { type: 'PRESS_TO_SEAT' });
  if (res.error) {
    return {
      placed: false,
      state: { ...pc, message: res.error },
    };
  }

  const nextRamSlots = { ...pc.ramSlots, [slotId]: res.nextState };
  const nextRam = seatedRamMap(nextRamSlots);
  const dual = checkDualChannelRam(nextRamSlots, board.ramDualChannelSlots);
  const ramWarnings = dual.warning ? [dual.warning] : [];

  const nextState = withDerivedWarnings(
    {
      ...pc,
      modeLocked: true,
      ramSlots: nextRamSlots,
      ram: nextRam,
      ramWarnings,
      ok: pc.ok + 1,
      lastPlacedSlot: slotId,
      lastPlacedTick: pc.lastPlacedTick + 1,
      message: dual.warning
        ? `${PC_SUCCESS_COPY.ram} Warning: ${dual.warning}`
        : seatedRamCount(nextRamSlots) >= 2
          ? 'Dual-channel DDR5 RAM seated in A2 and B2!'
          : `DDR5 RAM seated in ${slotId}. Seat one more stick for dual-channel.`,
    },
    board,
  );

  const stepChanged = currentPcHintStep(nextState) !== pc.hintedStep;
  return {
    placed: true,
    state: stepChanged
      ? { ...nextState, hintSlots: [], caseHintTargets: [], hintedStep: null }
      : nextState,
  };
}

export function removeRamStick(
  pc: PcBuildState,
  slotId: RamSlotId,
  board: MotherboardData = DEFAULT_MOTHERBOARD,
): PlaceResult {
  if (pc.caseState.boardStatus !== 'not_placed') {
    return {
      placed: false,
      state: {
        ...pc,
        message: 'Cannot remove RAM after the board is inside the case.',
      },
    };
  }
  const res = transitionRamSlot(pc.ramSlots[slotId], { type: 'REMOVE_RAM' });
  if (res.error) {
    return {
      placed: false,
      state: { ...pc, message: res.error },
    };
  }

  const wasSeated = pc.ramSlots[slotId] === 'seated';
  const nextRamSlots = { ...pc.ramSlots, [slotId]: res.nextState };
  const nextRam = seatedRamMap(nextRamSlots);
  const dual = checkDualChannelRam(nextRamSlots, board.ramDualChannelSlots);
  const ramWarnings = dual.warning ? [dual.warning] : [];

  const next = withDerivedEvaluation(
    {
      ...pc,
      stage: 'board',
      ramSlots: nextRamSlots,
      ram: nextRam,
      ramWarnings,
      selectedPart: null,
      hintSlots: [],
      caseHintTargets: [],
      hintedStep: null,
      ok: wasSeated ? Math.max(0, pc.ok - 1) : pc.ok,
      message: `Removed DDR5 RAM from slot ${slotId}. Place it in another slot or close the clips.`,
    },
    board,
  );
  return { placed: true, state: next };
}

export function removeM2Screw(pc: PcBuildState): PlaceResult {
  const res = transitionM2Slot(pc.m2State, { type: 'REMOVE_SCREW' });
  if (res.error) {
    return {
      placed: false,
      state: { ...pc, message: res.error },
    };
  }
  return {
    placed: true,
    state: {
      ...pc,
      modeLocked: true,
      m2State: res.nextState,
      message: 'M.2 screw removed and moved to Loose screws. Now insert the NVMe M.2 SSD.',
    },
  };
}

export function pressM2Flat(
  pc: PcBuildState,
  board: MotherboardData = DEFAULT_MOTHERBOARD,
): PlaceResult {
  const res = transitionM2Slot(pc.m2State, { type: 'PRESS_FLAT' });
  if (res.error) {
    return {
      placed: false,
      state: { ...pc, message: res.error },
    };
  }
  const next = withDerivedWarnings(
    {
      ...pc,
      modeLocked: true,
      m2State: res.nextState,
      m2Warnings: res.warnings ?? [],
      lastPlacedSlot: 'M2',
      lastPlacedTick: pc.lastPlacedTick + 1,
      message:
        'M.2 SSD pressed flat. Warning: M.2 SSD is not secured. Place and fasten the M.2 screw.',
    },
    board,
  );
  return { placed: true, state: next };
}

export function placeM2Screw(
  pc: PcBuildState,
  board: MotherboardData = DEFAULT_MOTHERBOARD,
): PlaceResult {
  const res = transitionM2Slot(pc.m2State, { type: 'PLACE_SCREW' });
  if (res.error) {
    return {
      placed: false,
      state: { ...pc, bad: pc.bad + 1, message: res.error },
    };
  }
  const next = withDerivedWarnings(
    {
      ...pc,
      modeLocked: true,
      m2State: res.nextState,
      m2Warnings: res.warnings ?? [],
      selectedPart: pc.selectedPart === 'm2_screw' ? null : pc.selectedPart,
      message: 'M.2 screw placed on the standoff. Press and hold the screw to fasten it.',
    },
    board,
  );
  return { placed: true, state: next };
}

export function fastenM2Screw(
  pc: PcBuildState,
  board: MotherboardData = DEFAULT_MOTHERBOARD,
): PlaceResult {
  const res = transitionM2Slot(pc.m2State, { type: 'FASTEN_SCREW' });
  if (res.error) {
    return {
      placed: false,
      state: { ...pc, message: res.error },
    };
  }
  const nextState = withDerivedWarnings(
    {
      ...pc,
      modeLocked: true,
      m2State: res.nextState,
      m2: isM2Secured(res.nextState),
      m2Warnings: res.warnings ?? [],
      ok: pc.ok + 1,
      lastPlacedSlot: 'M2',
      lastPlacedTick: pc.lastPlacedTick + 1,
      message: PC_SUCCESS_COPY.m2,
    },
    board,
  );

  const stepChanged = currentPcHintStep(nextState) !== pc.hintedStep;
  return {
    placed: true,
    state: stepChanged
      ? { ...nextState, hintSlots: [], caseHintTargets: [], hintedStep: null }
      : nextState,
  };
}

export function toggleGpuLatch(pc: PcBuildState): PlaceResult {
  const res = transitionGpuSlot(pc.gpuState, { type: 'TOGGLE_LATCH' });
  if (res.error) {
    return {
      placed: false,
      state: { ...pc, message: res.error },
    };
  }
  return {
    placed: true,
    state: {
      ...pc,
      modeLocked: true,
      gpuState: res.nextState,
      message:
        res.nextState.status === 'latch_open'
          ? 'PCIe x16 latch opened. Drop or tap the Graphics card into the slot.'
          : 'PCIe x16 latch closed.',
    },
  };
}

export function seatGpuCard(
  pc: PcBuildState,
  board: MotherboardData = DEFAULT_MOTHERBOARD,
): PlaceResult {
  const res = transitionGpuSlot(pc.gpuState, { type: 'PRESS_TO_SEAT' });
  if (res.error) {
    return {
      placed: false,
      state: { ...pc, message: res.error },
    };
  }
  const nextState = withDerivedWarnings(
    {
      ...pc,
      modeLocked: true,
      gpuState: res.nextState,
      gpu: isGpuSeated(res.nextState),
      ok: pc.ok + 1,
      lastPlacedSlot: 'PCIE',
      lastPlacedTick: pc.lastPlacedTick + 1,
      message: PC_SUCCESS_COPY.gpu,
    },
    board,
  );

  const stepChanged = currentPcHintStep(nextState) !== pc.hintedStep;
  return {
    placed: true,
    state: stepChanged
      ? { ...nextState, hintSlots: [], caseHintTargets: [], hintedStep: null }
      : nextState,
  };
}

/** Pure version of "drop a part on a board slot". Returns next state and whether it was accepted. */
export function placePart(
  pc: PcBuildState,
  slotId: PcSlotId,
  draggedPart?: PcComponentId,
  board: MotherboardData = DEFAULT_MOTHERBOARD,
  options?: { hideHints?: boolean },
): PlaceResult {
  const isRamSlot = (RAM_SLOT_IDS as readonly string[]).includes(slotId);

  if (
    !draggedPart &&
    isRamSlot &&
    pc.ramSlots[slotId as RamSlotId] === 'placed_unseated' &&
    (!pc.selectedPart || pc.selectedPart === 'ram' || pc.selectedPart === 'ram_ddr4')
  ) {
    return seatRamStick(pc, slotId as RamSlotId, board);
  }

  if (
    !draggedPart &&
    slotId === 'M2' &&
    pc.m2State.status === 'ssd_angled' &&
    (!pc.selectedPart || pc.selectedPart === 'm2' || pc.selectedPart === 'ssd_sata')
  ) {
    return pressM2Flat(pc, board);
  }

  if (
    !draggedPart &&
    slotId === 'PCIE' &&
    pc.gpuState.status === 'placed_unseated' &&
    (!pc.selectedPart ||
      pc.selectedPart === 'gpu' ||
      pc.selectedPart === 'gpu_capture_x1' ||
      pc.selectedPart === 'gpu_long_x16')
  ) {
    return seatGpuCard(pc, board);
  }

  if (
    !draggedPart &&
    !pc.selectedPart &&
    isRamSlot &&
    pc.ramSlots[slotId as RamSlotId] === 'seated'
  ) {
    return {
      placed: false,
      state: {
        ...pc,
        message: `RAM stick in ${slotId} is seated. Click its clips or use Remove RAM ${slotId} to move it.`,
      },
    };
  }

  const componentId = draggedPart ?? pc.selectedPart;

  if (!componentId) {
    return {
      placed: false,
      state: { ...pc, message: 'Select a part in the tray first, then tap a slot on the board.' },
    };
  }

  const component = getComponentById(componentId);
  const slot = getSlotBySlotId(board, slotId);
  if (!component || !slot) {
    return { placed: false, state: pc };
  }

  if (component.type === 'psu' || slot.accepts === 'psu') {
    return {
      placed: false,
      state: {
        ...pc,
        bad: pc.bad + 1,
        message: 'The power supply installs inside the PC case during the Case stage.',
      },
    };
  }

  if (component.type === 'paste') {
    if (slotId !== 'COOLER' && slotId !== 'CPU') {
      return {
        placed: false,
        state: {
          ...pc,
          bad: pc.bad + 1,
          message: options?.hideHints
            ? 'Not there. That part does not belong in this slot.'
            : 'Not there. Apply thermal paste on top of the locked CPU.',
        },
      };
    }
    return applyThermalPaste(pc, undefined, board);
  }

  if (component.type === 'screw') {
    if (slotId !== 'M2') {
      return {
        placed: false,
        state: {
          ...pc,
          bad: pc.bad + 1,
          message: options?.hideHints
            ? 'Not there. That part does not belong in this slot.'
            : 'Not there. Place the M.2 screw on the M.2 standoff.',
        },
      };
    }
    return placeM2Screw(pc, board);
  }

  if (component.type === 'cooler' && (slotId === 'COOLER' || slotId === 'CPU')) {
    const coolerSlot = getSlotBySlotId(board, 'COOLER') ?? slot;
    const res = transitionCoolerMount(
      { paste: pc.thermalPaste, mounted: pc.cooler },
      {
        type: 'MOUNT_COOLER',
        cpuSocketState: pc.cpuSocketState,
        component,
        slot: coolerSlot,
      },
    );
    if (res.error) {
      return {
        placed: false,
        state: {
          ...pc,
          bad: pc.cooler ? pc.bad : pc.bad + 1,
          message: res.error,
        },
      };
    }

    const coolerWarnings = res.warnings ?? [];
    const nextState = withDerivedWarnings(
      {
        ...pc,
        modeLocked: true,
        cooler: true,
        installedCoolerId: component.id,
        coolerWarnings,
        ok: pc.ok + 1,
        selectedPart: pc.selectedPart === componentId ? null : pc.selectedPart,
        lastPlacedSlot: 'COOLER',
        lastPlacedTick: pc.lastPlacedTick + 1,
        message:
          coolerWarnings.length > 0
            ? `CPU cooler mounted. Warning: ${coolerWarnings[0]}`
            : PC_SUCCESS_COPY.cooler,
      },
      board,
    );

    const stepChanged = currentPcHintStep(nextState) !== pc.hintedStep;
    return {
      placed: true,
      state: stepChanged
        ? { ...nextState, hintSlots: [], caseHintTargets: [], hintedStep: null }
        : nextState,
    };
  }

  if (component.type !== slot.accepts) {
    return {
      placed: false,
      state: {
        ...pc,
        bad: pc.bad + 1,
        message: options?.hideHints
          ? 'Not there. That part does not belong in this slot.'
          : `Not there. ${PC_HINTS[component.type as keyof typeof PC_HINTS] ?? 'Check the matching slot.'}`,
      },
    };
  }

  if (slot.accepts === 'cpu') {
    const res = transitionCpuSocket(pc.cpuSocketState, {
      type: 'DROP_CPU',
      component,
      slot,
      cpuRotation: pc.cpuRotation,
    });
    if (res.error) {
      if (res.alignmentError) {
        return {
          placed: false,
          state: { ...pc, message: res.error },
        };
      }
      const alreadyOccupied =
        pc.cpuSocketState === 'cpu_placed' || pc.cpuSocketState === 'locked';
      return {
        placed: false,
        state: {
          ...pc,
          bad: alreadyOccupied ? pc.bad : pc.bad + 1,
          message: res.error,
        },
      };
    }

    return {
      placed: true,
      state: {
        ...pc,
        modeLocked: true,
        cpuSocketState: res.nextState,
        cpu: isCpuLocked(res.nextState),
        installedCpuId: component.id,
        selectedPart: null,
        lastPlacedSlot: slotId,
        lastPlacedTick: pc.lastPlacedTick + 1,
        message: PC_SUCCESS_COPY.cpu,
      },
    };
  }

  if (isRamSlot) {
    const ramId = slotId as RamSlotId;
    const committed = committedRamCount(pc.ramSlots);
    const res = transitionRamSlot(pc.ramSlots[ramId], {
      type: 'DROP_RAM',
      component,
      slot,
      totalCommittedSticks: committed,
      maxSticks: 2,
    });

    if (res.error) {
      const slotOccupied =
        pc.ramSlots[ramId] === 'placed_unseated' || pc.ramSlots[ramId] === 'seated';
      const exhausted = committed >= 2;
      return {
        placed: false,
        state: {
          ...pc,
          bad: slotOccupied || exhausted ? pc.bad : pc.bad + 1,
          selectedPart: exhausted ? null : pc.selectedPart,
          message: res.error,
        },
      };
    }

    const nextRamSlots = { ...pc.ramSlots, [ramId]: res.nextState };
    const nextCommitted = committedRamCount(nextRamSlots);
    return {
      placed: true,
      state: {
        ...pc,
        modeLocked: true,
        ramSlots: nextRamSlots,
        selectedPart:
          nextCommitted >= 2 && pc.selectedPart === componentId ? null : pc.selectedPart,
        lastPlacedSlot: ramId,
        lastPlacedTick: pc.lastPlacedTick + 1,
        message: `DDR5 RAM placed in ${ramId}. Press the stick down to seat it until the clips click.`,
      },
    };
  }

  if (slot.accepts === 'm2') {
    const res = transitionM2Slot(pc.m2State, {
      type: 'DROP_SSD',
      component,
      slot,
    });
    if (res.error) {
      const occupied =
        pc.m2State.status === 'ssd_angled' ||
        pc.m2State.status === 'ssd_flat' ||
        pc.m2State.status === 'secured';
      return {
        placed: false,
        state: {
          ...pc,
          bad: occupied ? pc.bad : pc.bad + 1,
          message: res.error,
        },
      };
    }

    return {
      placed: true,
      state: {
        ...pc,
        modeLocked: true,
        m2State: res.nextState,
        selectedPart: pc.selectedPart === componentId ? null : pc.selectedPart,
        lastPlacedSlot: 'M2',
        lastPlacedTick: pc.lastPlacedTick + 1,
        message: 'NVMe M.2 SSD inserted at an angle. Press it down flat over the standoff.',
      },
    };
  }

  if (slot.accepts === 'gpu') {
    const res = transitionGpuSlot(pc.gpuState, {
      type: 'DROP_GPU',
      component,
      slot,
    });
    if (res.error) {
      const occupied =
        pc.gpuState.status === 'placed_unseated' ||
        pc.gpuState.status === 'seated' ||
        pc.gpuState.status === 'bracket_secured';
      return {
        placed: false,
        state: {
          ...pc,
          bad: occupied ? pc.bad : pc.bad + 1,
          message: res.error,
        },
      };
    }

    return {
      placed: true,
      state: withDerivedWarnings(
        {
          ...pc,
          modeLocked: true,
          gpuState: res.nextState,
          gpu: isGpuSeated(res.nextState),
          selectedPart: pc.selectedPart === componentId ? null : pc.selectedPart,
          lastPlacedSlot: 'PCIE',
          lastPlacedTick: pc.lastPlacedTick + 1,
          message: 'Graphics card placed in PCIe x16 slot. Press it down to seat until the latch clicks.',
        },
        board,
      ),
    };
  }

  return { placed: false, state: pc };
}

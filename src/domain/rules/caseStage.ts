import {
  DEFAULT_MOTHERBOARD,
  getCaseById,
  getComponentById,
  PC_COMPONENTS,
  type CaseSpec,
  type MotherboardData,
  type PcComponentData,
} from '../../data/pcLabData';
import type {
  CaseId,
  CaseScrewStatus,
  CaseSlotId,
  CaseStageState,
  GpuSlotState,
  PcBuildState,
  PcComponentId,
} from '../../types/streakbyte';
import { unplugAllCables } from './cableConnections';
import { checkCaseFormFactor, evaluateBuild } from './compatibilityEngine';
import { transitionGpuSlot } from './gpuSlot';
import { currentPcHintStep } from './pcBuildHints';
import { withDerivedEvaluation } from './pcBuildScoring';

export interface CaseSubStep {
  id: string;
  label: string;
  done: boolean;
}

export function createScrewsMap(ids: readonly string[]): Record<string, CaseScrewStatus> {
  const map: Record<string, CaseScrewStatus> = {};
  for (const id of ids) {
    map[id] = 'tray';
  }
  return map;
}

export function createInitialCaseState(): CaseStageState {
  return {
    selectedCaseId: null,
    ioShieldInstalled: false,
    ioShieldSkippedInSandbox: false,
    boardStatus: 'not_placed',
    boardScrews: {},
    psuStatus: 'not_placed',
    installedPsuId: null,
    psuScrews: {},
    gpuBracketScrew: {},
  };
}

export function countScrewsByStatus(
  screwMap: Record<string, CaseScrewStatus>,
  status: CaseScrewStatus,
): number {
  return Object.values(screwMap).filter((v) => v === status).length;
}

export function allScrewsFastened(screwMap: Record<string, CaseScrewStatus>): boolean {
  const vals = Object.values(screwMap);
  return vals.length > 0 && vals.every((v) => v === 'fastened');
}

/** Verifies every case screw is in exactly one state ('tray' | 'placed' | 'fastened') matching JSON counts. */
export function assertScrewSingleLocationInvariant(
  caseState: CaseStageState,
  pcCase: CaseSpec,
): boolean {
  const boardIds = pcCase.motherboardBay.standoffs
    .slice(0, pcCase.boardScrewCount)
    .map((s) => s.id);
  const psuIds = pcCase.psuBay.screws.slice(0, pcCase.psuScrewCount).map((s) => s.id);
  const gpuIds = pcCase.gpuBracket.screws
    .slice(0, pcCase.gpuBracketScrewCount)
    .map((s) => s.id);

  const checkGroup = (expectedIds: string[], actual: Record<string, CaseScrewStatus>) => {
    const keys = Object.keys(actual);
    if (keys.length !== expectedIds.length) return false;
    return expectedIds.every((id) => {
      const s = actual[id];
      return s === 'tray' || s === 'placed' || s === 'fastened';
    });
  };

  return (
    checkGroup(boardIds, caseState.boardScrews) &&
    checkGroup(psuIds, caseState.psuScrews) &&
    checkGroup(gpuIds, caseState.gpuBracketScrew)
  );
}

export function getCaseSubSteps(
  caseState: CaseStageState,
  gpuState: GpuSlotState,
): {
  boardMount: CaseSubStep[];
  psu: CaseSubStep[];
  gpuBracket: CaseSubStep[];
} {
  const boardScrewsDone = allScrewsFastened(caseState.boardScrews);
  const psuScrewsDone = allScrewsFastened(caseState.psuScrews);
  const gpuScrewPlacedOrDone = Object.values(caseState.gpuBracketScrew).some(
    (s) => s === 'placed' || s === 'fastened',
  );
  return {
    boardMount: [
      {
        id: 'lower_board',
        label: 'Seat board',
        done: caseState.boardStatus === 'board_placed' || caseState.boardStatus === 'board_secured',
      },
      {
        id: 'fasten_board_screws',
        label: 'Fasten screws',
        done: boardScrewsDone,
      },
    ],
    psu: [
      {
        id: 'place_psu',
        label: 'Mount PSU',
        done: caseState.psuStatus === 'psu_placed' || caseState.psuStatus === 'psu_secured',
      },
      {
        id: 'fasten_psu_screws',
        label: 'Fasten screws',
        done: psuScrewsDone,
      },
    ],
    gpuBracket: [
      {
        id: 'place_gpu_screw',
        label: 'Insert screw',
        done: gpuScrewPlacedOrDone,
      },
      {
        id: 'fasten_gpu_screw',
        label: 'Fasten bracket',
        done: gpuState.bracketSecured,
      },
    ],
  };
}

export interface CaseActionResult {
  state: PcBuildState;
  placed: boolean;
}

function clearStepHintIfChanged(prevStep: PcBuildState['hintedStep'], next: PcBuildState): PcBuildState {
  const stepChanged = currentPcHintStep(next) !== prevStep;
  return stepChanged ? { ...next, hintSlots: [], caseHintTargets: [], hintedStep: null } : next;
}

export function selectCase(
  pc: PcBuildState,
  caseId: CaseId,
  board: MotherboardData = DEFAULT_MOTHERBOARD,
  components: readonly PcComponentData[] = PC_COMPONENTS,
): CaseActionResult {
  const pcCase = getCaseById(caseId);
  if (!pcCase) return { placed: false, state: pc };

  if (
    pc.caseState.boardStatus !== 'not_placed' ||
    pc.caseState.ioShieldInstalled ||
    pc.caseState.psuStatus !== 'not_placed'
  ) {
    return {
      placed: false,
      state: {
        ...pc,
        message: 'You already started installing parts in the selected case.',
      },
    };
  }

  const formCheck = checkCaseFormFactor(board, pcCase);
  if (formCheck) {
    return {
      placed: false,
      state: {
        ...pc,
        bad: pc.bad + 1,
        selectedPart: pc.selectedPart === caseId ? null : pc.selectedPart,
        message: formCheck.explanation,
      },
    };
  }

  const nextCaseState: CaseStageState = {
    ...createInitialCaseState(),
    selectedCaseId: pcCase.id,
    boardScrews: createScrewsMap(
      pcCase.motherboardBay.standoffs.slice(0, pcCase.boardScrewCount).map((s) => s.id),
    ),
    psuScrews: createScrewsMap(
      pcCase.psuBay.screws.slice(0, pcCase.psuScrewCount).map((s) => s.id),
    ),
    gpuBracketScrew: createScrewsMap(
      pcCase.gpuBracket.screws.slice(0, pcCase.gpuBracketScrewCount).map((s) => s.id),
    ),
  };

  const nextState = withDerivedEvaluation(
    {
      ...pc,
      caseState: nextCaseState,
      ok: pc.ok,
      selectedPart: null,
      lastPlacedSlot: 'CASE_BAY',
      lastPlacedTick: pc.lastPlacedTick + 1,
      message: `${pcCase.name} placed on the bench. Fit the Rear I/O shield into the case cutout next.`,
    },
    board,
    components,
  );

  const clearanceMsgs = nextState.buildErrors.join(' ');
  const finalState = clearanceMsgs
    ? {
        ...nextState,
        message: `${pcCase.name} selected, but clearance issue detected: ${clearanceMsgs}`,
      }
    : nextState;

  return {
    placed: true,
    state: clearStepHintIfChanged(pc.hintedStep, finalState),
  };
}

export function installIoShield(
  pc: PcBuildState,
  board: MotherboardData = DEFAULT_MOTHERBOARD,
  components: readonly PcComponentData[] = PC_COMPONENTS,
): CaseActionResult {
  if (!pc.caseState.selectedCaseId) {
    return {
      placed: false,
      state: { ...pc, bad: pc.bad + 1, message: 'Choose a PC case first.' },
    };
  }
  if (pc.caseState.ioShieldInstalled) {
    return {
      placed: false,
      state: { ...pc, message: 'The rear I/O shield is already installed.' },
    };
  }
  if (pc.caseState.boardStatus !== 'not_placed') {
    return {
      placed: false,
      state: {
        ...pc,
        bad: pc.bad + 1,
        message: 'Cannot snap the I/O shield from the inside once the motherboard is mounted.',
      },
    };
  }

  const nextState = withDerivedEvaluation(
    {
      ...pc,
      caseState: {
        ...pc.caseState,
        ioShieldInstalled: true,
        ioShieldSkippedInSandbox: false,
      },
      ok: pc.ok + 1,
      selectedPart: pc.selectedPart === 'io_shield' ? null : pc.selectedPart,
      lastPlacedSlot: 'IO_CUTOUT',
      lastPlacedTick: pc.lastPlacedTick + 1,
      message:
        'Rear I/O shield snapped into the cutout. Now lower the assembled motherboard onto the standoffs.',
    },
    board,
    components,
  );

  return {
    placed: true,
    state: clearStepHintIfChanged(pc.hintedStep, nextState),
  };
}


export function lowerBoard(
  pc: PcBuildState,
  board: MotherboardData = DEFAULT_MOTHERBOARD,
  components: readonly PcComponentData[] = PC_COMPONENTS,
): CaseActionResult {
  const pcCase = pc.caseState.selectedCaseId ? getCaseById(pc.caseState.selectedCaseId) : undefined;
  if (!pcCase) {
    return {
      placed: false,
      state: { ...pc, bad: pc.bad + 1, message: 'Choose a PC case first.' },
    };
  }
  if (pc.caseState.boardStatus !== 'not_placed') {
    return {
      placed: false,
      state: { ...pc, message: 'The motherboard is already lowered onto the standoffs.' },
    };
  }

  const evalBeforeLower = evaluateBuild(pc, board, components, pcCase);
  const coolerErr = evalBeforeLower.errors.find((e) => e.id === 'case-cooler-height');
  const gpuErr = evalBeforeLower.errors.find((e) => e.id === 'case-gpu-length');
  const clearanceErrs = [coolerErr, gpuErr].filter((e): e is NonNullable<typeof e> => Boolean(e));

  if (pc.buildMode === 'guided') {
    if (clearanceErrs.length > 0) {
      const swapParts: string[] = [];
      if (coolerErr) swapParts.push('CPU cooler');
      if (gpuErr) swapParts.push('graphics card');
      const swapHint = `Return to the board stage to swap the ${swapParts.join(' and ')}.`;
      return {
        placed: false,
        state: {
          ...pc,
          bad: pc.bad + 1,
          buildErrors: evalBeforeLower.errors.map((e) => e.explanation),
          buildWarnings: evalBeforeLower.warnings.map((w) => w.explanation),
          message: `${clearanceErrs.map((e) => e.explanation).join(' ')} ${swapHint}`,
        },
      };
    }
    if (!pc.caseState.ioShieldInstalled) {
      return {
        placed: false,
        state: {
          ...pc,
          bad: pc.bad + 1,
          message: 'Fit the I/O shield into the case rear cutout first.',
        },
      };
    }
  }

  const skippedShield = !pc.caseState.ioShieldInstalled;
  const nextCaseState: CaseStageState = {
    ...pc.caseState,
    boardStatus: 'board_placed',
    ioShieldSkippedInSandbox: skippedShield,
  };

  const nextState = withDerivedEvaluation(
    {
      ...pc,
      caseState: nextCaseState,
      selectedPart: pc.selectedPart === 'assembled_board' ? null : pc.selectedPart,
      lastPlacedSlot: 'BOARD_BAY',
      lastPlacedTick: pc.lastPlacedTick + 1,
      message: skippedShield
        ? "Board lowered onto standoffs. Warning: I/O shield missing: the rear ports won't fit flush. Fasten the motherboard screws."
        : clearanceErrs.length > 0
          ? `Board lowered with clearance issue(s) recorded: ${clearanceErrs.map((e) => e.explanation).join(' ')} Fasten the motherboard screws.`
          : 'Motherboard aligned on the standoffs. Place and fasten all 4 motherboard screws.',
    },
    board,
    components,
  );

  return {
    placed: true,
    state: clearStepHintIfChanged(pc.hintedStep, nextState),
  };
}


export function placeBoardScrew(
  pc: PcBuildState,
  screwId?: string,
): CaseActionResult {
  if (pc.caseState.boardStatus !== 'board_placed') {
    return {
      placed: false,
      state: {
        ...pc,
        bad: pc.bad + 1,
        message:
          pc.caseState.boardStatus === 'not_placed'
            ? 'Lower the motherboard onto the standoffs before inserting motherboard screws.'
            : 'All motherboard screws are already fastened.',
      },
    };
  }

  const targetId =
    screwId && pc.caseState.boardScrews[screwId] === 'tray'
      ? screwId
      : Object.keys(pc.caseState.boardScrews).find((id) => pc.caseState.boardScrews[id] === 'tray');

  if (!targetId) {
    return {
      placed: false,
      state: {
        ...pc,
        message: 'No unplaced motherboard screws remain in Loose screws. Hold placed screws to fasten them.',
      },
    };
  }

  const nextScrews: Record<string, CaseScrewStatus> = {
    ...pc.caseState.boardScrews,
    [targetId]: 'placed',
  };
  return {
    placed: true,
    state: {
      ...pc,
      caseState: { ...pc.caseState, boardScrews: nextScrews },
      selectedPart: pc.selectedPart === 'board_screw' ? null : pc.selectedPart,
      message: `Motherboard screw started at standoff (${countScrewsByStatus(nextScrews, 'placed')} waiting to fasten). Press and hold the screw to tighten.`,
    },
  };
}

export function fastenBoardScrew(
  pc: PcBuildState,
  screwId?: string,
  board: MotherboardData = DEFAULT_MOTHERBOARD,
  components: readonly PcComponentData[] = PC_COMPONENTS,
): CaseActionResult {
  if (pc.caseState.boardStatus !== 'board_placed') {
    return {
      placed: false,
      state: { ...pc, message: 'No unfastened motherboard screws right now.' },
    };
  }
  const targetId =
    screwId && pc.caseState.boardScrews[screwId] === 'placed'
      ? screwId
      : Object.keys(pc.caseState.boardScrews).find(
          (id) => pc.caseState.boardScrews[id] === 'placed',
        );
  if (!targetId) {
    return {
      placed: false,
      state: {
        ...pc,
        message: 'Place a Motherboard screw from Loose screws onto this standoff first.',
      },
    };
  }

  const nextScrews: Record<string, CaseScrewStatus> = {
    ...pc.caseState.boardScrews,
    [targetId]: 'fastened',
  };
  const allDone = allScrewsFastened(nextScrews);
  const remaining = countScrewsByStatus(nextScrews, 'tray') + countScrewsByStatus(nextScrews, 'placed');

  const nextState = withDerivedEvaluation(
    {
      ...pc,
      caseState: {
        ...pc.caseState,
        boardScrews: nextScrews,
        boardStatus: allDone ? 'board_secured' : 'board_placed',
      },
      ok: allDone ? pc.ok + 1 : pc.ok,
      lastPlacedSlot: 'BOARD_BAY',
      lastPlacedTick: pc.lastPlacedTick + 1,
      message: allDone
        ? 'Motherboard secured to all 4 standoffs! Now install the PSU and secure the GPU bracket.'
        : `Motherboard screw fastened (${remaining} remaining).`,
    },
    board,
    components,
  );

  return {
    placed: true,
    state: clearStepHintIfChanged(pc.hintedStep, nextState),
  };
}


export function placeCasePsu(
  pc: PcBuildState,
  psuId: PcComponentId,
  board: MotherboardData = DEFAULT_MOTHERBOARD,
  components: readonly PcComponentData[] = PC_COMPONENTS,
): CaseActionResult {
  const pcCase = pc.caseState.selectedCaseId ? getCaseById(pc.caseState.selectedCaseId) : undefined;
  if (!pcCase) {
    return {
      placed: false,
      state: { ...pc, bad: pc.bad + 1, message: 'Choose a PC case first.' },
    };
  }
  if (pc.caseState.psuStatus !== 'not_placed') {
    return {
      placed: false,
      state: { ...pc, message: 'A power supply is already placed in the PSU bay.' },
    };
  }

  const component = getComponentById(psuId);
  if (!component || component.type !== 'psu') {
    return {
      placed: false,
      state: { ...pc, bad: pc.bad + 1, message: 'Only a power supply fits in the PSU bay.' },
    };
  }

  const candidateState: PcBuildState = {
    ...pc,
    caseState: { ...pc.caseState, installedPsuId: psuId },
  };
  const evaluation = evaluateBuild(candidateState, board, components, pcCase);
  const wattageError = evaluation.errors.find((e) => e.id === 'psu-wattage-insufficient');

  if (wattageError && pc.buildMode === 'guided') {
    return {
      placed: false,
      state: {
        ...pc,
        bad: pc.bad + 1,
        message: wattageError.explanation,
      },
    };
  }

  const nextState = withDerivedEvaluation(
    {
      ...candidateState,
      caseState: {
        ...candidateState.caseState,
        psuStatus: 'psu_placed',
      },
      selectedPart: pc.selectedPart === psuId ? null : pc.selectedPart,
      lastPlacedSlot: 'PSU_BAY',
      lastPlacedTick: pc.lastPlacedTick + 1,
      message: wattageError
        ? `PSU placed in the bay. Error recorded: ${wattageError.explanation} Place and fasten the PSU screws.`
        : `${component.name} placed in the PSU bay. Place and fasten the 2 PSU screws.`,
    },
    board,
    components,
  );

  return {
    placed: true,
    state: clearStepHintIfChanged(pc.hintedStep, nextState),
  };
}


export function placePsuScrew(
  pc: PcBuildState,
  screwId?: string,
): CaseActionResult {
  if (pc.caseState.psuStatus !== 'psu_placed') {
    return {
      placed: false,
      state: {
        ...pc,
        bad: pc.bad + 1,
        message:
          pc.caseState.psuStatus === 'not_placed'
            ? 'Mount the PSU into the PSU bay before inserting PSU screws.'
            : 'All PSU screws are already fastened.',
      },
    };
  }

  const targetId =
    screwId && pc.caseState.psuScrews[screwId] === 'tray'
      ? screwId
      : Object.keys(pc.caseState.psuScrews).find((id) => pc.caseState.psuScrews[id] === 'tray');

  if (!targetId) {
    return {
      placed: false,
      state: { ...pc, message: 'No unplaced PSU screws remain. Hold placed screws to fasten them.' },
    };
  }

  const nextScrews: Record<string, CaseScrewStatus> = {
    ...pc.caseState.psuScrews,
    [targetId]: 'placed',
  };
  return {
    placed: true,
    state: {
      ...pc,
      caseState: { ...pc.caseState, psuScrews: nextScrews },
      selectedPart: pc.selectedPart === 'psu_screw' ? null : pc.selectedPart,
      message: 'PSU screw inserted at the rear mount. Press and hold to fasten it.',
    },
  };
}

export function fastenPsuScrew(
  pc: PcBuildState,
  screwId?: string,
  board: MotherboardData = DEFAULT_MOTHERBOARD,
  components: readonly PcComponentData[] = PC_COMPONENTS,
): CaseActionResult {
  if (pc.caseState.psuStatus !== 'psu_placed') {
    return {
      placed: false,
      state: { ...pc, message: 'No unfastened PSU screws right now.' },
    };
  }
  const targetId =
    screwId && pc.caseState.psuScrews[screwId] === 'placed'
      ? screwId
      : Object.keys(pc.caseState.psuScrews).find((id) => pc.caseState.psuScrews[id] === 'placed');
  if (!targetId) {
    return {
      placed: false,
      state: { ...pc, message: 'Place a PSU screw from Loose screws onto the PSU mount first.' },
    };
  }

  const nextScrews: Record<string, CaseScrewStatus> = {
    ...pc.caseState.psuScrews,
    [targetId]: 'fastened',
  };
  const allDone = allScrewsFastened(nextScrews);

  const nextState = withDerivedEvaluation(
    {
      ...pc,
      caseState: {
        ...pc.caseState,
        psuScrews: nextScrews,
        psuStatus: allDone ? 'psu_secured' : 'psu_placed',
      },
      psu: allDone,
      ok: allDone ? pc.ok + 1 : pc.ok,
      lastPlacedSlot: 'PSU_BAY',
      lastPlacedTick: pc.lastPlacedTick + 1,
      message: allDone
        ? 'PSU mounted and secured to the case!'
        : 'PSU screw fastened (1 remaining).',
    },
    board,
    components,
  );

  return {
    placed: true,
    state: clearStepHintIfChanged(pc.hintedStep, nextState),
  };
}


export function placeGpuBracketScrew(
  pc: PcBuildState,
  screwId?: string,
): CaseActionResult {
  if (!pc.caseState.selectedCaseId || pc.caseState.boardStatus !== 'board_secured') {
    return {
      placed: false,
      state: {
        ...pc,
        bad: pc.bad + 1,
        message: 'Mount and screw down the motherboard in the case before fastening the GPU rear bracket.',
      },
    };
  }

  const targetId =
    screwId && pc.caseState.gpuBracketScrew[screwId] === 'tray'
      ? screwId
      : Object.keys(pc.caseState.gpuBracketScrew).find(
          (id) => pc.caseState.gpuBracketScrew[id] === 'tray',
        );

  if (!targetId) {
    return {
      placed: false,
      state: {
        ...pc,
        message: pc.gpuState.bracketSecured
          ? 'GPU rear bracket is already secured.'
          : 'Press and hold the GPU bracket screw to fasten it.',
      },
    };
  }

  return {
    placed: true,
    state: {
      ...pc,
      caseState: {
        ...pc.caseState,
        gpuBracketScrew: { ...pc.caseState.gpuBracketScrew, [targetId]: 'placed' },
      },
      selectedPart: pc.selectedPart === 'gpu_bracket_screw' ? null : pc.selectedPart,
      message: 'GPU bracket screw started in the expansion slot. Press and hold to fasten.',
    },
  };
}

export function fastenGpuBracketScrew(
  pc: PcBuildState,
  screwId?: string,
  board: MotherboardData = DEFAULT_MOTHERBOARD,
  components: readonly PcComponentData[] = PC_COMPONENTS,
): CaseActionResult {
  if (pc.gpuState.bracketSecured) {
    return {
      placed: false,
      state: { ...pc, message: 'GPU rear bracket is already secured.' },
    };
  }
  const targetId =
    screwId && pc.caseState.gpuBracketScrew[screwId] === 'placed'
      ? screwId
      : Object.keys(pc.caseState.gpuBracketScrew).find(
          (id) => pc.caseState.gpuBracketScrew[id] === 'placed',
        );
  if (!targetId) {
    return {
      placed: false,
      state: {
        ...pc,
        message: 'Place the GPU bracket screw from Loose screws onto the GPU rear bracket first.',
      },
    };
  }

  const res = transitionGpuSlot(pc.gpuState, { type: 'SECURE_BRACKET' });
  if (res.error) {
    return {
      placed: false,
      state: { ...pc, message: res.error },
    };
  }

  const nextState = withDerivedEvaluation(
    {
      ...pc,
      gpuState: res.nextState,
      caseState: {
        ...pc.caseState,
        gpuBracketScrew: { ...pc.caseState.gpuBracketScrew, [targetId]: 'fastened' },
      },
      ok: pc.ok + 1,
      lastPlacedSlot: 'GPU_BRACKET',
      lastPlacedTick: pc.lastPlacedTick + 1,
      message: 'GPU rear bracket fastened to the case!',
    },
    board,
    components,
  );

  return {
    placed: true,
    state: clearStepHintIfChanged(pc.hintedStep, { ...nextState, bootResult: null }),
  };
}

/**
 * Unplugs all power cables and returns PSU screws to Loose screws so a user can swap out an
 * undersized PSU cleanly.
 */
export function swapCasePsu(
  pc: PcBuildState,
  board: MotherboardData = DEFAULT_MOTHERBOARD,
  components: readonly PcComponentData[] = PC_COMPONENTS,
): CaseActionResult {
  if (pc.caseState.psuStatus === 'not_placed') {
    return {
      placed: false,
      state: { ...pc, message: 'No PSU is currently installed in the bay.' },
    };
  }

  const resetScrews: Record<string, CaseScrewStatus> = {};
  for (const id of Object.keys(pc.caseState.psuScrews)) {
    resetScrews[id] = 'tray';
  }
  const wasSecured = pc.caseState.psuStatus === 'psu_secured';
  let nextOk = pc.ok;
  if (wasSecured) nextOk = Math.max(0, nextOk - 1);
  if (pc.cablesStepCompleted) nextOk = Math.max(0, nextOk - 1);

  const nextState = withDerivedEvaluation(
    {
      ...pc,
      cables: unplugAllCables(),
      cablesStepCompleted: false,
      psu: false,
      bootResult: null,
      ok: nextOk,
      caseState: {
        ...pc.caseState,
        psuStatus: 'not_placed',
        installedPsuId: null,
        psuScrews: resetScrews,
      },
      caseHintTargets: ['PSU_BAY'],
      hintTick: pc.hintTick + 1,
      message: 'Removed PSU and unplugged cables. Install the 650W Modular PSU in the PSU bay.',
    },
    board,
    components,
  );

  return { placed: true, state: nextState };
}

/** Unified pure drop / tap-to-place dispatcher for all Case-stage targets. */
export function placeCasePart(
  pc: PcBuildState,
  slotId: CaseSlotId,
  draggedPart?: PcComponentId,
  board: MotherboardData = DEFAULT_MOTHERBOARD,
  components: readonly PcComponentData[] = PC_COMPONENTS,
  options?: { hideHints?: boolean },
): CaseActionResult {
  const partId = draggedPart ?? pc.selectedPart;
  if (!partId) {
    return {
      placed: false,
      state: {
        ...pc,
        message: 'Select a case or part in the tray first, then tap its bay inside the case.',
      },
    };
  }

  if (slotId === 'CASE_BAY') {
    if (partId === 'case_atx_mid' || partId === 'case_itx_compact') {
      return selectCase(pc, partId, board, components);
    }
    return {
      placed: false,
      state: {
        ...pc,
        bad: pc.bad + 1,
        message: 'Choose a compatible PC case first before placing internal components.',
      },
    };
  }

  if (!pc.caseState.selectedCaseId) {
    return {
      placed: false,
      state: { ...pc, bad: pc.bad + 1, message: 'Choose a PC case first.' },
    };
  }

  const wrongBayMsg = 'Not there. That part does not belong in this bay.';

  if (slotId === 'IO_CUTOUT') {
    if (partId === 'io_shield') {
      return installIoShield(pc, board, components);
    }
    return {
      placed: false,
      state: {
        ...pc,
        bad: pc.bad + 1,
        message: options?.hideHints
          ? wrongBayMsg
          : 'Not there. Only the Rear I/O shield fits in the rear cutout.',
      },
    };
  }

  if (slotId === 'BOARD_BAY') {
    if (partId === 'assembled_board') {
      return lowerBoard(pc, board, components);
    }
    if (partId === 'board_screw') {
      return placeBoardScrew(pc);
    }
    return {
      placed: false,
      state: {
        ...pc,
        bad: pc.bad + 1,
        message: options?.hideHints
          ? wrongBayMsg
          : 'Not there. Seat the Assembled AM5 board or insert Motherboard screws into the standoffs.',
      },
    };
  }

  if (slotId === 'PSU_BAY') {
    if (partId === 'psu' || partId === 'psu_300w') {
      return placeCasePsu(pc, partId, board, components);
    }
    if (partId === 'psu_screw') {
      return placePsuScrew(pc);
    }
    return {
      placed: false,
      state: {
        ...pc,
        bad: pc.bad + 1,
        message: options?.hideHints
          ? wrongBayMsg
          : 'Not there. Mount a power supply or insert PSU screws in the PSU bay.',
      },
    };
  }

  if (slotId === 'GPU_BRACKET') {
    if (partId === 'gpu_bracket_screw') {
      return placeGpuBracketScrew(pc);
    }
    return {
      placed: false,
      state: {
        ...pc,
        bad: pc.bad + 1,
        message: options?.hideHints
          ? wrongBayMsg
          : 'Not there. Fasten the GPU bracket screw on the rear expansion bracket.',
      },
    };
  }

  return { placed: false, state: pc };
}

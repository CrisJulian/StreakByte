import {
  BOOT_CONFIG,
  DEFAULT_MOTHERBOARD,
  getCaseById,
  getComponentById,
  PC_CABLES,
  PC_COMPONENTS,
  type BootConfigData,
  type MotherboardData,
  type PcComponentData,
} from '../../data/pcLabData';
import type {
  BootResult,
  BootStageId,
  BootStageResult,
  CaseScrewStatus,
  DiagnosticLedId,
  PcBuildState,
} from '../../types/streakbyte';
import {
  areRequiredCablesConnected,
  isConnectorFullyConnected,
  unplugAllCables,
} from './cableConnections';
import { evaluateBuild, type BuildEvaluationResult } from './compatibilityEngine';
import { swapCasePsu } from './caseStage';
import { isCpuAligned } from './cpuSocket';
import { checkDualChannelRam, seatedRamCount } from './ramSlot';

export function computeCpuTempC(
  pc: PcBuildState,
  components: readonly PcComponentData[] = PC_COMPONENTS,
  config: BootConfigData = BOOT_CONFIG,
): number {
  const cpuComp = pc.installedCpuId
    ? components.find((c) => c.id === pc.installedCpuId)
    : components.find((c) => c.type === 'cpu' && !c.isDecoy);
  const cpuTdp = cpuComp?.powerDrawW ?? 65;
  const pasteBonus = config.pasteTempBonusC[pc.thermalPaste] ?? 0;
  return Math.round(
    config.ambientTempC +
      config.baseCpuIdleOffsetC +
      cpuTdp * config.tdpTempFactor +
      pasteBonus,
  );
}

export function computeBootHealthScore(
  stages: readonly BootStageResult[],
  pc: PcBuildState,
  config: BootConfigData = BOOT_CONFIG,
): number {
  if (stages.some((s) => s.status === 'fail')) return 0;

  let score = config.healthBaseScore;
  const dual = checkDualChannelRam(pc.ramSlots);
  if (dual.warning || seatedRamCount(pc.ramSlots) === 1) {
    score -= config.healthPenalties.singleChannelRam;
  }
  if (pc.m2State.status === 'ssd_flat' || pc.m2State.status === 'ssd_angled') {
    score -= config.healthPenalties.unsecuredM2;
  }
  if (
    (pc.caseState.boardStatus !== 'not_placed' || pc.caseState.ioShieldSkippedInSandbox) &&
    !pc.caseState.ioShieldInstalled
  ) {
    score -= config.healthPenalties.missingIoShield;
  }
  if (pc.thermalPaste === 'too_little') {
    score -= config.healthPenalties.pasteTooLittle;
  } else if (pc.thermalPaste === 'none') {
    score -= config.healthPenalties.pasteNone;
  } else if (pc.thermalPaste === 'too_much') {
    score -= config.healthPenalties.pasteTooMuch;
  }
  const hasHalfCable = PC_CABLES.some((c) => pc.cables[c.id]?.status === 'psu_connected');
  if (hasHalfCable) {
    score -= config.healthPenalties.halfConnectedCable;
  }
  return Math.max(0, Math.min(100, score));
}

export interface BootSequenceData {
  board?: MotherboardData;
  components?: readonly PcComponentData[];
  config?: BootConfigData;
}

/**
 * Pure 7-stage hardware POST sequence matching real motherboard boot checks in order:
 * Power -> CPU -> Memory -> Graphics -> Storage -> Thermals -> Power Budget.
 */
export function bootSequence(
  pc: PcBuildState,
  evalResult: BuildEvaluationResult,
  data: BootSequenceData = {},
): BootResult {
  const components = data.components ?? PC_COMPONENTS;
  const config = data.config ?? BOOT_CONFIG;
  const stages: BootStageResult[] = [];
  const warnings: string[] = [];

  const halfConnectedCables = PC_CABLES.filter(
    (c) => pc.cables[c.id]?.status === 'psu_connected',
  );
  const cpuTempC = computeCpuTempC(pc, components, config);

  const pushSummary = () => ({
    cpu: pc.installedCpuId
      ? `${getComponentById(pc.installedCpuId)?.name ?? 'AM5 CPU'} @ ${cpuTempC}°C`
      : 'No CPU',
    memory:
      seatedRamCount(pc.ramSlots) >= 2
        ? checkDualChannelRam(pc.ramSlots).isDualChannel
          ? 'Dual-channel DDR5 (A2 + B2)'
          : 'Single-channel DDR5 (mispaired)'
        : `${seatedRamCount(pc.ramSlots)} stick DDR5 (single channel)`,
    storage:
      pc.m2State.status === 'secured'
        ? 'NVMe M.2 2280 (secured)'
        : pc.m2State.status === 'ssd_flat' || pc.m2State.status === 'ssd_angled'
          ? 'NVMe M.2 2280 (unsecured)'
          : 'None',
    gpu: pc.gpuState.installedGpuId
      ? getComponentById(pc.gpuState.installedGpuId)?.name ?? 'PCIe x16 GPU'
      : 'None',
  });

  const makeFailure = (
    failedStage: BootStageId,
    diagnosticLed?: DiagnosticLedId,
  ): BootResult => ({
    stages,
    outcome: 'no_post',
    failedStage,
    diagnosticLed,
    cpuTempC,
    healthScore: 0,
    warnings,
    summaryLines: pushSummary(),
  });

  // 1. Power check (PSU secured + 24-pin ATX & 8-pin EPS connected)
  const has24Pin = isConnectorFullyConnected(pc.cables, '24-pin ATX');
  const hasEps = isConnectorFullyConnected(pc.cables, '8-pin EPS');
  if (pc.caseState.psuStatus !== 'psu_secured' || !has24Pin || !hasEps) {
    const reasons: string[] = [];
    if (pc.caseState.psuStatus !== 'psu_secured') reasons.push('PSU not mounted and screwed in');
    if (!has24Pin) reasons.push('24-pin ATX cable not fully connected');
    if (!hasEps) reasons.push('CPU EPS 8-pin cable not fully connected');
    stages.push({
      id: 'power',
      label: 'Standby Power',
      status: 'fail',
      explanation: `No power / no lights: ${reasons.join('; ')}.`,
    });
    return makeFailure('power', undefined);
  }
  if (halfConnectedCables.length > 0) {
    const msg = `${halfConnectedCables.map((c) => c.name).join(', ')}: cable not connected at the header.`;
    stages.push({ id: 'power', label: 'Standby Power', status: 'warning', explanation: msg });
    warnings.push(msg);
  } else {
    stages.push({
      id: 'power',
      label: 'Standby Power',
      status: 'ok',
      explanation: '24-pin ATX and CPU 8-pin EPS rails stabilized.',
    });
  }

  // 2. CPU check
  if (!pc.cpu || !isCpuAligned(pc.cpuRotation, 0)) {
    stages.push({
      id: 'cpu',
      label: 'CPU Init',
      status: 'fail',
      explanation: 'CPU fault: processor is not aligned and locked in the AM5 socket.',
    });
    return makeFailure('cpu', 'CPU');
  }
  stages.push({
    id: 'cpu',
    label: 'CPU Init',
    status: 'ok',
    explanation: 'AM5 processor detected and locked cleanly.',
  });

  // 3. Memory check
  const ramSeated = seatedRamCount(pc.ramSlots);
  if (ramSeated < 1) {
    stages.push({
      id: 'memory',
      label: 'DRAM Training',
      status: 'fail',
      explanation: 'Memory fault: no DDR5 RAM sticks are fully seated.',
    });
    return makeFailure('memory', 'DRAM');
  }
  const dual = checkDualChannelRam(pc.ramSlots);
  if (ramSeated === 1 || dual.warning) {
    const memWarn =
      'Running single channel, reduced memory bandwidth — seat paired DDR5 sticks in A2 and B2.';
    stages.push({ id: 'memory', label: 'DRAM Training', status: 'warning', explanation: memWarn });
    warnings.push(memWarn);
  } else {
    stages.push({
      id: 'memory',
      label: 'DRAM Training',
      status: 'ok',
      explanation: 'Dual-channel DDR5 training passed (A2 + B2).',
    });
  }

  // 4. Graphics check (GPU seated + PCIe power connected)
  const hasPcieCable = isConnectorFullyConnected(pc.cables, '8-pin PCIe');
  if (!pc.gpu || !hasPcieCable) {
    const gfxMsg = !pc.gpu
      ? 'VGA fault: no graphics card is seated in the PCIe x16 slot.'
      : 'VGA fault: graphics card is seated, but its PCIe 8-pin power cable is not connected.';
    stages.push({ id: 'graphics', label: 'VGA Init', status: 'fail', explanation: gfxMsg });
    return makeFailure('graphics', 'VGA');
  }
  stages.push({
    id: 'graphics',
    label: 'VGA Init',
    status: 'ok',
    explanation: 'PCIe x16 graphics card initialized with 8-pin GPU power.',
  });

  // 5. Storage check (secured OK, flat/angled warning, missing fail)
  if (pc.m2State.status === 'secured') {
    stages.push({
      id: 'storage',
      label: 'Boot Storage',
      status: 'ok',
      explanation: 'NVMe M.2 2280 boot drive detected and secured.',
    });
  } else if (pc.m2State.status === 'ssd_flat' || pc.m2State.status === 'ssd_angled') {
    const storWarn = 'M.2 SSD detected, but it is not secured with its standoff screw.';
    stages.push({ id: 'storage', label: 'Boot Storage', status: 'warning', explanation: storWarn });
    warnings.push(storWarn);
  } else {
    stages.push({
      id: 'storage',
      label: 'Boot Storage',
      status: 'fail',
      explanation: 'Boot fault: no NVMe M.2 SSD installed in the motherboard slot.',
    });
    return makeFailure('storage', 'BOOT');
  }

  // 6. Thermals check
  if (!pc.cooler) {
    stages.push({
      id: 'thermals',
      label: 'Thermal Check',
      status: 'fail',
      explanation: 'CPU overheat shutdown: no CPU cooler is mounted on the processor.',
    });
    return makeFailure('thermals', 'CPU');
  }
  if (pc.thermalPaste === 'none' || pc.thermalPaste === 'too_little') {
    const thermalWarn = `High CPU temperature (${cpuTempC}°C >= ${config.throttleTempC}°C): thermal throttling active due to ${pc.thermalPaste === 'none' ? 'missing' : 'too little'} thermal paste.`;
    stages.push({
      id: 'thermals',
      label: 'Thermal Check',
      status: 'warning',
      explanation: thermalWarn,
    });
    warnings.push(thermalWarn);
  } else if (pc.thermalPaste === 'too_much') {
    const excessWarn = `Thermal paste excess warning (${cpuTempC}°C): consider wiping and applying a pea-sized dot.`;
    stages.push({
      id: 'thermals',
      label: 'Thermal Check',
      status: 'warning',
      explanation: excessWarn,
    });
    warnings.push(excessWarn);
  } else {
    stages.push({
      id: 'thermals',
      label: 'Thermal Check',
      status: 'ok',
      explanation: `CPU cooling nominal at ${cpuTempC}°C.`,
    });
  }

  // 7. Power budget check (reads real numbers from evaluateBuild)
  const wattageErr = evalResult.errors.find((e) => e.id === 'psu-wattage-insufficient');
  if (wattageErr) {
    const psuComp = pc.caseState.installedPsuId
      ? getComponentById(pc.caseState.installedPsuId)
      : undefined;
    const psuWattage = psuComp?.wattageW ?? psuComp?.powerDrawW ?? 300;
    const budgetMsg = `System draw ${evalResult.totalPowerDrawW} W exceeds the ${psuWattage} W PSU.`;
    stages.push({
      id: 'power_budget',
      label: 'Power Budget',
      status: 'fail',
      explanation: budgetMsg,
    });
    return makeFailure('power_budget', 'PSU');
  }
  stages.push({
    id: 'power_budget',
    label: 'Power Budget',
    status: 'ok',
    explanation: `System draw ${evalResult.totalPowerDrawW} W fits cleanly within PSU capacity.`,
  });

  // Include Sandbox I/O shield or non-fatal build warnings in boot warnings summary
  for (const w of evalResult.warnings) {
    if (!warnings.includes(w.explanation)) {
      warnings.push(w.explanation);
    }
  }
  for (const e of evalResult.errors) {
    if (e.id !== 'psu-wattage-insufficient' && !warnings.includes(e.explanation)) {
      warnings.push(e.explanation);
    }
  }

  const healthScore = computeBootHealthScore(stages, pc, config);
  const hasAnyWarning = warnings.length > 0 || stages.some((s) => s.status === 'warning');

  return {
    stages,
    outcome: hasAnyWarning ? 'boot_ok_with_warnings' : 'boot_ok',
    cpuTempC,
    healthScore,
    warnings,
    summaryLines: pushSummary(),
  };
}

export interface PowerOnResult {
  state: PcBuildState;
  placed: boolean;
}

export function runPowerOn(
  pc: PcBuildState,
  board: MotherboardData = DEFAULT_MOTHERBOARD,
  components: readonly PcComponentData[] = PC_COMPONENTS,
  config: BootConfigData = BOOT_CONFIG,
): PowerOnResult {
  if (pc.buildMode === 'guided' && !areRequiredCablesConnected(pc, board, components)) {
    return {
      placed: false,
      state: {
        ...pc,
        message: 'Connect all required power cables (24-pin, CPU EPS, GPU PCIe) before powering on.',
      },
    };
  }
  if (pc.caseState.boardStatus === 'not_placed') {
    return {
      placed: false,
      state: {
        ...pc,
        message: 'Mount the motherboard inside the case before powering on.',
      },
    };
  }

  const caseSpec = pc.caseState.selectedCaseId ? getCaseById(pc.caseState.selectedCaseId) : undefined;
  const evalResult = evaluateBuild(pc, board, components, caseSpec);
  const bootResult = bootSequence(pc, evalResult, { board, components, config });

  if (bootResult.outcome === 'no_post') {
    const failed = bootResult.failedStage;
    const isNewGuidedFailure =
      pc.buildMode === 'guided' && failed !== undefined && !pc.failedBootStages.includes(failed);

    return {
      placed: false,
      state: {
        ...pc,
        bootResult,
        bootPassed: false,
        bad: isNewGuidedFailure ? pc.bad + 1 : pc.bad,
        failedBootStages: isNewGuidedFailure && failed ? [...pc.failedBootStages, failed] : pc.failedBootStages,
        message: bootResult.stages[bootResult.stages.length - 1]?.explanation ?? 'POST failed.',
      },
    };
  }

  const nextState: PcBuildState = {
    ...pc,
    bootResult,
    bootPassed: true,
    ok: pc.bootPassed ? pc.ok : pc.ok + 1,
    hintSlots: [],
    caseHintTargets: [],
    hintedStep: null,
    message:
      bootResult.outcome === 'boot_ok_with_warnings'
        ? `POST succeeded with warnings (CPU ${bootResult.cpuTempC}°C). Review warnings or click Continue to summary.`
        : `POST OK! System booted cleanly (CPU ${bootResult.cpuTempC}°C). Click Continue to summary.`,
  };

  return { placed: true, state: nextState };
}

function resetScrewsMap(map: Record<string, CaseScrewStatus>): Record<string, CaseScrewStatus> {
  const next: Record<string, CaseScrewStatus> = {};
  for (const id of Object.keys(map)) {
    next[id] = 'tray';
  }
  return next;
}

/**
 * Sandbox-only fallback allowing board unmount ONLY after a failed POST so CPU/DRAM/VGA/BOOT/Thermal
 * failures can be fixed without dead ends. Returns board/bracket screws to tray and unplugs cables.
 */
export function unmountBoardForFailedPost(pc: PcBuildState): PowerOnResult {
  if (pc.bootResult?.outcome !== 'no_post') {
    return {
      placed: false,
      state: {
        ...pc,
        message: 'Board unmount is only available when troubleshooting a failed POST.',
      },
    };
  }
  if (pc.caseState.boardStatus === 'not_placed') {
    return { placed: false, state: pc };
  }

  const wasBoardSecured = pc.caseState.boardStatus === 'board_secured';
  const wasBracketSecured = pc.gpuState.bracketSecured;
  const nextGpuState =
    pc.gpuState.status === 'bracket_secured'
      ? { ...pc.gpuState, status: 'seated' as const, bracketSecured: false }
      : pc.gpuState;

  let nextOk = pc.ok;
  if (wasBoardSecured) nextOk = Math.max(0, nextOk - 1);
  if (wasBracketSecured) nextOk = Math.max(0, nextOk - 1);
  if (pc.cablesStepCompleted) nextOk = Math.max(0, nextOk - 1);

  return {
    placed: true,
    state: {
      ...pc,
      stage: 'board',
      cables: unplugAllCables(),
      cablesStepCompleted: false,
      gpuState: nextGpuState,
      caseState: {
        ...pc.caseState,
        boardStatus: 'not_placed',
        boardScrews: resetScrewsMap(pc.caseState.boardScrews),
        gpuBracketScrew: resetScrewsMap(pc.caseState.gpuBracketScrew),
      },
      bootResult: null,
      ok: nextOk,
      selectedPart: null,
      hintSlots: [],
      caseHintTargets: [],
      hintedStep: null,
      message:
        'Unmounted board and returned screws/cables so you can fix the failed component and re-install.',
    },
  };
}

/** Maps every failed POST stage to an actionable fix path in both Guided and Sandbox modes. */
export function applyBootFix(
  pc: PcBuildState,
  board: MotherboardData = DEFAULT_MOTHERBOARD,
): PowerOnResult {
  const failed = pc.bootResult?.failedStage;
  if (!failed) {
    return {
      placed: false,
      state: { ...pc, message: 'No failed POST check to fix.' },
    };
  }

  if (failed === 'power_budget') {
    return swapCasePsu(pc, board);
  }

  if (failed === 'power') {
    if (pc.caseState.psuStatus !== 'psu_secured') {
      return {
        placed: true,
        state: {
          ...pc,
          caseHintTargets: ['PSU_BAY'],
          hintTick: pc.hintTick + 1,
          message: 'Install the 650W Modular PSU and fasten both PSU screws first.',
        },
      };
    }
    const missing24 = !isConnectorFullyConnected(pc.cables, '24-pin ATX');
    return {
      placed: true,
      state: {
        ...pc,
        caseHintTargets: missing24 ? ['PSU_24PIN', 'HEADER_24PIN'] : ['PSU_EPS', 'HEADER_EPS'],
        hintTick: pc.hintTick + 1,
        message: missing24
          ? 'Connect the 24-pin ATX Cable from the PSU port to the board 24-pin ATX header.'
          : 'Connect the EPS 8-pin (CPU) or 4+4-pin EPS cable from the PSU to the CPU 8-pin EPS header.',
      },
    };
  }

  if (failed === 'graphics' && pc.gpu) {
    return {
      placed: true,
      state: {
        ...pc,
        caseHintTargets: ['PSU_PCIE', 'HEADER_PCIE'],
        hintTick: pc.hintTick + 1,
        message: 'Connect the PCIe 8-pin (GPU) cable from the PSU port to the GPU power header.',
      },
    };
  }

  // Board-level POST failure (cpu, memory, missing gpu, storage, thermals): jump back to Board stage
  return unmountBoardForFailedPost(pc);
}

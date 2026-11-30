import {
  DEFAULT_MOTHERBOARD,
  getCaseById,
  getSlotBySlotId,
  PC_COMPONENTS,
  type MotherboardData,
  type PcComponentData,
} from '../../data/pcLabData';
import type { CaseStageState, PcBuildState } from '../../types/streakbyte';
import { pasteWarningForState } from './coolerMount';
import { checkCompatibility } from './pcCompatibility';
import { checkDualChannelRam, committedRamCount } from './ramSlot';

export type CompatibilitySeverity = 'error' | 'warning';

export interface CompatibilityIssue {
  id: string;
  severity: CompatibilitySeverity;
  parts: string[];
  explanation: string;
}

export interface CaseClearanceSpec {
  id?: string;
  name?: string;
  supportedFormFactors?: string[];
  maxGpuLengthMm: number;
  maxCoolerHeightMm: number;
}

export interface BuildEvaluationResult {
  errors: CompatibilityIssue[];
  warnings: CompatibilityIssue[];
  totalPowerDrawW: number;
}

export interface PowerDrawOptions {
  ramStickCount?: number;
  motherboardBaseW?: number;
}

/** Sums estimated power draw (W) from component JSON specs plus optional motherboard base power. */
export function calculateTotalPowerDraw(
  components: readonly PcComponentData[],
  options: PowerDrawOptions = {},
): number {
  const ramMultiplier = options.ramStickCount ?? 1;
  const partsTotal = components.reduce((sum, component) => {
    if (component.type === 'psu') return sum;
    const draw = component.tdpW ?? component.powerDrawW ?? 0;
    const count = component.type === 'ram' ? ramMultiplier : 1;
    return sum + draw * count;
  }, 0);
  return partsTotal + (options.motherboardBaseW ?? 0);
}

/** Pure check: motherboard form factor vs case supported form factors. */
export function checkCaseFormFactor(
  board: Pick<MotherboardData, 'name' | 'formFactor'>,
  pcCase: CaseClearanceSpec,
): CompatibilityIssue | null {
  const supported = pcCase.supportedFormFactors;
  if (!supported || supported.length === 0 || !board.formFactor) return null;
  if (!supported.includes(board.formFactor)) {
    const article = /^[aeiou]/i.test(board.formFactor) ? 'an' : 'a';
    return {
      id: 'case-form-factor',
      severity: 'error',
      parts: [board.name, pcCase.name ?? 'PC case'],
      explanation: `${board.name} is ${article} ${board.formFactor} board, which is too large for ${pcCase.name ?? 'this case'} (supports ${supported.join(' / ')} only). Choose a case that supports ${board.formFactor} (like an ATX mid-tower).`,
    };
  }
  return null;
}

/** Pure check: GPU card length (mm) vs case maximum GPU clearance (mm). */
export function checkGpuLengthClearance(
  gpu: PcComponentData,
  pcCase: CaseClearanceSpec,
): CompatibilityIssue | null {
  const gpuLength = gpu.lengthMm ?? gpu.dimensionsMm?.l;
  if (gpuLength === undefined) return null;
  if (gpuLength > pcCase.maxGpuLengthMm) {
    return {
      id: 'case-gpu-length',
      severity: 'error',
      parts: [gpu.name, pcCase.name ?? 'PC case'],
      explanation: `${gpu.name} is ${gpuLength}mm long, which exceeds ${pcCase.name ?? 'the case'}'s ${pcCase.maxGpuLengthMm}mm GPU clearance.`,
    };
  }
  return null;
}

/** Pure check: CPU cooler height (mm) vs case maximum cooler height clearance (mm). */
export function checkCoolerHeightClearance(
  cooler: PcComponentData,
  pcCase: CaseClearanceSpec,
): CompatibilityIssue | null {
  const coolerHeight = cooler.dimensionsMm?.h;
  if (coolerHeight === undefined) return null;
  if (coolerHeight > pcCase.maxCoolerHeightMm) {
    return {
      id: 'case-cooler-height',
      severity: 'error',
      parts: [cooler.name, pcCase.name ?? 'PC case'],
      explanation: `${cooler.name} is ${coolerHeight}mm tall, which exceeds ${pcCase.name ?? 'the case'}'s ${pcCase.maxCoolerHeightMm}mm cooler height limit.`,
    };
  }
  return null;
}

/** Pure check: PSU capacity (W) vs total system power draw with recommended headroom. */
export function checkPsuWattage(
  totalPowerDrawW: number,
  psu: PcComponentData,
  headroomMultiplier = 1.2,
): CompatibilityIssue | null {
  const capacity = psu.wattageW ?? psu.powerDrawW;
  if (!capacity) return null;
  if (totalPowerDrawW > capacity) {
    return {
      id: 'psu-wattage-insufficient',
      severity: 'error',
      parts: [psu.name],
      explanation: `Estimated system power draw (${totalPowerDrawW}W) exceeds the ${psu.name}'s ${capacity}W rating.`,
    };
  }
  const recommendedMin = Math.round(totalPowerDrawW * headroomMultiplier);
  if (recommendedMin > capacity) {
    return {
      id: 'psu-wattage-headroom',
      severity: 'warning',
      parts: [psu.name],
      explanation: `Estimated system draw (${totalPowerDrawW}W) leaves little headroom on a ${capacity}W PSU (${recommendedMin}W+ recommended).`,
    };
  }
  return null;
}

/** Pure check: required power connectors across installed parts vs PSU provided connectors. */
export function checkPsuConnectors(
  requiredConnectors: readonly string[],
  psu: PcComponentData,
): CompatibilityIssue | null {
  const provided = psu.providedConnectors ?? [];
  const counts = new Map<string, number>();
  for (const conn of provided) {
    counts.set(conn, (counts.get(conn) ?? 0) + 1);
  }
  const missing: string[] = [];
  for (const req of requiredConnectors) {
    const remaining = counts.get(req) ?? 0;
    if (remaining <= 0) {
      missing.push(req);
    } else {
      counts.set(req, remaining - 1);
    }
  }
  if (missing.length > 0) {
    return {
      id: 'psu-connectors-missing',
      severity: 'error',
      parts: [psu.name, ...missing],
      explanation: `${psu.name} is missing required power connector(s): ${missing.join(', ')}.`,
    };
  }
  return null;
}

/** Pure check: rear I/O shield installed before lowering board into case. */
export function checkIoShield(caseState?: CaseStageState): CompatibilityIssue | null {
  if (!caseState) return null;
  if (
    (caseState.boardStatus !== 'not_placed' || caseState.ioShieldSkippedInSandbox) &&
    !caseState.ioShieldInstalled
  ) {
    return {
      id: 'case-io-shield',
      severity: 'warning',
      parts: ['Rear I/O shield', 'Case chassis'],
      explanation: "I/O shield missing: the rear ports won't fit flush",
    };
  }
  return null;
}

/** Single shared compatibility rules engine entry point. */
export function evaluateBuild(
  pc: PcBuildState,
  board: MotherboardData = DEFAULT_MOTHERBOARD,
  components: readonly PcComponentData[] = PC_COMPONENTS,
  caseSpec?: CaseClearanceSpec,
): BuildEvaluationResult {
  const errors: CompatibilityIssue[] = [];
  const warnings: CompatibilityIssue[] = [];
  const byId = new Map(components.map((c) => [c.id, c]));

  const cpuComp = pc.installedCpuId
    ? byId.get(pc.installedCpuId)
    : pc.cpu
      ? components.find((c) => c.type === 'cpu' && !c.isDecoy)
      : undefined;
  const coolerComp = pc.installedCoolerId
    ? byId.get(pc.installedCoolerId)
    : pc.cooler
      ? components.find((c) => c.type === 'cooler' && !c.isDecoy)
      : undefined;
  const ramComp =
    committedRamCount(pc.ramSlots) > 0 || Object.keys(pc.ram).length > 0
      ? components.find((c) => c.type === 'ram' && !c.isDecoy)
      : undefined;
  const m2Inserted =
    pc.m2State.status === 'ssd_angled' ||
    pc.m2State.status === 'ssd_flat' ||
    pc.m2State.status === 'secured';
  const m2Comp =
    m2Inserted || pc.m2 ? components.find((c) => c.type === 'm2' && !c.isDecoy) : undefined;
  const gpuComp = pc.gpuState.installedGpuId
    ? byId.get(pc.gpuState.installedGpuId)
    : pc.gpu
      ? components.find((c) => c.type === 'gpu' && !c.isDecoy)
      : undefined;
  const psuComp = pc.caseState?.installedPsuId
    ? byId.get(pc.caseState.installedPsuId)
    : pc.psu
      ? byId.get('psu')
      : undefined;

  // 1. CPU socket compatibility
  const cpuSlot = getSlotBySlotId(board, 'CPU');
  if (cpuComp && cpuSlot) {
    const res = checkCompatibility(cpuComp, cpuSlot);
    if (!res.compatible && res.reason) {
      errors.push({
        id: 'cpu-socket',
        severity: 'error',
        parts: [cpuComp.name, board.name],
        explanation: res.reason,
      });
    }
  }

  // 2. Cooler bracket + thermal paste state
  const coolerSlot = getSlotBySlotId(board, 'COOLER');
  if (coolerComp && coolerSlot) {
    const res = checkCompatibility(coolerComp, coolerSlot);
    if (!res.compatible && res.reason) {
      errors.push({
        id: 'cooler-bracket',
        severity: 'error',
        parts: [coolerComp.name, board.name],
        explanation: res.reason,
      });
    }
  }
  const pasteWarning = pasteWarningForState(pc.thermalPaste, pc.cooler);
  if (pasteWarning) {
    warnings.push({
      id: 'thermal-paste',
      severity: 'warning',
      parts: ['Thermal paste', 'CPU cooler'],
      explanation: pasteWarning,
    });
  }

  // 3. RAM generation + dual-channel
  const ramSlotA2 = getSlotBySlotId(board, 'A2');
  if (ramComp && ramSlotA2) {
    const res = checkCompatibility(ramComp, ramSlotA2);
    if (!res.compatible && res.reason) {
      errors.push({
        id: 'ram-generation',
        severity: 'error',
        parts: [ramComp.name, board.name],
        explanation: res.reason,
      });
    }
  }
  const dual = checkDualChannelRam(pc.ramSlots, board.ramDualChannelSlots);
  if (dual.warning) {
    warnings.push({
      id: 'ram-dual-channel',
      severity: 'warning',
      parts: ['DDR5 RAM stick', board.name],
      explanation: dual.warning,
    });
  }

  // 4. M.2 interface + screw security
  const m2Slot = getSlotBySlotId(board, 'M2');
  if (m2Comp && m2Slot) {
    const res = checkCompatibility(m2Comp, m2Slot);
    if (!res.compatible && res.reason) {
      errors.push({
        id: 'm2-interface',
        severity: 'error',
        parts: [m2Comp.name, board.name],
        explanation: res.reason,
      });
    }
  }
  if (pc.m2State.status === 'ssd_flat') {
    warnings.push({
      id: 'm2-unsecured',
      severity: 'warning',
      parts: ['NVMe M.2 SSD (2280)', 'M.2 screw'],
      explanation: 'M.2 SSD is not secured.',
    });
  }

  // 5. GPU PCIe interface
  const pcieSlot = getSlotBySlotId(board, 'PCIE');
  if (gpuComp && pcieSlot) {
    const res = checkCompatibility(gpuComp, pcieSlot);
    if (!res.compatible && res.reason) {
      errors.push({
        id: 'gpu-interface',
        severity: 'error',
        parts: [gpuComp.name, board.name],
        explanation: res.reason,
      });
    }
  }

  // Power draw across installed non-PSU components
  const installedNonPsu = [cpuComp, coolerComp, ramComp, m2Comp, gpuComp].filter(
    (c): c is PcComponentData => Boolean(c),
  );
  const ramSticksInstalled = Math.max(
    Object.keys(pc.ram).length,
    committedRamCount(pc.ramSlots),
  );
  const totalPowerDrawW = calculateTotalPowerDraw(installedNonPsu, {
    ramStickCount: ramSticksInstalled,
    motherboardBaseW: board.basePowerDrawW,
  });

  // 6. Case-stage checks
  const pushIssue = (issue: CompatibilityIssue | null) => {
    if (!issue) return;
    if (issue.severity === 'error') errors.push(issue);
    else warnings.push(issue);
  };

  pushIssue(checkIoShield(pc.caseState));

  const effectiveCase =
    caseSpec ??
    (pc.caseState?.selectedCaseId ? getCaseById(pc.caseState.selectedCaseId) : undefined);

  if (effectiveCase) {
    pushIssue(checkCaseFormFactor(board, effectiveCase));
    if (gpuComp) pushIssue(checkGpuLengthClearance(gpuComp, effectiveCase));
    if (coolerComp) pushIssue(checkCoolerHeightClearance(coolerComp, effectiveCase));
    if (psuComp) {
      pushIssue(checkPsuWattage(totalPowerDrawW, psuComp));
      const reqs = installedNonPsu
        .flatMap((c) => c.requiredConnectors)
        .filter((conn) => conn !== 'CPU_FAN' && conn !== 'SATA data');
      pushIssue(checkPsuConnectors(reqs, psuComp));
    }
  }

  return { errors, warnings, totalPowerDrawW };
}

import {
  DEFAULT_CASE,
  DEFAULT_MOTHERBOARD,
  getCableById,
  getCaseById,
  getComponentById,
  PC_CABLES,
  PC_COMPONENTS,
  type MotherboardData,
  type PcComponentData,
} from '../../data/pcLabData';
import type {
  CableConnectionState,
  CableHeaderId,
  CableId,
  PcBuildState,
  PsuPortId,
} from '../../types/streakbyte';
import { isGpuSeated } from './gpuSlot';
import { isM2Secured } from './m2Slot';
import { committedRamCount } from './ramSlot';

export interface CableActionResult {
  state: PcBuildState;
  placed: boolean;
}

export interface CableSubStep {
  id: 'connect_24pin' | 'connect_eps' | 'connect_pcie';
  label: string;
  done: boolean;
}

const PSU_POWER_CONNECTOR_TYPES = new Set(['24-pin ATX', '8-pin EPS', '8-pin PCIe']);

export function createInitialCableStates(): Record<CableId, CableConnectionState> {
  const map = {} as Record<CableId, CableConnectionState>;
  for (const cable of PC_CABLES) {
    map[cable.id] = { status: 'in_tray', psuPortId: null, headerId: null };
  }
  return map;
}

export function unplugAllCables(): Record<CableId, CableConnectionState> {
  return createInitialCableStates();
}

/**
 * Derives required PSU power connectors purely from motherboard & installed component JSON specs.
 */
export function deriveRequiredConnectors(
  pc: PcBuildState,
  board: MotherboardData = DEFAULT_MOTHERBOARD,
  components: readonly PcComponentData[] = PC_COMPONENTS,
): string[] {
  const byId = new Map(components.map((c) => [c.id, c]));
  const cpuComp = pc.installedCpuId
    ? byId.get(pc.installedCpuId)
    : pc.cpu
      ? components.find((c) => c.type === 'cpu' && !c.isDecoy)
      : undefined;
  const gpuComp = pc.gpuState.installedGpuId
    ? byId.get(pc.gpuState.installedGpuId)
    : pc.gpu
      ? components.find((c) => c.type === 'gpu' && !c.isDecoy)
      : undefined;

  const raw = [
    ...(board.requiredConnectors ?? []),
    ...(cpuComp?.requiredConnectors ?? []),
    ...(gpuComp?.requiredConnectors ?? []),
  ].filter((conn) => PSU_POWER_CONNECTOR_TYPES.has(conn));

  return [...new Set(raw)];
}

export function isConnectorFullyConnected(
  cables: Record<CableId, CableConnectionState>,
  connectorType: string,
): boolean {
  return PC_CABLES.some(
    (spec) => spec.connectorType === connectorType && cables[spec.id]?.status === 'fully_connected',
  );
}

export function areRequiredCablesConnected(
  pc: PcBuildState,
  board: MotherboardData = DEFAULT_MOTHERBOARD,
  components: readonly PcComponentData[] = PC_COMPONENTS,
): boolean {
  const required = deriveRequiredConnectors(pc, board, components);
  return required.length > 0 && required.every((conn) => isConnectorFullyConnected(pc.cables, conn));
}

export function getCableSubSteps(
  pc: PcBuildState,
  board: MotherboardData = DEFAULT_MOTHERBOARD,
  components: readonly PcComponentData[] = PC_COMPONENTS,
): CableSubStep[] {
  const required = deriveRequiredConnectors(pc, board, components);
  const steps: CableSubStep[] = [];
  if (required.includes('24-pin ATX')) {
    steps.push({
      id: 'connect_24pin',
      label: 'Connect 24-pin',
      done: isConnectorFullyConnected(pc.cables, '24-pin ATX'),
    });
  }
  if (required.includes('8-pin EPS')) {
    steps.push({
      id: 'connect_eps',
      label: 'Connect CPU power',
      done: isConnectorFullyConnected(pc.cables, '8-pin EPS'),
    });
  }
  if (required.includes('8-pin PCIe')) {
    steps.push({
      id: 'connect_pcie',
      label: 'Connect GPU power',
      done: isConnectorFullyConnected(pc.cables, '8-pin PCIe'),
    });
  }
  return steps;
}

/**
 * Verifies the single-location invariant across all cables:
 * status matches port/header nullability and no PSU port or header holds two cables.
 */
export function assertCableSingleLocationInvariant(
  cables: Record<CableId, CableConnectionState>,
): boolean {
  const usedPorts = new Set<PsuPortId>();
  const usedHeaders = new Set<CableHeaderId>();

  for (const spec of PC_CABLES) {
    const st = cables[spec.id];
    if (!st) return false;
    if (st.status === 'in_tray') {
      if (st.psuPortId !== null || st.headerId !== null) return false;
    } else if (st.status === 'psu_connected') {
      if (st.psuPortId === null || st.headerId !== null) return false;
      if (usedPorts.has(st.psuPortId)) return false;
      usedPorts.add(st.psuPortId);
    } else if (st.status === 'fully_connected') {
      if (st.psuPortId === null || st.headerId === null) return false;
      if (usedPorts.has(st.psuPortId) || usedHeaders.has(st.headerId)) return false;
      usedPorts.add(st.psuPortId);
      usedHeaders.add(st.headerId);
    } else {
      return false;
    }
  }
  return true;
}

function isStepDoneForClearingHint(pc: PcBuildState): boolean {
  return pc.cablesStepCompleted && pc.hintedStep === 'cables';
}

export function connectCablePsu(
  pc: PcBuildState,
  cableId: CableId,
  portId?: PsuPortId,
): CableActionResult {
  if (!pc.caseState.selectedCaseId || pc.caseState.psuStatus === 'not_placed') {
    return {
      placed: false,
      state: {
        ...pc,
        bad: pc.bad + 1,
        message: 'Mount the power supply in the PSU bay before connecting cables.',
      },
    };
  }

  const spec = getCableById(cableId);
  const current = pc.cables[cableId];
  if (!spec || !current) return { placed: false, state: pc };

  if (current.status !== 'in_tray') {
    return {
      placed: false,
      state: {
        ...pc,
        message: `${spec.name} is already plugged into the PSU. Connect its other end to a header or unplug it first.`,
      },
    };
  }

  const pcCase = getCaseById(pc.caseState.selectedCaseId) ?? DEFAULT_CASE;
  const chosenPortId = portId ?? spec.psuPort;
  const portSpec = pcCase.psuPorts.find((p) => p.id === chosenPortId);
  if (!portSpec) {
    return { placed: false, state: pc };
  }

  // 4-pin ATX12V (older) shares the CPU EPS PSU receptacle cleanly, so it only rejects when plugged into the 8-pin EPS board header.
  const portMatchesCable =
    portSpec.connectorType === spec.connectorType ||
    (spec.id === 'cable_atx12v_4' && portSpec.id === 'PSU_EPS');

  if (!portMatchesCable) {
    return {
      placed: false,
      state: {
        ...pc,
        bad: pc.bad + 1,
        message: `${spec.name} does not fit the PSU ${portSpec.label} port (expects ${portSpec.connectorType}).`,
      },
    };
  }

  const psuComp = pc.caseState.installedPsuId
    ? getComponentById(pc.caseState.installedPsuId)
    : undefined;
  const provided = psuComp?.providedConnectors ?? [];
  if (!provided.includes(portSpec.connectorType)) {
    return {
      placed: false,
      state: {
        ...pc,
        bad: pc.bad + 1,
        message: `${psuComp?.name ?? 'Installed PSU'} does not provide a ${portSpec.connectorType} port.`,
      },
    };
  }

  const occupiedBy = PC_CABLES.find(
    (other) => other.id !== cableId && pc.cables[other.id]?.psuPortId === chosenPortId,
  );
  if (occupiedBy) {
    return {
      placed: false,
      state: {
        ...pc,
        message: `PSU ${portSpec.label} port already has ${occupiedBy.name} connected. Unplug it first.`,
      },
    };
  }

  const nextCables: Record<CableId, CableConnectionState> = {
    ...pc.cables,
    [cableId]: {
      status: 'psu_connected',
      psuPortId: chosenPortId,
      headerId: null,
    },
  };

  return {
    placed: true,
    state: {
      ...pc,
      cables: nextCables,
      bootResult: null,
      selectedPart: pc.selectedPart === cableId ? cableId : pc.selectedPart,
      lastPlacedSlot: chosenPortId,
      lastPlacedTick: pc.lastPlacedTick + 1,
      message: `${spec.name} plugged into PSU. Now route and seat its other end into the matching header.`,
    },
  };
}

export function connectCableHeader(
  pc: PcBuildState,
  cableId: CableId,
  headerId: CableHeaderId,
  board: MotherboardData = DEFAULT_MOTHERBOARD,
  components: readonly PcComponentData[] = PC_COMPONENTS,
): CableActionResult {
  if (!pc.caseState.selectedCaseId || pc.caseState.boardStatus === 'not_placed') {
    return {
      placed: false,
      state: {
        ...pc,
        bad: pc.bad + 1,
        message: 'Lower the motherboard into the case before connecting power headers.',
      },
    };
  }

  const spec = getCableById(cableId);
  const current = pc.cables[cableId];
  if (!spec || !current) return { placed: false, state: pc };

  if (current.status === 'in_tray') {
    return {
      placed: false,
      state: {
        ...pc,
        bad: pc.bad + 1,
        message: `Plug ${spec.name} into the PSU port first before connecting to the board header.`,
      },
    };
  }

  if (current.status === 'fully_connected') {
    return {
      placed: false,
      state: { ...pc, message: `${spec.name} is already seated at ${current.headerId}.` },
    };
  }

  const headerOccupiedBy = PC_CABLES.find(
    (other) => other.id !== cableId && pc.cables[other.id]?.headerId === headerId,
  );
  if (headerOccupiedBy) {
    return {
      placed: false,
      state: {
        ...pc,
        message: `${headerId} already has ${headerOccupiedBy.name} connected. Unplug it first.`,
      },
    };
  }

  if (spec.id === 'cable_pcie_8' && headerId === 'HEADER_EPS') {
    return {
      placed: false,
      state: {
        ...pc,
        bad: pc.bad + 1,
        message:
          'Do not plug PCIe 8-pin (GPU) into the CPU EPS header — even though both have 8 pins, they use different +12V and ground pin wiring and can damage hardware.',
      },
    };
  }

  if ((spec.id === 'cable_eps_8' || spec.id === 'cable_eps_4plus4') && headerId === 'HEADER_PCIE') {
    return {
      placed: false,
      state: {
        ...pc,
        bad: pc.bad + 1,
        message:
          'CPU EPS 8-pin and GPU PCIe 8-pin use different pin wiring — plug PCIe 8-pin (GPU) into the graphics card header.',
      },
    };
  }

  if (spec.id === 'cable_atx12v_4' && headerId === 'HEADER_EPS') {
    return {
      placed: false,
      state: {
        ...pc,
        bad: pc.bad + 1,
        message:
          'This board expects the full 8-pin connection on the CPU EPS header (use EPS 8-pin or 4+4-pin EPS).',
      },
    };
  }

  if (spec.id === 'cable_sata') {
    return {
      placed: false,
      state: {
        ...pc,
        bad: pc.bad + 1,
        message:
          'SATA Power Cable fits storage drives, not the motherboard 24-pin, CPU EPS, or GPU PCIe headers.',
      },
    };
  }

  if (spec.targetHeader !== headerId) {
    const pcCase = getCaseById(pc.caseState.selectedCaseId) ?? DEFAULT_CASE;
    const header = pcCase.boardHeaders.find((h) => h.id === headerId);
    return {
      placed: false,
      state: {
        ...pc,
        bad: pc.bad + 1,
        message: `${spec.name} does not fit the ${header?.label ?? headerId}.`,
      },
    };
  }

  const nextCables: Record<CableId, CableConnectionState> = {
    ...pc.cables,
    [cableId]: {
      status: 'fully_connected',
      psuPortId: current.psuPortId,
      headerId,
    },
  };

  const candidate: PcBuildState = {
    ...pc,
    cables: nextCables,
    bootResult: null,
    selectedPart: pc.selectedPart === cableId ? null : pc.selectedPart,
    lastPlacedSlot: headerId,
    lastPlacedTick: pc.lastPlacedTick + 1,
  };

  const allCablesDone = areRequiredCablesConnected(candidate, board, components);
  const completedNow = allCablesDone && !pc.cablesStepCompleted;
  const nextState: PcBuildState = {
    ...candidate,
    cablesStepCompleted: allCablesDone,
    ok: completedNow ? pc.ok + 1 : pc.ok,
    message: allCablesDone
      ? 'All required power cables seated! Press Power on to run POST.'
      : `${spec.name} seated cleanly.`,
  };

  return {
    placed: true,
    state: isStepDoneForClearingHint(nextState)
      ? { ...nextState, hintSlots: [], caseHintTargets: [], hintedStep: null }
      : nextState,
  };
}

export function unplugCable(
  pc: PcBuildState,
  cableId: CableId,
  board: MotherboardData = DEFAULT_MOTHERBOARD,
  components: readonly PcComponentData[] = PC_COMPONENTS,
): CableActionResult {
  const spec = getCableById(cableId);
  const current = pc.cables[cableId];
  if (!spec || !current || current.status === 'in_tray') {
    return { placed: false, state: pc };
  }

  const nextCables: Record<CableId, CableConnectionState> = {
    ...pc.cables,
    [cableId]: { status: 'in_tray', psuPortId: null, headerId: null },
  };
  const stillDone = areRequiredCablesConnected(
    { ...pc, cables: nextCables },
    board,
    components,
  );

  // Also avoid keeping false cablesStepCompleted if required cables were unplugged.
  const nextOk = !stillDone && pc.cablesStepCompleted ? Math.max(0, pc.ok - 1) : pc.ok;

  return {
    placed: true,
    state: {
      ...pc,
      cables: nextCables,
      cablesStepCompleted: stillDone,
      bootResult: null,
      bootPassed: pc.bootPassed,
      ok: nextOk,
      message: `${spec.name} unplugged and returned to the tray.`,
    },
  };
}

export function hasAnyBoardPowerPrerequisite(pc: PcBuildState): boolean {
  return (
    pc.cpu ||
    pc.cooler ||
    committedRamCount(pc.ramSlots) > 0 ||
    isGpuSeated(pc.gpuState) ||
    isM2Secured(pc.m2State)
  );
}

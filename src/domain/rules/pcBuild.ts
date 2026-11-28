import {
  DEFAULT_MOTHERBOARD,
  getComponentById,
  getSlotBySlotId,
  type MotherboardData,
} from '../../data/pcLabData';
import type {
  CpuRotation,
  PcBuildState,
  PcComponentId,
  PcPartId,
  PcSlotId,
  RamSlotId,
  RamSlotState,
} from '../../types/streakbyte';
import { evaluateBuild } from './compatibilityEngine';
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
  checkDualChannelRam,
  committedRamCount,
  createInitialRamSlots,
  RAM_SLOT_IDS,
  seatedRamCount,
  transitionRamSlot,
} from './ramSlot';

export const PC_SLOT_TO_PART: Record<PcSlotId, PcPartId> = {
  CPU: 'cpu',
  COOLER: 'cooler',
  A1: 'ram',
  A2: 'ram',
  B1: 'ram',
  B2: 'ram',
  M2: 'm2',
  PCIE: 'gpu',
  PWR: 'psu',
};

export const PC_HINTS: Record<PcPartId, string> = {
  cpu: 'The CPU goes in the large central processor socket next to the VRM.',
  cooler: 'The CPU cooler mounts directly on top of the installed CPU.',
  ram: 'RAM goes in the memory slots, the four tall slots at the top.',
  m2: 'The M.2 SSD goes in the M.2 slot under the CPU.',
  gpu: 'The graphics card goes in the long PCIe x16 slot.',
  psu: 'Power connects at the 24-pin connector on the right.',
};

export const PC_SUCCESS_COPY: Record<PcPartId, string> = {
  cpu: 'CPU seated in the socket. Click the lever to lock it in place.',
  cooler: 'CPU cooler mounted over thermal paste. Next, install dual-channel RAM.',
  ram: 'RAM seated! Clips snapped closed.',
  m2: 'M.2 SSD installed and secured.',
  gpu: 'Graphics card seated in the PCIe x16 slot. Latch snapped closed.',
  psu: '24-pin power cable connected.',
};

const DEFAULT_PASTE_THRESHOLDS = { goodMinMs: 350, tooMuchMinMs: 1100 };

function withDerivedWarnings(
  state: PcBuildState,
  board: MotherboardData = DEFAULT_MOTHERBOARD,
): PcBuildState {
  const evaluation = evaluateBuild(state, board);
  return {
    ...state,
    buildWarnings: evaluation.warnings.map((w) => w.explanation),
  };
}

function seatedRamMap(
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

export interface InitialPcStateOptions {
  initialCpuRotation?: CpuRotation;
  rng?: () => number;
}

export function createInitialPcState(options?: InitialPcStateOptions): PcBuildState {
  const cpuRotation =
    options?.initialCpuRotation ?? pickRandomMisalignedRotation(options?.rng);
  return {
    selectedPart: null,
    cpu: false,
    cpuSocketState: 'lever_down',
    cpuRotation,
    installedCpuId: null,
    thermalPaste: 'none',
    cooler: false,
    coolerWarnings: [],
    ram: {},
    ramSlots: createInitialRamSlots(),
    ramWarnings: [],
    m2State: createInitialM2State(),
    m2Warnings: [],
    gpuState: createInitialGpuState(),
    buildWarnings: [],
    m2: false,
    gpu: false,
    psu: false,
    ok: 0,
    bad: 0,
    message: 'Lift the CPU socket lever, align the AM5 CPU, and install it.',
    hintSlots: [],
    hintTick: 0,
    hintedStep: null,
    lastPlacedSlot: null,
    lastPlacedTick: 0,
  };
}

export function ramCount(pc: PcBuildState): number {
  return Object.keys(pc.ram).length;
}

export function selectPart(pc: PcBuildState, part: PcComponentId | null): PcBuildState {
  const next = pc.selectedPart === part ? null : part;
  let message = pc.message;
  if (next === 'thermal_paste') {
    message =
      'Press and hold on the CPU to dispense a pea-sized dot of thermal paste (or drag/tap to apply).';
  } else if (next === 'm2_screw') {
    message = 'Tap the M.2 standoff (or drag the screw onto it) to place the M.2 screw.';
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

export interface PlaceResult {
  state: PcBuildState;
  placed: boolean;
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
    cpuSocketState: nextState,
    cpu: locked,
    ok: locked ? pc.ok + 1 : pc.ok,
    message,
  };

  const stepChanged = currentPcHintStep(nextPc) !== pc.hintedStep;
  return {
    placed: true,
    state: stepChanged
      ? { ...nextPc, hintSlots: [], hintedStep: null }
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
      ? { ...nextState, hintSlots: [], hintedStep: null }
      : nextState,
  };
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
      ? { ...nextState, hintSlots: [], hintedStep: null }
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
      ? { ...nextState, hintSlots: [], hintedStep: null }
      : nextState,
  };
}

/** Pure version of "drop a part on a slot". Returns the next state and whether it was accepted. */
export function placePart(
  pc: PcBuildState,
  slotId: PcSlotId,
  draggedPart?: PcComponentId,
  board: MotherboardData = DEFAULT_MOTHERBOARD,
): PlaceResult {
  const isRamSlot = (RAM_SLOT_IDS as readonly string[]).includes(slotId);

  // Tapping an unseated RAM stick in its slot seats it without requiring a tray selection.
  if (
    !draggedPart &&
    isRamSlot &&
    pc.ramSlots[slotId as RamSlotId] === 'placed_unseated' &&
    (!pc.selectedPart || pc.selectedPart === 'ram' || pc.selectedPart === 'ram_ddr4')
  ) {
    return seatRamStick(pc, slotId as RamSlotId, board);
  }

  // Tapping an angled M.2 SSD presses it down flat over the standoff.
  if (
    !draggedPart &&
    slotId === 'M2' &&
    pc.m2State.status === 'ssd_angled' &&
    (!pc.selectedPart || pc.selectedPart === 'm2' || pc.selectedPart === 'ssd_sata')
  ) {
    return pressM2Flat(pc, board);
  }

  // Tapping an unseated GPU in the PCIe slot seats it without requiring a tray selection.
  if (
    !draggedPart &&
    slotId === 'PCIE' &&
    pc.gpuState.status === 'placed_unseated' &&
    (!pc.selectedPart || pc.selectedPart === 'gpu' || pc.selectedPart === 'gpu_capture_x1')
  ) {
    return seatGpuCard(pc, board);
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

  // Thermal paste applies on top of the locked CPU (CPU or COOLER hotspot).
  if (component.type === 'paste') {
    if (slotId !== 'COOLER' && slotId !== 'CPU') {
      return {
        placed: false,
        state: {
          ...pc,
          bad: pc.bad + 1,
          message: 'Not there. Apply thermal paste on top of the locked CPU.',
        },
      };
    }
    return applyThermalPaste(pc, undefined, board);
  }

  // M.2 screw places only on the M.2 standoff.
  if (component.type === 'screw') {
    if (slotId !== 'M2') {
      return {
        placed: false,
        state: {
          ...pc,
          bad: pc.bad + 1,
          message: 'Not there. Place the M.2 screw on the M.2 standoff.',
        },
      };
    }
    return placeM2Screw(pc, board);
  }

  // Cooler cannot mount until the CPU socket is locked (whether dropped on CPU or COOLER hotspot).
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
        cooler: true,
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
      state: stepChanged ? { ...nextState, hintSlots: [], hintedStep: null } : nextState,
    };
  }

  if (component.type !== slot.accepts) {
    return {
      placed: false,
      state: {
        ...pc,
        bad: pc.bad + 1,
        message: `Not there. ${PC_HINTS[component.type]}`,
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

  const want = slot.accepts;
  const alreadyFilled = pc.psu;

  if (alreadyFilled) {
    return {
      placed: false,
      state: { ...pc, message: 'That slot already has a part installed.' },
    };
  }

  const nextState: PcBuildState = {
    ...pc,
    psu: true,
    ok: pc.ok + 1,
    selectedPart: pc.selectedPart === componentId ? null : pc.selectedPart,
    lastPlacedSlot: slotId,
    lastPlacedTick: pc.lastPlacedTick + 1,
    message: PC_SUCCESS_COPY[want],
  };

  const stepChanged = currentPcHintStep(nextState) !== pc.hintedStep;

  return {
    placed: true,
    state: stepChanged
      ? {
          ...nextState,
          hintSlots: [],
          hintedStep: null,
        }
      : nextState,
  };
}

/** Returns total installed required PC build parts out of 7 (CPU, cooler, 2 RAM, M.2, GPU, PSU). */
export const TOTAL_PC_PARTS = 7;

export function installedPcPartsCount(pc: PcBuildState): number {
  return (
    (pc.cpu ? 1 : 0) +
    (pc.cooler ? 1 : 0) +
    ramCount(pc) +
    (pc.m2 ? 1 : 0) +
    (pc.gpu ? 1 : 0) +
    (pc.psu ? 1 : 0)
  );
}

/** Returns true once all 7 required PC build parts are installed. */
export function isPcBuildComplete(pc: PcBuildState): boolean {
  return pc.cpu && pc.cooler && ramCount(pc) >= 2 && pc.m2 && pc.gpu && pc.psu;
}

/** Lists human-readable names of required PC build parts that are still missing. */
export function missingPcParts(pc: PcBuildState): string[] {
  const missing: string[] = [];
  if (!pc.cpu) missing.push('CPU');
  if (!pc.cooler) missing.push('CPU cooler');
  if (ramCount(pc) < 2) missing.push(ramCount(pc) === 0 ? '2 RAM sticks' : '1 more RAM stick');
  if (!pc.m2) missing.push('M.2 SSD');
  if (!pc.gpu) missing.push('Graphics card');
  if (!pc.psu) missing.push('Power supply');
  return missing;
}

/** Returns the active next build step needing action, or null when all parts are installed. */
export function currentPcHintStep(pc: PcBuildState): PcPartId | null {
  if (!pc.cpu) return 'cpu';
  if (!pc.cooler) return 'cooler';
  if (ramCount(pc) < 2) return 'ram';
  if (!pc.m2) return 'm2';
  if (!pc.gpu) return 'gpu';
  if (!pc.psu) return 'psu';
  return null;
}

/** Returns true if a hint was already purchased for the current incomplete step. */
export function isPcHintUsedForCurrentStep(pc: PcBuildState): boolean {
  const step = currentPcHintStep(pc);
  return step !== null && pc.hintedStep === step;
}

/** Returns true when at least one required build step remains and hasn't been hinted yet. */
export function hasNextPcHint(pc: PcBuildState): boolean {
  const step = currentPcHintStep(pc);
  return step !== null && pc.hintedStep !== step;
}

/** Next hint: points at the first step the learner hasn't finished. */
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
      hintTick: bump,
      hintedStep: step,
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
      hintTick: bump,
      hintedStep: step,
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
      hintTick: bump,
      hintedStep: step,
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
      hintTick: bump,
      hintedStep: step,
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
      hintTick: bump,
      hintedStep: step,
    };
  }
  if (step === 'psu') {
    return {
      ...pc,
      message: `Connect the power cables. ${PC_HINTS.psu}`,
      hintSlots: ['PWR'],
      hintTick: bump,
      hintedStep: step,
    };
  }
  return { ...pc, message: 'All parts are installed. Press Check build.', hintSlots: [], hintedStep: null };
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

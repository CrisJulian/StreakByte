import { describe, expect, it } from 'vitest';
import type { PcBuildState, RamSlotId } from '../../../types/streakbyte';
import { runPowerOn } from '../bootSequence';
import { connectCableHeader, connectCablePsu } from '../cableConnections';
import {
  fastenBoardScrew,
  fastenGpuBracketScrew,
  fastenPsuScrew,
  installIoShield,
  lowerBoard,
  placeBoardScrew,
  placeCasePsu,
  placeGpuBracketScrew,
  placePsuScrew,
  selectCase,
} from '../caseStage';
import {
  applyThermalPaste,
  createInitialPcState,
  enterCaseStage,
  fastenM2Screw,
  hasNextPcHint,
  installedPcPartsCount,
  isPcBuildComplete,
  isPcHintUsedForCurrentStep,
  isPcStepHintUnlocked,
  missingPcParts,
  nextHint,
  placeM2Screw,
  placePart,
  pressM2Flat,
  removeM2Screw,
  removeRamStick,
  rotateCpuPart,
  scorePcBuild,
  seatGpuCard,
  seatRamStick,
  selectPart,
  toggleCpuLever,
  toggleGpuLatch,
  toggleRamClips,
  TOTAL_PC_PARTS,
  wipeThermalPaste,
} from '../pcBuild';

function installAlignedCpu(startState: PcBuildState): PcBuildState {
  let s = toggleCpuLever(startState).state;
  while (s.cpuRotation !== 0) {
    s = rotateCpuPart(s);
  }
  s = placePart(s, 'CPU', 'cpu_am5').state;
  return toggleCpuLever(s).state;
}

function installPasteAndCooler(startState: PcBuildState): PcBuildState {
  const pasted = applyThermalPaste(startState, 600).state;
  return placePart(pasted, 'COOLER', 'cooler').state;
}

function installRamStick(startState: PcBuildState, slotId: RamSlotId): PcBuildState {
  const opened = toggleRamClips(startState, slotId).state;
  const placed = placePart(opened, slotId, 'ram').state;
  return seatRamStick(placed, slotId).state;
}

function installM2Ssd(startState: PcBuildState): PcBuildState {
  let s = removeM2Screw(startState).state;
  s = placePart(s, 'M2', 'm2').state;
  s = pressM2Flat(s).state;
  s = placeM2Screw(s).state;
  return fastenM2Screw(s).state;
}

function installGpuCard(startState: PcBuildState): PcBuildState {
  let s = toggleGpuLatch(startState).state;
  s = placePart(s, 'PCIE', 'gpu').state;
  return seatGpuCard(s).state;
}

function completeCaseStage(startState: PcBuildState): PcBuildState {
  let s = enterCaseStage(startState).state;
  s = selectCase(s, 'case_atx_mid').state;
  s = installIoShield(s).state;
  s = lowerBoard(s).state;
  for (let i = 0; i < 4; i += 1) {
    s = fastenBoardScrew(placeBoardScrew(s).state).state;
  }
  s = placeCasePsu(s, 'psu').state;
  for (let i = 0; i < 2; i += 1) {
    s = fastenPsuScrew(placePsuScrew(s).state).state;
  }
  s = fastenGpuBracketScrew(placeGpuBracketScrew(s).state).state;
  s = connectCablePsu(s, 'cable_atx_24', 'PSU_24PIN').state;
  s = connectCableHeader(s, 'cable_atx_24', 'HEADER_24PIN').state;
  s = connectCablePsu(s, 'cable_eps_8', 'PSU_EPS').state;
  s = connectCableHeader(s, 'cable_eps_8', 'HEADER_EPS').state;
  s = connectCablePsu(s, 'cable_pcie_8', 'PSU_PCIE').state;
  s = connectCableHeader(s, 'cable_pcie_8', 'HEADER_PCIE').state;
  return runPowerOn(s).state;
}

describe('pcBuild rules', () => {
  it('rejects a part in the wrong slot and counts a mistake', () => {
    const { state, placed } = placePart(
      createInitialPcState({ initialCpuRotation: 90 }),
      'A1',
      'gpu',
    );
    expect(placed).toBe(false);
    expect(state.bad).toBe(1);
    expect(state.message).toContain('PCIe x16');

    const hidden = placePart(
      createInitialPcState({ initialCpuRotation: 90 }),
      'A1',
      'gpu',
      undefined,
      { hideHints: true },
    );
    expect(hidden.placed).toBe(false);
    expect(hidden.state.bad).toBe(1);
    expect(hidden.state.message).toBe('Not there. That part does not belong in this slot.');

    const hiddenPaste = placePart(
      createInitialPcState({ initialCpuRotation: 90 }),
      'M2',
      'thermal_paste',
      undefined,
      { hideHints: true },
    );
    expect(hiddenPaste.placed).toBe(false);
    expect(hiddenPaste.state.bad).toBe(1);
    expect(hiddenPaste.state.message).toBe('Not there. That part does not belong in this slot.');
  });

  it('asks for a part when none is selected', () => {
    const { state, placed } = placePart(createInitialPcState({ initialCpuRotation: 90 }), 'M2');
    expect(placed).toBe(false);
    expect(state.bad).toBe(0);
  });

  it('uses the selected part when none is dragged', () => {
    const lifted = toggleCpuLever(createInitialPcState({ initialCpuRotation: 90 })).state;
    const locked = toggleCpuLever(
      placePart(
        rotateCpuPart(rotateCpuPart(rotateCpuPart(lifted))),
        'CPU',
        'cpu_am5',
      ).state,
    ).state;
    const selected = selectPart(applyThermalPaste(locked, 600).state, 'cooler');
    const { state, placed } = placePart(selected, 'COOLER');
    expect(placed).toBe(true);
    expect(state.cooler).toBe(true);
    expect(state.selectedPart).toBeNull();
  });

  it('enforces PCIe latch open -> compatible GPU place -> press to seat, rejecting PCIe x1 decoy', () => {
    const initial = createInitialPcState({ initialCpuRotation: 90 });

    const closedDrop = placePart(initial, 'PCIE', 'gpu');
    expect(closedDrop.placed).toBe(false);
    expect(closedDrop.state.message).toBe('Open the PCIe latch first.');

    const opened = toggleGpuLatch(initial).state;
    const decoyDrop = placePart(opened, 'PCIE', 'gpu_capture_x1');
    expect(decoyDrop.placed).toBe(false);
    expect(decoyDrop.state.bad).toBe(1);
    expect(decoyDrop.state.message).toMatch(/PCIe x1/i);

    const placed = placePart(opened, 'PCIE', 'gpu');
    expect(placed.placed).toBe(true);
    expect(placed.state.gpuState.status).toBe('placed_unseated');
    expect(placed.state.gpu).toBe(false);

    const seated = seatGpuCard(placed.state);
    expect(seated.placed).toBe(true);
    expect(seated.state.gpuState.status).toBe('seated');
    expect(seated.state.gpuState.bracketSecured).toBe(false);
    expect(seated.state.gpu).toBe(true);
  });

  it('enforces lift -> align -> place -> lock, paste warnings/wipe, and AM5 cooler bracket', () => {
    const initial = createInitialPcState({ initialCpuRotation: 90 });

    const leverDownDrop = placePart(initial, 'CPU', 'cpu_am5');
    expect(leverDownDrop.placed).toBe(false);
    expect(leverDownDrop.state.message).toBe('Lift the lever first.');

    const lifted = toggleCpuLever(initial).state;
    const decoyCpuDrop = placePart(lifted, 'CPU', 'cpu_lga1700');
    expect(decoyCpuDrop.placed).toBe(false);
    expect(decoyCpuDrop.state.bad).toBe(1);
    expect(decoyCpuDrop.state.message).toContain('LGA1700');

    const misalignedDrop = placePart(selectPart(lifted, 'cpu_am5'), 'CPU');
    expect(misalignedDrop.placed).toBe(false);
    expect(misalignedDrop.state.bad).toBe(0);

    let rotated = misalignedDrop.state;
    while (rotated.cpuRotation !== 0) {
      rotated = rotateCpuPart(rotated);
    }

    const placedCpu = placePart(rotated, 'CPU', 'cpu_am5');
    expect(placedCpu.placed).toBe(true);
    expect(placedCpu.state.cpu).toBe(false);

    const coolerBlocked = placePart(placedCpu.state, 'COOLER', 'cooler');
    expect(coolerBlocked.placed).toBe(false);
    expect(coolerBlocked.state.message).toBe('Lock the CPU first.');

    const locked = toggleCpuLever(placedCpu.state).state;
    expect(locked.cpu).toBe(true);

    const tooLittle = applyThermalPaste(locked, 100);
    expect(tooLittle.placed).toBe(true);
    expect(tooLittle.state.thermalPaste).toBe('too_little');
    expect(tooLittle.state.buildWarnings.some((w) => /overheat/i.test(w))).toBe(true);

    const wiped = wipeThermalPaste(tooLittle.state);
    expect(wiped.state.thermalPaste).toBe('none');
    expect(wiped.state.buildWarnings).toEqual([]);

    const goodPaste = applyThermalPaste(wiped.state, 600);
    expect(goodPaste.state.thermalPaste).toBe('good');

    const wrongCooler = placePart(goodPaste.state, 'COOLER', 'cooler_lga1700');
    expect(wrongCooler.placed).toBe(false);
    expect(wrongCooler.state.message).toContain('LGA1700');

    const withCooler = placePart(goodPaste.state, 'COOLER', 'cooler');
    expect(withCooler.placed).toBe(true);
    expect(withCooler.state.cooler).toBe(true);
  });

  it('enforces RAM clips -> DDR4 rejection -> DDR5 place -> press to seat and dual-channel warning', () => {
    let s = createInitialPcState({ initialCpuRotation: 90 });

    const closedDrop = placePart(s, 'A1', 'ram');
    expect(closedDrop.placed).toBe(false);
    expect(closedDrop.state.message).toBe('Open the clips first.');

    s = toggleRamClips(s, 'A1').state;
    const ddr4Drop = placePart(s, 'A1', 'ram_ddr4');
    expect(ddr4Drop.placed).toBe(false);
    expect(ddr4Drop.state.message).toBe('DDR4 RAM does not fit a DDR5 slot.');

    const placedA1 = placePart(s, 'A1', 'ram').state;
    expect(placedA1.ramSlots.A1).toBe('placed_unseated');
    expect(placedA1.ram.A1).toBeUndefined();

    s = seatRamStick(placedA1, 'A1').state;
    expect(s.ram.A1).toBe(true);
    const dup = placePart(s, 'A1', 'ram');
    expect(dup.placed).toBe(false);
    expect(dup.state.message).toBe('That slot already has a part installed.');

    s = installRamStick(s, 'B1');
    expect(s.buildWarnings).toContain('For dual-channel, use slots A2 and B2.');

    const third = placePart(toggleRamClips(s, 'A2').state, 'A2', 'ram');
    expect(third.placed).toBe(false);
    expect(third.state.message).toBe('Both RAM sticks are already installed.');
  });

  it('enforces M.2 screw removal, SATA decoy rejection, angled -> flat warning -> screw fasten', () => {
    let s = createInitialPcState({ initialCpuRotation: 90 });

    // Cannot drop SSD while screw is still installed
    const blocked = placePart(s, 'M2', 'm2');
    expect(blocked.placed).toBe(false);
    expect(blocked.state.message).toBe('Remove the screw first.');

    // Remove screw -> screw moves to tray
    s = removeM2Screw(s).state;
    expect(s.m2State).toEqual({ status: 'screw_removed', screwLocation: 'tray' });

    // SATA decoy rejected
    const sataBlocked = placePart(s, 'M2', 'ssd_sata');
    expect(sataBlocked.placed).toBe(false);
    expect(sataBlocked.state.message).toContain('SATA');

    // Insert NVMe -> ssd_angled (m2 still false)
    s = placePart(s, 'M2', 'm2').state;
    expect(s.m2State.status).toBe('ssd_angled');
    expect(s.m2).toBe(false);

    // Press flat -> ssd_flat + unsecured warning
    s = pressM2Flat(s).state;
    expect(s.m2State.status).toBe('ssd_flat');
    expect(s.m2).toBe(false);
    expect(s.buildWarnings).toContain('M.2 SSD is not secured.');

    // Place screw from tray -> screwLocation standoff, then fasten -> secured & warning cleared
    s = placePart(s, 'M2', 'm2_screw').state;
    expect(s.m2State.screwLocation).toBe('standoff');
    s = fastenM2Screw(s).state;
    expect(s.m2State.status).toBe('secured');
    expect(s.m2).toBe(true);
    expect(s.buildWarnings).not.toContain('M.2 SSD is not secured.');
  });

  it('scores dual-channel correctly', () => {
    let s = installAlignedCpu(createInitialPcState({ initialCpuRotation: 90 }));
    s = installPasteAndCooler(s);
    s = installRamStick(s, 'A1');
    s = installRamStick(s, 'B1');
    s = installM2Ssd(s);
    s = installGpuCard(s);
    s = completeCaseStage(s);
    expect(scorePcBuild(s)).toEqual({
      accuracyPct: 92,
      missedDualChannel: true,
      usedRamSlots: 'A1 and B1',
    });

    let d = installAlignedCpu(createInitialPcState({ initialCpuRotation: 90 }));
    d = installPasteAndCooler(d);
    d = installRamStick(d, 'A2');
    d = installRamStick(d, 'B2');
    d = installM2Ssd(d);
    d = installGpuCard(d);
    d = completeCaseStage(d);
    expect(scorePcBuild(d).accuracyPct).toBe(100);
  });

  it('hints walk through the steps in order', () => {
    let s = createInitialPcState({ initialCpuRotation: 90 });
    expect(nextHint(s).hintSlots).toEqual(['CPU']);
    s = installAlignedCpu(s);
    expect(nextHint(s).hintSlots).toEqual(['COOLER']);
    s = installPasteAndCooler(s);
    expect(nextHint(s).hintSlots).toEqual(['A2', 'B2']);
    s = installRamStick(installRamStick(s, 'A2'), 'B2');
    expect(nextHint(s).hintSlots).toEqual(['M2']);
  });

  it('tracks installed parts, missing parts, completeness, and scores 0 on empty build', () => {
    const empty = createInitialPcState({ initialCpuRotation: 90 });
    expect(installedPcPartsCount(empty)).toBe(0);
    expect(isPcBuildComplete(empty)).toBe(false);
    expect(missingPcParts(empty)).toEqual([
      'CPU',
      'CPU cooler',
      '2 RAM sticks',
      'M.2 SSD',
      'Graphics card',
      'PC case',
      'Rear I/O shield',
      'Board screws',
      'Power supply',
      'GPU bracket screw',
      'Power cables',
      'Power on',
    ]);
    expect(scorePcBuild(empty).accuracyPct).toBe(0);

    let full = installAlignedCpu(empty);
    full = installPasteAndCooler(full);
    full = installRamStick(full, 'A2');
    full = installRamStick(full, 'B2');
    full = installM2Ssd(full);
    full = installGpuCard(full);
    full = completeCaseStage(full);
    expect(installedPcPartsCount(full)).toBe(TOTAL_PC_PARTS);
    expect(isPcBuildComplete(full)).toBe(true);
    expect(missingPcParts(full)).toEqual([]);
  });

  it('locks the hint for the active step until the learner moves to the next step', () => {
    let s = createInitialPcState({ initialCpuRotation: 90 });
    expect(hasNextPcHint(s)).toBe(true);
    expect(isPcHintUsedForCurrentStep(s)).toBe(false);

    s = nextHint(s);
    expect(s.hintedStep).toBe('cpu');
    expect(isPcHintUsedForCurrentStep(s)).toBe(true);
    expect(hasNextPcHint(s)).toBe(false);

    s = installAlignedCpu(s);
    expect(s.hintedStep).toBeNull();
    expect(isPcHintUsedForCurrentStep(s)).toBe(false);
    expect(hasNextPcHint(s)).toBe(true);

    s = installPasteAndCooler(s);
    s = nextHint(s);
    expect(s.hintedStep).toBe('ram');
    expect(isPcHintUsedForCurrentStep(s)).toBe(true);

    s = installRamStick(s, 'A2');
    expect(s.hintedStep).toBe('ram');
    expect(isPcHintUsedForCurrentStep(s)).toBe(true);

    s = installRamStick(s, 'B2');
    expect(s.hintedStep).toBeNull();
    expect(isPcHintUsedForCurrentStep(s)).toBe(false);
    expect(hasNextPcHint(s)).toBe(true);
  });

  it('allows removing unseated or seated RAM sticks to move slots, and blocks removal once board is in case', () => {
    let s = createInitialPcState({ initialCpuRotation: 0 });
    s = toggleRamClips(s, 'A1').state;
    s = placePart(s, 'A1', 'ram').state;
    expect(s.ok).toBe(0);

    // Removing an unseated stick leaves ok unchanged and re-opens the slot
    const removedUnseated = removeRamStick(s, 'A1');
    expect(removedUnseated.placed).toBe(true);
    expect(removedUnseated.state.ramSlots.A1).toBe('clips_open');
    expect(removedUnseated.state.ok).toBe(0);

    // Seat A1 (clips already open after removal) and B1 -> dual-channel warning appears and ok increments by 2
    s = seatRamStick(placePart(removedUnseated.state, 'A1', 'ram').state, 'A1').state;
    s = installRamStick(s, 'B1');
    expect(s.ok).toBe(2);
    expect(s.ram).toEqual({ A1: true, B1: true });
    expect(s.buildWarnings).toContain('For dual-channel, use slots A2 and B2.');

    // Remove both seated sticks -> ok decrements cleanly, ram map & warning clear
    s = removeRamStick(s, 'A1').state;
    expect(s.ok).toBe(1);
    expect(s.ram.A1).toBeUndefined();
    expect(s.ramSlots.A1).toBe('clips_open');

    s = removeRamStick(s, 'B1').state;
    expect(s.ok).toBe(0);
    expect(s.ram).toEqual({});
    expect(s.buildWarnings).not.toContain('For dual-channel, use slots A2 and B2.');

    // Re-install into A2 and B2 cleanly without warning
    s = installRamStick(s, 'A2');
    s = installRamStick(s, 'B2');
    expect(s.ok).toBe(2);
    expect(s.ram).toEqual({ A2: true, B2: true });
    expect(s.buildWarnings).not.toContain('For dual-channel, use slots A2 and B2.');

    // Once board is placed in the case, RAM cannot be removed
    const inCase = {
      ...s,
      stage: 'case' as const,
      caseState: { ...s.caseState, boardStatus: 'board_placed' as const },
    };
    const blocked = removeRamStick(inCase, 'A2');
    expect(blocked.placed).toBe(false);
    expect(blocked.state.message).toMatch(/inside the case/i);
  });

  it('tracks unlockedHintSteps per step across hints and part removals without spoiling future steps', () => {
    let s = createInitialPcState({ initialCpuRotation: 90 });
    expect(isPcStepHintUnlocked(s, 'cpu')).toBe(false);
    expect(isPcStepHintUnlocked(s, 'cooler')).toBe(false);

    s = nextHint(s);
    expect(s.unlockedHintSteps).toEqual(['cpu']);
    expect(isPcStepHintUnlocked(s, 'cpu')).toBe(true);
    expect(isPcStepHintUnlocked(s, 'cooler')).toBe(false);

    s = installAlignedCpu(s);
    s = installPasteAndCooler(s);
    s = nextHint(s);
    expect(s.unlockedHintSteps).toEqual(['cpu', 'ram']);
    expect(isPcStepHintUnlocked(s, 'ram')).toBe(true);

    // Removing a RAM stick clears active highlight but keeps the 'ram' step unlocked
    s = installRamStick(s, 'A1');
    s = removeRamStick(s, 'A1').state;
    expect(s.hintedStep).toBeNull();
    expect(isPcStepHintUnlocked(s, 'ram')).toBe(true);
    expect(hasNextPcHint(s)).toBe(false);
  });
});

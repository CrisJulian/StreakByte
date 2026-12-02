import { describe, expect, it } from 'vitest';
import { DEFAULT_CASE, DEFAULT_MOTHERBOARD } from '../../../data/pcLabData';
import type { PcBuildMode, PcComponentId, RamSlotId } from '../../../types/streakbyte';
import { runPowerOn } from '../bootSequence';
import { connectCableHeader, connectCablePsu } from '../cableConnections';
import {
  assertScrewSingleLocationInvariant,
  fastenBoardScrew,
  fastenGpuBracketScrew,
  fastenPsuScrew,
  installIoShield,
  lowerBoard,
  placeBoardScrew,
  placeCasePart,
  placeCasePsu,
  placeGpuBracketScrew,
  placePsuScrew,
  selectCase,
  swapCasePsu,
} from '../caseStage';
import {
  applyThermalPaste,
  createInitialPcState,
  derivePcStepFlags,
  derivePcStepWarnings,
  enterCaseStage,
  fastenM2Screw,
  installedPcPartsCount,
  isBoardStageComplete,
  isPcBuildComplete,
  placeM2Screw,
  placePart,
  pressM2Flat,
  removeM2Screw,
  returnToBoardStage,
  rotateCpuPart,
  seatGpuCard,
  seatRamStick,
  setBuildMode,
  swapCooler,
  swapGpu,
  toggleCpuLever,
  toggleGpuLatch,
  toggleRamClips,
  TOTAL_PC_STEPS,
} from '../pcBuild';
import { summarizePcBuild } from '../summaries';

function buildCompleteBoard(
  mode: PcBuildMode = 'guided',
  coolerId: PcComponentId = 'cooler',
  gpuId: PcComponentId = 'gpu',
) {
  let s = createInitialPcState({ initialCpuRotation: 90, buildMode: mode });
  s = toggleCpuLever(s).state;
  while (s.cpuRotation !== 0) s = rotateCpuPart(s);
  s = toggleCpuLever(placePart(s, 'CPU', 'cpu_am5').state).state;
  s = applyThermalPaste(s, 600).state;
  s = placePart(s, 'COOLER', coolerId).state;
  for (const slotId of ['A2', 'B2'] as RamSlotId[]) {
    s = toggleRamClips(s, slotId).state;
    s = placePart(s, slotId, 'ram').state;
    s = seatRamStick(s, slotId).state;
  }
  s = removeM2Screw(s).state;
  s = placePart(s, 'M2', 'm2').state;
  s = pressM2Flat(s).state;
  s = placeM2Screw(s).state;
  s = fastenM2Screw(s).state;
  s = toggleGpuLatch(s).state;
  s = placePart(s, 'PCIE', gpuId).state;
  s = seatGpuCard(s).state;
  return s;
}

describe('caseStage state machine and guided/sandbox rules', () => {
  it('locks build mode after the first part/action', () => {
    const initial = createInitialPcState({ initialCpuRotation: 90 });
    const switched = setBuildMode(initial, 'sandbox');
    expect(switched.placed).toBe(true);
    expect(switched.state.buildMode).toBe('sandbox');

    const started = toggleCpuLever(switched.state).state;
    expect(started.modeLocked).toBe(true);
    const blockedSwitch = setBuildMode(started, 'guided');
    expect(blockedSwitch.placed).toBe(false);
    expect(blockedSwitch.state.buildMode).toBe('sandbox');
  });

  it('rejects compact Mini-ITX case for Micro-ATX board and rejects missing I/O shield & 300W PSU in Guided', () => {
    let s = enterCaseStage(buildCompleteBoard('guided')).state;
    expect(s.stage).toBe('case');

    // Mini-ITX case rejected with beginner-friendly form factor explanation
    const itxRejected = selectCase(s, 'case_itx_compact');
    expect(itxRejected.placed).toBe(false);
    expect(itxRejected.state.bad).toBe(1);
    expect(itxRejected.state.message).toContain('Micro-ATX');
    expect(itxRejected.state.message).toContain('Mini-ITX only');

    // Choose ATX Mid-Tower
    s = selectCase(itxRejected.state, 'case_atx_mid').state;
    expect(s.caseState.selectedCaseId).toBe('case_atx_mid');
    expect(assertScrewSingleLocationInvariant(s.caseState, DEFAULT_CASE)).toBe(true);

    // Lowering without I/O shield rejected in Guided
    const missingShield = lowerBoard(s);
    expect(missingShield.placed).toBe(false);
    expect(missingShield.state.message).toMatch(/I\/O shield/i);

    // Fit I/O shield, lower board, place & fasten 4 board screws
    s = installIoShield(missingShield.state).state;
    expect(s.caseState.ioShieldInstalled).toBe(true);
    s = lowerBoard(s).state;
    expect(s.caseState.boardStatus).toBe('board_placed');
    expect(assertScrewSingleLocationInvariant(s.caseState, DEFAULT_CASE)).toBe(true);

    for (let i = 0; i < 4; i += 1) {
      s = placeBoardScrew(s).state;
      expect(assertScrewSingleLocationInvariant(s.caseState, DEFAULT_CASE)).toBe(true);
      s = fastenBoardScrew(s).state;
      expect(assertScrewSingleLocationInvariant(s.caseState, DEFAULT_CASE)).toBe(true);
    }
    expect(s.caseState.boardStatus).toBe('board_secured');

    // Cannot return to board once mounted
    expect(returnToBoardStage(s).placed).toBe(false);

    // 300W PSU rejected in Guided using real 321W draw from evaluateBuild
    const lowPsu = placeCasePsu(s, 'psu_300w');
    expect(lowPsu.placed).toBe(false);
    expect(lowPsu.state.message).toContain('321W');
    expect(lowPsu.state.message).toContain('300W');

    // 650W PSU -> place & fasten 2 PSU screws
    s = placeCasePsu(s, 'psu').state;
    for (let i = 0; i < 2; i += 1) {
      s = placePsuScrew(s).state;
      expect(assertScrewSingleLocationInvariant(s.caseState, DEFAULT_CASE)).toBe(true);
      s = fastenPsuScrew(s).state;
      expect(assertScrewSingleLocationInvariant(s.caseState, DEFAULT_CASE)).toBe(true);
    }
    expect(s.caseState.psuStatus).toBe('psu_secured');
    expect(s.psu).toBe(true);

    // GPU bracket screw -> bracket_secured
    s = placeGpuBracketScrew(s).state;
    expect(assertScrewSingleLocationInvariant(s.caseState, DEFAULT_CASE)).toBe(true);
    s = fastenGpuBracketScrew(s).state;
    expect(assertScrewSingleLocationInvariant(s.caseState, DEFAULT_CASE)).toBe(true);

    expect(s.gpuState.status).toBe('bracket_secured');
    expect(s.gpuState.bracketSecured).toBe(true);

    // Connect required power cables + run POST -> 12 / 12
    s = connectCablePsu(s, 'cable_atx_24', 'PSU_24PIN').state;
    s = connectCableHeader(s, 'cable_atx_24', 'HEADER_24PIN').state;
    s = connectCablePsu(s, 'cable_eps_8', 'PSU_EPS').state;
    s = connectCableHeader(s, 'cable_eps_8', 'HEADER_EPS').state;
    s = connectCablePsu(s, 'cable_pcie_8', 'PSU_PCIE').state;
    s = connectCableHeader(s, 'cable_pcie_8', 'HEADER_PCIE').state;
    s = runPowerOn(s).state;

    expect(s.bootPassed).toBe(true);
    expect(installedPcPartsCount(s)).toBe(TOTAL_PC_STEPS);
    expect(isPcBuildComplete(s)).toBe(true);
  });

  it('blocks lowering on clearance errors in Guided, and recovers via swaps with full state reset', () => {
    let s = enterCaseStage(
      buildCompleteBoard('guided', 'cooler_tall_am5', 'gpu_long_x16'),
    ).state;
    s = selectCase(s, 'case_atx_mid').state;
    s = installIoShield(s).state;

    // Lowering blocked with clearance numbers AND naming both parts to swap
    const blocked = lowerBoard(s);
    expect(blocked.placed).toBe(false);
    expect(blocked.state.message).toContain('175mm');
    expect(blocked.state.message).toContain('165mm');
    expect(blocked.state.message).toContain('340mm');
    expect(blocked.state.message).toContain('320mm');
    expect(blocked.state.message).toMatch(/CPU cooler/i);
    expect(blocked.state.message).toMatch(/graphics card/i);

    // Swap cooler -> full reset of paste and cooler mount
    let swapped = swapCooler(blocked.state);
    expect(swapped.placed).toBe(true);
    expect(swapped.state.stage).toBe('board');
    expect(swapped.state.cooler).toBe(false);
    expect(swapped.state.installedCoolerId).toBeNull();
    expect(swapped.state.thermalPaste).toBe('none');
    expect(swapped.state.coolerWarnings).toEqual([]);
    expect(isBoardStageComplete(swapped.state)).toBe(false);

    // Reapply paste + install standard cooler
    s = applyThermalPaste(swapped.state, 600).state;
    s = placePart(s, 'COOLER', 'cooler').state;
    expect(s.installedCoolerId).toBe('cooler');

    // Swap GPU -> full reset of GPU state and latch
    swapped = swapGpu(s);
    expect(swapped.placed).toBe(true);
    expect(swapped.state.stage).toBe('board');
    expect(swapped.state.gpu).toBe(false);
    expect(swapped.state.gpuState).toEqual({
      status: 'latch_closed',
      installedGpuId: null,
      bracketSecured: false,
    });
    expect(isBoardStageComplete(swapped.state)).toBe(false);

    // Install standard 260mm GPU
    s = toggleGpuLatch(swapped.state).state;
    s = placePart(s, 'PCIE', 'gpu').state;
    s = seatGpuCard(s).state;
    expect(s.gpuState.installedGpuId).toBe('gpu');
    expect(isBoardStageComplete(s)).toBe(true);

    // Return to case stage -> now lowers cleanly onto ATX Mid-Tower standoffs!
    s = enterCaseStage(s).state;
    const lowered = lowerBoard(s);
    expect(lowered.placed).toBe(true);
    expect(lowered.state.caseState.boardStatus).toBe('board_placed');
    expect(lowered.state.buildErrors).toEqual([]);

    // Once lowered, swapping cooler/GPU or returning to board is locked
    expect(returnToBoardStage(lowered.state).placed).toBe(false);
    expect(swapCooler(lowered.state).placed).toBe(false);
    expect(swapGpu(lowered.state).placed).toBe(false);
  });

  it('allows Sandbox skips and mismatches while recording warnings, errors, step 7 warning, and review', () => {
    let s = enterCaseStage(
      buildCompleteBoard('sandbox', 'cooler_tall_am5', 'gpu'),
    ).state;
    s = selectCase(s, 'case_atx_mid').state;

    // Lower board WITHOUT I/O shield and WITH tall 175mm cooler -> allowed in Sandbox
    const lowered = lowerBoard(s);
    expect(lowered.placed).toBe(true);
    s = lowered.state;
    expect(s.caseState.ioShieldSkippedInSandbox).toBe(true);
    expect(s.buildWarnings).toContain("I/O shield missing: the rear ports won't fit flush");
    expect(s.buildErrors.some((e) => e.includes('175mm') && e.includes('165mm'))).toBe(true);

    // Step 7 is marked complete WITH a warning flag in progress flags
    expect(derivePcStepFlags(s)[6]).toBe(true);
    expect(derivePcStepWarnings(s)[6]).toBe(true);

    // Fasten 4 board screws
    for (let i = 0; i < 4; i += 1) {
      s = fastenBoardScrew(placeBoardScrew(s).state).state;
    }

    // Install 300W PSU in Sandbox -> allowed with error recorded
    const psuRes = placeCasePsu(s, 'psu_300w');
    expect(psuRes.placed).toBe(true);
    s = psuRes.state;
    expect(s.buildErrors.some((e) => e.includes('322W') && e.includes('300W'))).toBe(true);
    for (let i = 0; i < 2; i += 1) {
      s = fastenPsuScrew(placePsuScrew(s).state).state;
    }

    // Fasten GPU bracket and connect cables -> 300W PSU triggers power_budget NO POST
    s = fastenGpuBracketScrew(placeGpuBracketScrew(s).state).state;
    s = connectCablePsu(s, 'cable_atx_24', 'PSU_24PIN').state;
    s = connectCableHeader(s, 'cable_atx_24', 'HEADER_24PIN').state;
    s = connectCablePsu(s, 'cable_eps_8', 'PSU_EPS').state;
    s = connectCableHeader(s, 'cable_eps_8', 'HEADER_EPS').state;
    s = connectCablePsu(s, 'cable_pcie_8', 'PSU_PCIE').state;
    s = connectCableHeader(s, 'cable_pcie_8', 'HEADER_PCIE').state;
    s = runPowerOn(s).state;
    expect(s.bootPassed).toBe(false);
    expect(s.bootResult?.failedStage).toBe('power_budget');
    expect(s.bootResult?.diagnosticLed).toBe('PSU');

    // Swap 300W PSU -> 650W PSU, re-screw & reconnect -> POST succeeds while preserving cooler error & I/O shield warning
    s = swapCasePsu(s).state;
    s = placeCasePsu(s, 'psu').state;
    for (let i = 0; i < 2; i += 1) {
      s = fastenPsuScrew(placePsuScrew(s).state).state;
    }
    s = connectCablePsu(s, 'cable_atx_24', 'PSU_24PIN').state;
    s = connectCableHeader(s, 'cable_atx_24', 'HEADER_24PIN').state;
    s = connectCablePsu(s, 'cable_eps_8', 'PSU_EPS').state;
    s = connectCableHeader(s, 'cable_eps_8', 'HEADER_EPS').state;
    s = connectCablePsu(s, 'cable_pcie_8', 'PSU_PCIE').state;
    s = connectCableHeader(s, 'cable_pcie_8', 'HEADER_PCIE').state;
    s = runPowerOn(s).state;

    expect(s.bootPassed).toBe(true);
    expect(isPcBuildComplete(s)).toBe(true);

    const summary = summarizePcBuild(s, 'Alex');
    expect(summary.partsValue).toBe('12 / 12');
    expect(
      summary.review.some(
        ([k, v]) => k === 'Build warning' && v === "I/O shield missing: the rear ports won't fit flush",
      ),
    ).toBe(true);
    expect(
      summary.review.some(([k, v]) => k === 'Compatibility issue' && v.includes('175mm')),
    ).toBe(true);
    expect(
      summary.review.some(([k, v]) => k === 'POST & thermals' && v.includes('°C')),
    ).toBe(true);
  });

  it('guarantees DEFAULT_MOTHERBOARD has Micro-ATX formFactor for case checks', () => {
    expect(DEFAULT_MOTHERBOARD.formFactor).toBe('Micro-ATX');
  });

  it('strips wrong-bay location hints in placeCasePart when hideHints is true', () => {
    let s = enterCaseStage(buildCompleteBoard('guided', 'cooler', 'gpu')).state;
    s = selectCase(s, 'case_atx_mid').state;

    const guidedWrong = placeCasePart(s, 'IO_CUTOUT', 'psu');
    expect(guidedWrong.placed).toBe(false);
    expect(guidedWrong.state.message).toContain('Rear I/O shield');

    const timedWrong = placeCasePart(s, 'IO_CUTOUT', 'psu', undefined, undefined, {
      hideHints: true,
    });
    expect(timedWrong.placed).toBe(false);
    expect(timedWrong.state.bad).toBe(1);
    expect(timedWrong.state.message).toBe('Not there. That part does not belong in this bay.');
  });
});

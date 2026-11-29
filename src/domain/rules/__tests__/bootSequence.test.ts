import { describe, expect, it } from 'vitest';
import {
  applyBootFix,
  bootSequence,
  computeCpuTempC,
  runPowerOn,
  unmountBoardForFailedPost,
} from '../bootSequence';
import {
  connectCableHeader,
  connectCablePsu,
  unplugCable,
} from '../cableConnections';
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
import { evaluateBuild } from '../compatibilityEngine';
import {
  applyThermalPaste,
  createInitialPcState,
  enterCaseStage,
  fastenM2Screw,
  placePart,
  pressM2Flat,
  removeM2Screw,
  rotateCpuPart,
  scorePcBuild,
  seatGpuCard,
  seatRamStick,
  toggleCpuLever,
  toggleGpuLatch,
  toggleRamClips,
} from '../pcBuild';
import type { BootStageId, PcBuildMode, PcBuildState } from '../../../types/streakbyte';

function buildBoardInCaseWithoutPsu(mode: PcBuildMode = 'guided'): PcBuildState {
  let s = createInitialPcState({ initialCpuRotation: 90, buildMode: mode });
  s = toggleCpuLever(s).state;
  s = rotateCpuPart(s);
  s = rotateCpuPart(s);
  s = rotateCpuPart(s);
  s = placePart(s, 'CPU', 'cpu_am5').state;
  s = toggleCpuLever(s).state;
  s = applyThermalPaste(s, 600).state;
  s = placePart(s, 'COOLER', 'cooler').state;
  for (const slot of ['A2', 'B2'] as const) {
    s = toggleRamClips(s, slot).state;
    s = placePart(s, slot, 'ram').state;
    s = seatRamStick(s, slot).state;
  }
  s = removeM2Screw(s).state;
  s = placePart(s, 'M2', 'm2').state;
  s = pressM2Flat(s).state;
  s = placePart(s, 'M2', 'm2_screw').state;
  s = fastenM2Screw(s).state;
  s = toggleGpuLatch(s).state;
  s = placePart(s, 'PCIE', 'gpu').state;
  s = seatGpuCard(s).state;

  s = enterCaseStage(s).state;
  s = selectCase(s, 'case_atx_mid').state;
  s = installIoShield(s).state;
  s = lowerBoard(s).state;
  for (let i = 0; i < 4; i += 1) {
    s = fastenBoardScrew(placeBoardScrew(s).state).state;
  }
  return fastenGpuBracketScrew(placeGpuBracketScrew(s).state).state;
}

function buildReadyRig(mode: PcBuildMode = 'guided', psuId: 'psu' | 'psu_300w' = 'psu'): PcBuildState {
  let s = buildBoardInCaseWithoutPsu(mode);
  s = placeCasePsu(s, psuId).state;
  for (let i = 0; i < 2; i += 1) {
    s = fastenPsuScrew(placePsuScrew(s).state).state;
  }

  s = connectCablePsu(s, 'cable_atx_24', 'PSU_24PIN').state;
  s = connectCableHeader(s, 'cable_atx_24', 'HEADER_24PIN').state;
  s = connectCablePsu(s, 'cable_eps_8', 'PSU_EPS').state;
  s = connectCableHeader(s, 'cable_eps_8', 'HEADER_EPS').state;
  s = connectCablePsu(s, 'cable_pcie_8', 'PSU_PCIE').state;
  s = connectCableHeader(s, 'cable_pcie_8', 'HEADER_PCIE').state;
  return s;
}

function finishCaseRemount(boardFixed: PcBuildState): PcBuildState {
  let cur = enterCaseStage(boardFixed).state;
  if (cur.caseState.boardStatus === 'not_placed') {
    cur = lowerBoard(cur).state;
    for (let i = 0; i < 4; i += 1) {
      cur = fastenBoardScrew(placeBoardScrew(cur).state).state;
    }
  }
  if (cur.caseState.psuStatus !== 'psu_secured') {
    if (cur.caseState.psuStatus === 'not_placed') {
      cur = placeCasePsu(cur, 'psu').state;
    }
    for (let i = 0; i < 2; i += 1) {
      cur = fastenPsuScrew(placePsuScrew(cur).state).state;
    }
  }
  if (!cur.gpuState.bracketSecured) {
    cur = fastenGpuBracketScrew(placeGpuBracketScrew(cur).state).state;
  }
  if (cur.cables.cable_atx_24.status !== 'fully_connected') {
    cur = connectCablePsu(cur, 'cable_atx_24', 'PSU_24PIN').state;
    cur = connectCableHeader(cur, 'cable_atx_24', 'HEADER_24PIN').state;
  }
  if (cur.cables.cable_eps_8.status !== 'fully_connected') {
    cur = connectCablePsu(cur, 'cable_eps_8', 'PSU_EPS').state;
    cur = connectCableHeader(cur, 'cable_eps_8', 'HEADER_EPS').state;
  }
  if (cur.cables.cable_pcie_8.status !== 'fully_connected') {
    cur = connectCablePsu(cur, 'cable_pcie_8', 'PSU_PCIE').state;
    cur = connectCableHeader(cur, 'cable_pcie_8', 'HEADER_PCIE').state;
  }
  return cur;
}

describe('bootSequence & runPowerOn rules', () => {
  it('computes CPU temperature across all thermal paste states using JSON coefficients', () => {
    const base = buildReadyRig();
    expect(computeCpuTempC({ ...base, thermalPaste: 'good' })).toBe(43);
    expect(computeCpuTempC({ ...base, thermalPaste: 'too_much' })).toBe(47);
    expect(computeCpuTempC({ ...base, thermalPaste: 'too_little' })).toBe(75);
    expect(computeCpuTempC({ ...base, thermalPaste: 'none' })).toBe(91);
  });

  it('evaluates every POST check for pass, warning, and fail with minimal fixture states', () => {
    const clean = buildReadyRig('sandbox');

    // 1. Clean POST
    const passRes = bootSequence(clean, evaluateBuild(clean));
    expect(passRes.outcome).toBe('boot_ok');
    expect(passRes.healthScore).toBe(100);
    expect(passRes.stages.every((st) => st.status === 'ok')).toBe(true);

    // Power fail (missing 24-pin ATX) -> no LED
    const no24Pin = unplugCable(clean, 'cable_atx_24').state;
    const powerFail = bootSequence(no24Pin, evaluateBuild(no24Pin));
    expect(powerFail.outcome).toBe('no_post');
    expect(powerFail.failedStage).toBe('power');
    expect(powerFail.diagnosticLed).toBeUndefined();

    // Power warning (half-connected extra cable at PSU only)
    const halfCable = connectCablePsu(clean, 'cable_sata', 'PSU_SATA').state;
    const powerWarn = bootSequence(halfCable, evaluateBuild(halfCable));
    expect(powerWarn.outcome).toBe('boot_ok_with_warnings');
    expect(powerWarn.stages[0].status).toBe('warning');

    // CPU fail
    const noCpu: PcBuildState = { ...clean, cpu: false, cpuSocketState: 'lever_down' };
    const cpuFail = bootSequence(noCpu, evaluateBuild(noCpu));
    expect(cpuFail.outcome).toBe('no_post');
    expect(cpuFail.failedStage).toBe('cpu');
    expect(cpuFail.diagnosticLed).toBe('CPU');

    // Memory fail (0 sticks) vs warning (single-channel)
    const noRam: PcBuildState = {
      ...clean,
      ram: {},
      ramSlots: {
        A1: 'clips_closed',
        A2: 'clips_closed',
        B1: 'clips_closed',
        B2: 'clips_closed',
      },
    };
    const ramFail = bootSequence(noRam, evaluateBuild(noRam));
    expect(ramFail.failedStage).toBe('memory');
    expect(ramFail.diagnosticLed).toBe('DRAM');

    const singleRam: PcBuildState = {
      ...clean,
      ram: { A2: true },
      ramSlots: { A1: 'clips_closed', A2: 'seated', B1: 'clips_closed', B2: 'clips_closed' },
    };
    const ramWarn = bootSequence(singleRam, evaluateBuild(singleRam));
    expect(ramWarn.outcome).toBe('boot_ok_with_warnings');
    expect(ramWarn.stages[2].status).toBe('warning');

    // VGA fail (missing GPU & missing PCIe power)
    const noGpu: PcBuildState = {
      ...clean,
      gpu: false,
      gpuState: { status: 'latch_open', installedGpuId: null, bracketSecured: false },
    };
    expect(bootSequence(noGpu, evaluateBuild(noGpu)).diagnosticLed).toBe('VGA');
    const noPciePower = unplugCable(clean, 'cable_pcie_8').state;
    const vgaPowerFail = bootSequence(noPciePower, evaluateBuild(noPciePower));
    expect(vgaPowerFail.failedStage).toBe('graphics');
    expect(vgaPowerFail.diagnosticLed).toBe('VGA');

    // Storage pass / warning (flat/angled) / fail (missing)
    const unsecuredM2: PcBuildState = {
      ...clean,
      m2: false,
      m2State: { status: 'ssd_flat', screwLocation: 'tray' },
    };
    const storageWarn = bootSequence(unsecuredM2, evaluateBuild(unsecuredM2));
    expect(storageWarn.outcome).toBe('boot_ok_with_warnings');
    expect(storageWarn.stages[4].status).toBe('warning');

    const noM2: PcBuildState = {
      ...clean,
      m2: false,
      m2State: { status: 'screw_removed', screwLocation: 'tray' },
    };
    const storageFail = bootSequence(noM2, evaluateBuild(noM2));
    expect(storageFail.failedStage).toBe('storage');
    expect(storageFail.diagnosticLed).toBe('BOOT');

    // Thermals fail (no cooler) and warnings (none / too_little / too_much paste)
    const noCooler: PcBuildState = { ...clean, cooler: false, installedCoolerId: null };
    const thermFail = bootSequence(noCooler, evaluateBuild(noCooler));
    expect(thermFail.failedStage).toBe('thermals');
    expect(thermFail.diagnosticLed).toBe('CPU');

    for (const paste of ['none', 'too_little', 'too_much'] as const) {
      const w = bootSequence({ ...clean, thermalPaste: paste }, evaluateBuild(clean));
      expect(w.outcome).toBe('boot_ok_with_warnings');
      expect(w.stages[5].status).toBe('warning');
    }

    // Power budget fail with 300W PSU
    const rig300 = buildReadyRig('sandbox', 'psu_300w');
    const budgetFail = bootSequence(rig300, evaluateBuild(rig300));
    expect(budgetFail.failedStage).toBe('power_budget');
    expect(budgetFail.diagnosticLed).toBe('PSU');
    expect(budgetFail.stages[6].explanation).toBe('System draw 321 W exceeds the 300 W PSU.');
  });

  it('never double-penalizes repeated Try again clicks in Guided and never penalizes POST failures in Sandbox', () => {
    const guidedPsuFail: PcBuildState = {
      ...buildReadyRig('guided'),
      caseState: { ...buildReadyRig('guided').caseState, installedPsuId: 'psu_300w' },
    };
    const badStart = guidedPsuFail.bad;
    const try1 = runPowerOn(guidedPsuFail);
    expect(try1.placed).toBe(false);
    expect(try1.state.bad).toBe(badStart + 1);
    expect(try1.state.failedBootStages).toEqual(['power_budget']);

    // Repeating Try again on the same failed stage does not increment bad again
    const try2 = runPowerOn(try1.state);
    expect(try2.state.bad).toBe(badStart + 1);

    // Sandbox failed boots never increment bad
    const sandboxRig = buildReadyRig('sandbox', 'psu_300w');
    const sb1 = runPowerOn(sandboxRig);
    const sb2 = runPowerOn(sb1.state);
    expect(sb1.state.bad).toBe(sandboxRig.bad);
    expect(sb2.state.bad).toBe(sandboxRig.bad);
  });

  it('allows entering case stage early only in Sandbox, and keeps boot_ok_with_warnings as booted without auto-completing view', () => {
    const guidedIncomplete = createInitialPcState({ initialCpuRotation: 0, buildMode: 'guided' });
    expect(enterCaseStage(guidedIncomplete).placed).toBe(false);

    const sandboxIncomplete = createInitialPcState({ initialCpuRotation: 0, buildMode: 'sandbox' });
    expect(enterCaseStage(sandboxIncomplete).placed).toBe(true);

    // boot_ok_with_warnings -> bootPassed = true, score reflects 12/12
    const warnRig: PcBuildState = { ...buildReadyRig('sandbox'), thermalPaste: 'too_much' };
    const bootRes = runPowerOn(warnRig);
    expect(bootRes.placed).toBe(true);
    expect(bootRes.state.bootPassed).toBe(true);
    expect(bootRes.state.bootResult?.outcome).toBe('boot_ok_with_warnings');
    expect(scorePcBuild(bootRes.state).accuracyPct).toBe(100);
  });

  it('gates unmountBoardForFailedPost strictly to no_post and restores consistent board/tray state', () => {
    const clean = buildReadyRig('sandbox');
    expect(unmountBoardForFailedPost(clean).placed).toBe(false);

    const noCpu: PcBuildState = { ...clean, cpu: false, cpuSocketState: 'lever_down' };
    const failed = runPowerOn(noCpu).state;
    expect(failed.bootResult?.outcome).toBe('no_post');

    const unmounted = unmountBoardForFailedPost(failed);
    expect(unmounted.placed).toBe(true);
    expect(unmounted.state.stage).toBe('board');
    expect(unmounted.state.caseState.boardStatus).toBe('not_placed');
    expect(Object.values(unmounted.state.caseState.boardScrews).every((v) => v === 'tray')).toBe(true);
    expect(Object.values(unmounted.state.caseState.gpuBracketScrew).every((v) => v === 'tray')).toBe(true);
    expect(unmounted.state.gpuState.bracketSecured).toBe(false);
    expect(Object.values(unmounted.state.cables).every((c) => c.status === 'in_tray')).toBe(true);
  });

  it('verifies a complete working recovery path via applyBootFix for every POST failure reason in both Guided and Sandbox', () => {
    const failureCases: Array<{
      name: string;
      stage: BootStageId;
      setup: (mode: PcBuildMode) => PcBuildState;
      recover: (s: PcBuildState) => PcBuildState;
    }> = [
      {
        name: 'power (missing PSU / PSU not secured)',
        stage: 'power',
        setup: (mode) => buildBoardInCaseWithoutPsu(mode),
        recover: (s) => {
          let cur = applyBootFix(s).state;
          cur = finishCaseRemount(cur);
          return runPowerOn(cur).state;
        },
      },
      {
        name: 'power (missing 24-pin ATX cable)',
        stage: 'power',
        setup: (mode) => unplugCable(buildReadyRig(mode), 'cable_atx_24').state,
        recover: (s) => {
          let cur = applyBootFix(s).state;
          cur = connectCablePsu(cur, 'cable_atx_24', 'PSU_24PIN').state;
          cur = connectCableHeader(cur, 'cable_atx_24', 'HEADER_24PIN').state;
          return runPowerOn(cur).state;
        },
      },
      {
        name: 'power_budget (300W PSU overload)',
        stage: 'power_budget',
        setup: (mode) => {
          if (mode === 'sandbox') {
            return buildReadyRig('sandbox', 'psu_300w');
          }
          const guided = buildReadyRig('guided');
          return {
            ...guided,
            caseState: { ...guided.caseState, installedPsuId: 'psu_300w' },
          };
        },
        recover: (s) => {
          let cur = applyBootFix(s).state;
          cur = finishCaseRemount(cur);
          return runPowerOn(cur).state;
        },
      },
      {
        name: 'graphics (missing GPU PCIe power cable)',
        stage: 'graphics',
        setup: (mode) => unplugCable(buildReadyRig(mode), 'cable_pcie_8').state,
        recover: (s) => {
          let cur = applyBootFix(s).state;
          cur = connectCablePsu(cur, 'cable_pcie_8', 'PSU_PCIE').state;
          cur = connectCableHeader(cur, 'cable_pcie_8', 'HEADER_PCIE').state;
          return runPowerOn(cur).state;
        },
      },
      {
        name: 'graphics (missing GPU card)',
        stage: 'graphics',
        setup: (mode) => ({
          ...buildReadyRig(mode),
          gpu: false,
          gpuState: { status: 'latch_closed', installedGpuId: null, bracketSecured: false },
        }),
        recover: (s) => {
          let cur = applyBootFix(s).state;
          expect(cur.stage).toBe('board');
          cur = toggleGpuLatch(cur).state;
          cur = placePart(cur, 'PCIE', 'gpu').state;
          cur = seatGpuCard(cur).state;
          cur = finishCaseRemount(cur);
          return runPowerOn(cur).state;
        },
      },
      {
        name: 'cpu (missing CPU)',
        stage: 'cpu',
        setup: (mode) => ({
          ...buildReadyRig(mode),
          cpu: false,
          cpuSocketState: 'lever_down',
          installedCpuId: null,
        }),
        recover: (s) => {
          let cur = applyBootFix(s).state;
          expect(cur.stage).toBe('board');
          cur = toggleCpuLever(cur).state;
          while (cur.cpuRotation !== 0) cur = rotateCpuPart(cur);
          cur = placePart(cur, 'CPU', 'cpu_am5').state;
          cur = toggleCpuLever(cur).state;
          cur = finishCaseRemount(cur);
          return runPowerOn(cur).state;
        },
      },
      {
        name: 'memory (missing DDR5 RAM)',
        stage: 'memory',
        setup: (mode) => ({
          ...buildReadyRig(mode),
          ram: {},
          ramSlots: {
            A1: 'clips_closed',
            A2: 'clips_closed',
            B1: 'clips_closed',
            B2: 'clips_closed',
          },
        }),
        recover: (s) => {
          let cur = applyBootFix(s).state;
          expect(cur.stage).toBe('board');
          for (const slot of ['A2', 'B2'] as const) {
            cur = toggleRamClips(cur, slot).state;
            cur = placePart(cur, slot, 'ram').state;
            cur = seatRamStick(cur, slot).state;
          }
          cur = finishCaseRemount(cur);
          return runPowerOn(cur).state;
        },
      },
      {
        name: 'storage (missing M.2 SSD)',
        stage: 'storage',
        setup: (mode) => ({
          ...buildReadyRig(mode),
          m2: false,
          m2State: { status: 'screw_removed', screwLocation: 'tray' },
        }),
        recover: (s) => {
          let cur = applyBootFix(s).state;
          expect(cur.stage).toBe('board');
          cur = placePart(cur, 'M2', 'm2').state;
          cur = pressM2Flat(cur).state;
          cur = placePart(cur, 'M2', 'm2_screw').state;
          cur = fastenM2Screw(cur).state;
          cur = finishCaseRemount(cur);
          return runPowerOn(cur).state;
        },
      },
      {
        name: 'thermals (missing CPU cooler)',
        stage: 'thermals',
        setup: (mode) => ({ ...buildReadyRig(mode), cooler: false, installedCoolerId: null }),
        recover: (s) => {
          let cur = applyBootFix(s).state;
          expect(cur.stage).toBe('board');
          cur = placePart(cur, 'COOLER', 'cooler').state;
          cur = finishCaseRemount(cur);
          return runPowerOn(cur).state;
        },
      },
    ];

    for (const mode of ['guided', 'sandbox'] as const) {
      for (const testCase of failureCases) {
        const broken = testCase.setup(mode);
        const powerRes = runPowerOn(broken);
        const evaluated = powerRes.state.bootResult
          ? powerRes.state
          : { ...broken, bootResult: bootSequence(broken, evaluateBuild(broken)) };

        expect(evaluated.bootResult?.outcome, `${mode} / ${testCase.name}`).toBe('no_post');
        expect(evaluated.bootResult?.failedStage, `${mode} / ${testCase.name}`).toBe(testCase.stage);

        const fixed = testCase.recover(evaluated);
        expect(fixed.bootPassed, `${mode} / ${testCase.name} recovered`).toBe(true);
        expect(fixed.bootResult?.outcome, `${mode} / ${testCase.name} outcome`).toBe('boot_ok');
      }
    }
  });
});

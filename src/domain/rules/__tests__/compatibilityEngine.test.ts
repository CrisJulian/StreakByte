import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CASE,
  DEFAULT_MOTHERBOARD,
  getCaseById,
  getComponentById,
  PC_COMPONENTS,
} from '../../../data/pcLabData';
import {
  calculateTotalPowerDraw,
  checkCaseFormFactor,
  checkCoolerHeightClearance,
  checkGpuLengthClearance,
  checkIoShield,
  checkPsuConnectors,
  checkPsuWattage,
  evaluateBuild,
  type CaseClearanceSpec,
} from '../compatibilityEngine';
import {
  applyThermalPaste,
  createInitialPcState,
  fastenM2Screw,
  placeM2Screw,
  placePart,
  pressM2Flat,
  removeM2Screw,
  rotateCpuPart,
  seatGpuCard,
  seatRamStick,
  toggleCpuLever,
  toggleGpuLatch,
  toggleRamClips,
} from '../pcBuild';

describe('compatibilityEngine', () => {
  const cpu = getComponentById('cpu_am5')!;
  const cooler = getComponentById('cooler')!;
  const ram = getComponentById('ram')!;
  const m2 = getComponentById('m2')!;
  const gpu = getComponentById('gpu')!;
  const psu = getComponentById('psu')!;

  it('calculates total power draw from component JSON specs', () => {
    // 65 (CPU) + 5 (cooler) + 5*2 (2x RAM) + 6 (M.2) + 200 (GPU) + 35 (AM5 board base) = 321W
    const total = calculateTotalPowerDraw([cpu, cooler, ram, m2, gpu, psu], {
      ramStickCount: 2,
      motherboardBaseW: DEFAULT_MOTHERBOARD.basePowerDrawW,
    });
    expect(total).toBe(321);
  });

  it('checks GPU length and CPU cooler height clearances against a case spec', () => {
    const tightCase: CaseClearanceSpec = {
      name: 'Compact ITX Case',
      maxGpuLengthMm: 250,
      maxCoolerHeightMm: 140,
    };
    const roomyCase: CaseClearanceSpec = {
      name: 'ATX Mid Tower',
      maxGpuLengthMm: 320,
      maxCoolerHeightMm: 165,
    };

    const gpuTooLong = checkGpuLengthClearance(gpu, tightCase);
    expect(gpuTooLong?.severity).toBe('error');
    expect(gpuTooLong?.explanation).toContain('260mm');
    expect(gpuTooLong?.explanation).toContain('250mm');
    expect(checkGpuLengthClearance(gpu, roomyCase)).toBeNull();

    const tallCooler = { ...cooler, dimensionsMm: { l: 120, w: 120, h: 158 } };
    const coolerTooTall = checkCoolerHeightClearance(tallCooler, tightCase);
    expect(coolerTooTall?.severity).toBe('error');
    expect(coolerTooTall?.explanation).toContain('158mm');
    expect(checkCoolerHeightClearance(cooler, tightCase)).toBeNull();

    // Boundary tests at exact ATX Mid-Tower limits (320mm GPU, 165mm cooler) and 1mm over
    expect(
      checkGpuLengthClearance({ ...gpu, lengthMm: 320, dimensionsMm: { l: 320, w: 120, h: 45 } }, DEFAULT_CASE),
    ).toBeNull();
    const gpuOverBy1 = checkGpuLengthClearance(
      { ...gpu, lengthMm: 321, dimensionsMm: { l: 321, w: 120, h: 45 } },
      DEFAULT_CASE,
    );
    expect(gpuOverBy1?.severity).toBe('error');
    expect(gpuOverBy1?.explanation).toContain('321mm');

    expect(
      checkCoolerHeightClearance({ ...cooler, dimensionsMm: { l: 120, w: 120, h: 165 } }, DEFAULT_CASE),
    ).toBeNull();
    const coolerOverBy1 = checkCoolerHeightClearance(
      { ...cooler, dimensionsMm: { l: 120, w: 120, h: 166 } },
      DEFAULT_CASE,
    );
    expect(coolerOverBy1?.severity).toBe('error');
    expect(coolerOverBy1?.explanation).toContain('166mm');

    // Form factor & missing I/O shield rules
    const itx = getCaseById('case_itx_compact')!;
    expect(checkCaseFormFactor(DEFAULT_MOTHERBOARD, DEFAULT_CASE)).toBeNull();
    const ffIssue = checkCaseFormFactor(DEFAULT_MOTHERBOARD, itx);
    expect(ffIssue?.severity).toBe('error');
    expect(ffIssue?.explanation).toMatch(/Micro-ATX board, which is too large.*Mini-ITX only/i);
    expect(
      checkIoShield({
        selectedCaseId: 'case_atx_mid',
        ioShieldInstalled: false,
        ioShieldSkippedInSandbox: true,
        boardStatus: 'board_placed',
        boardScrews: {},
        psuStatus: 'not_placed',
        installedPsuId: null,
        psuScrews: {},
        gpuBracketScrew: {},
      })?.explanation,
    ).toBe("I/O shield missing: the rear ports won't fit flush");
  });

  it('checks PSU wattage capacity at exact boundaries, headroom warning, and required power connectors', () => {
    expect(checkPsuWattage(321, psu)).toBeNull();
    // Exact boundary at 321W draw: 320W -> error, 321W -> warning (headroom), 385W (321*1.2=385) -> pass, 384W -> warning
    expect(checkPsuWattage(321, { ...psu, wattageW: 320 })?.severity).toBe('error');
    expect(checkPsuWattage(321, { ...psu, wattageW: 321 })?.severity).toBe('warning');
    expect(checkPsuWattage(321, { ...psu, wattageW: 384 })?.severity).toBe('warning');
    expect(checkPsuWattage(321, { ...psu, wattageW: 385 })).toBeNull();

    const lowWattPsu = { ...psu, wattageW: 300 };
    const insufficient = checkPsuWattage(321, lowWattPsu);
    expect(insufficient?.severity).toBe('error');

    const tightWattPsu = { ...psu, wattageW: 350 };
    const headroomWarn = checkPsuWattage(321, tightWattPsu);
    expect(headroomWarn?.severity).toBe('warning');

    expect(checkPsuConnectors(['24-pin ATX', '8-pin EPS', '8-pin PCIe'], psu)).toBeNull();
    const missingConn = checkPsuConnectors(['24-pin ATX', '16-pin 12VHPWR'], psu);
    expect(missingConn?.severity).toBe('error');
    expect(missingConn?.explanation).toContain('16-pin 12VHPWR');
  });

  it('evaluates full PC build state into structured errors, warnings, and totalPowerDrawW', () => {
    let s = toggleCpuLever(createInitialPcState({ initialCpuRotation: 90 })).state;
    while (s.cpuRotation !== 0) s = rotateCpuPart(s);
    s = toggleCpuLever(placePart(s, 'CPU', 'cpu_am5').state).state;
    s = applyThermalPaste(s, 100).state; // warning: overheat
    s = placePart(s, 'COOLER', 'cooler').state;
    s = seatRamStick(placePart(toggleRamClips(s, 'A1').state, 'A1', 'ram').state, 'A1').state;
    s = seatRamStick(placePart(toggleRamClips(s, 'B1').state, 'B1', 'ram').state, 'B1').state;
    s = pressM2Flat(placePart(removeM2Screw(s).state, 'M2', 'm2').state).state;
    s = fastenM2Screw(placeM2Screw(s).state).state;
    s = seatGpuCard(placePart(toggleGpuLatch(s).state, 'PCIE', 'gpu').state).state;

    // Rule: PSU cannot be placed during the Board stage
    const psuBlocked = placePart(s, 'CPU', 'psu');
    expect(psuBlocked.placed).toBe(false);
    expect(psuBlocked.state.message).toMatch(/Case stage/i);

    const result = evaluateBuild(psuBlocked.state, DEFAULT_MOTHERBOARD, PC_COMPONENTS, {
      name: 'Tight Mini Tower',
      maxGpuLengthMm: 240,
      maxCoolerHeightMm: 165,
    });
    expect(result.totalPowerDrawW).toBe(321);
    expect(result.errors.map((e) => e.id)).toEqual(['case-gpu-length']);
    expect(result.warnings.map((w) => w.id)).toEqual(['thermal-paste', 'ram-dual-channel']);
  });
});

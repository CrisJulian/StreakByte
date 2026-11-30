import { describe, expect, it } from 'vitest';
import { computeCablePath } from '../cablePath';
import {
  areRequiredCablesConnected,
  assertCableSingleLocationInvariant,
  connectCableHeader,
  connectCablePsu,
  deriveRequiredConnectors,
  getCableSubSteps,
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
import {
  applyThermalPaste,
  createInitialPcState,
  enterCaseStage,
  fastenM2Screw,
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
import type { PcBuildState } from '../../../types/streakbyte';

function prepareCaseWithPsu(psuId: 'psu' | 'psu_300w' = 'psu'): PcBuildState {
  let s = createInitialPcState({ initialCpuRotation: 90 });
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
  s = placeCasePsu(s, psuId).state;
  for (let i = 0; i < 2; i += 1) {
    s = fastenPsuScrew(placePsuScrew(s).state).state;
  }
  s = fastenGpuBracketScrew(placeGpuBracketScrew(s).state).state;
  return s;
}

describe('cablePath & cableConnections rules', () => {
  it('computes deterministic SVG cubic bezier paths with or without control points', () => {
    const d1 = computeCablePath({ x: 100, y: 300 }, { x: 400, y: 120 });
    const d2 = computeCablePath({ x: 100, y: 300 }, { x: 400, y: 120 });
    expect(d1).toBe(d2);
    expect(d1).toMatch(/^M 100 300 C /);

    const dCustom = computeCablePath(
      { x: 100, y: 300 },
      { x: 400, y: 120 },
      [{ x: 200, y: 350 }, { x: 350, y: 200 }],
    );
    expect(dCustom).toBe('M 100 300 C 200 350, 350 200, 400 120');
  });

  it('derives required connectors dynamically from board and installed components', () => {
    const empty = createInitialPcState({ initialCpuRotation: 0 });
    expect(deriveRequiredConnectors(empty)).toEqual(['24-pin ATX']);

    const full = prepareCaseWithPsu();
    expect(deriveRequiredConnectors(full)).toEqual(['24-pin ATX', '8-pin EPS', '8-pin PCIe']);
  });

  it('requires PSU before plugging cables and rejects headers before PSU end', () => {
    let s = enterCaseStage(createInitialPcState({ initialCpuRotation: 0, buildMode: 'sandbox' })).state;
    s = selectCase(s, 'case_atx_mid').state;

    const noPsu = connectCablePsu(s, 'cable_atx_24', 'PSU_24PIN');
    expect(noPsu.placed).toBe(false);
    expect(noPsu.state.message).toContain('Mount the power supply');

    const ready = prepareCaseWithPsu();
    const headerFirst = connectCableHeader(ready, 'cable_atx_24', 'HEADER_24PIN');
    expect(headerFirst.placed).toBe(false);
    expect(headerFirst.state.message).toContain('Plug 24-pin ATX Cable into the PSU port first');
  });

  it('connects standard 24-pin, EPS 8-pin, and PCIe 8-pin cables while preserving single-location invariant', () => {
    let s = prepareCaseWithPsu();
    const okBefore = s.ok;
    expect(assertCableSingleLocationInvariant(s.cables)).toBe(true);

    s = connectCablePsu(s, 'cable_atx_24', 'PSU_24PIN').state;
    expect(s.cables.cable_atx_24.status).toBe('psu_connected');
    expect(assertCableSingleLocationInvariant(s.cables)).toBe(true);

    s = connectCableHeader(s, 'cable_atx_24', 'HEADER_24PIN').state;
    expect(s.cables.cable_atx_24.status).toBe('fully_connected');
    expect(s.cablesStepCompleted).toBe(false);

    s = connectCablePsu(s, 'cable_eps_8', 'PSU_EPS').state;
    s = connectCableHeader(s, 'cable_eps_8', 'HEADER_EPS').state;

    s = connectCablePsu(s, 'cable_pcie_8', 'PSU_PCIE').state;
    s = connectCableHeader(s, 'cable_pcie_8', 'HEADER_PCIE').state;

    expect(s.cablesStepCompleted).toBe(true);
    expect(areRequiredCablesConnected(s)).toBe(true);
    expect(s.ok).toBe(okBefore + 1);
    expect(getCableSubSteps(s).every((sub) => sub.done)).toBe(true);
    expect(assertCableSingleLocationInvariant(s.cables)).toBe(true);

    // Unplugging returns cable cleanly to tray and keeps ok aligned
    const unplugged = unplugCable(s, 'cable_pcie_8');
    expect(unplugged.placed).toBe(true);
    expect(unplugged.state.cables.cable_pcie_8).toEqual({
      status: 'in_tray',
      psuPortId: null,
      headerId: null,
    });
    expect(unplugged.state.cablesStepCompleted).toBe(false);
    expect(unplugged.state.ok).toBe(okBefore);
  });

  it('accepts 4+4-pin EPS as valid alternate CPU cable on HEADER_EPS and rejects it on HEADER_PCIE', () => {
    let s = prepareCaseWithPsu();
    s = connectCablePsu(s, 'cable_atx_24', 'PSU_24PIN').state;
    s = connectCableHeader(s, 'cable_atx_24', 'HEADER_24PIN').state;

    // 4+4-pin EPS plugged into PSU EPS port
    const psuRes = connectCablePsu(s, 'cable_eps_4plus4', 'PSU_EPS');
    expect(psuRes.placed).toBe(true);

    // Trying it on empty GPU PCIe socket is rejected with pin-wiring warning
    const wrongGpu = connectCableHeader(psuRes.state, 'cable_eps_4plus4', 'HEADER_PCIE');
    expect(wrongGpu.placed).toBe(false);
    expect(wrongGpu.state.message).toContain('different pin wiring');

    // Seating it on HEADER_EPS succeeds, and PCIe 8-pin finishes all required cables
    const rightCpu = connectCableHeader(psuRes.state, 'cable_eps_4plus4', 'HEADER_EPS');
    expect(rightCpu.placed).toBe(true);
    let done = connectCablePsu(rightCpu.state, 'cable_pcie_8', 'PSU_PCIE').state;
    done = connectCableHeader(done, 'cable_pcie_8', 'HEADER_PCIE').state;
    expect(done.cablesStepCompleted).toBe(true);
    expect(areRequiredCablesConnected(done)).toBe(true);
  });

  it('rejects PCIe 8-pin into CPU EPS header, older 4-pin ATX12V on EPS header, and SATA decoy', () => {
    let s = prepareCaseWithPsu();

    // PCIe 8-pin plugged into PSU PCIe port, then mistakenly targeted at CPU EPS header
    s = connectCablePsu(s, 'cable_pcie_8', 'PSU_PCIE').state;
    const pcieIntoEps = connectCableHeader(s, 'cable_pcie_8', 'HEADER_EPS');
    expect(pcieIntoEps.placed).toBe(false);
    expect(pcieIntoEps.state.message).toContain('different +12V and ground pin wiring');
    expect(pcieIntoEps.state.message).toContain('damage hardware');

    // Older 4-pin ATX12V fits PSU EPS port, rejected at 8-pin board header accurately without claiming impossibility
    s = connectCablePsu(s, 'cable_atx12v_4', 'PSU_EPS').state;
    const atx12vRes = connectCableHeader(s, 'cable_atx12v_4', 'HEADER_EPS');
    expect(atx12vRes.placed).toBe(false);
    expect(atx12vRes.state.message).toContain('full 8-pin connection');
    expect(atx12vRes.state.message.toLowerCase()).not.toContain('never work');

    // SATA cable decoy fits SATA port but is rejected on board/GPU headers
    const sataWrongPsu = connectCablePsu(s, 'cable_sata', 'PSU_24PIN');
    expect(sataWrongPsu.placed).toBe(false);
    const sataAtPsu = connectCablePsu(s, 'cable_sata', 'PSU_SATA');
    expect(sataAtPsu.placed).toBe(true);
    const sataOnHeader = connectCableHeader(sataAtPsu.state, 'cable_sata', 'HEADER_24PIN');
    expect(sataOnHeader.placed).toBe(false);
    expect(sataOnHeader.state.message).toContain('storage drives');
  });
});

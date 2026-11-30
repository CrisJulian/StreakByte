import { describe, expect, it } from 'vitest';
import { DEFAULT_MOTHERBOARD, getComponentById, getSlotBySlotId } from '../../../data/pcLabData';
import type { CpuRotation, CpuSocketState } from '../../../types/streakbyte';
import {
  getCpuSubSteps,
  pickRandomMisalignedRotation,
  rotateCpuClockwise,
  transitionCpuSocket,
} from '../cpuSocket';

const cpuSlot = getSlotBySlotId(DEFAULT_MOTHERBOARD, 'CPU')!;
const am5Cpu = getComponentById('cpu_am5')!;
const lgaCpu = getComponentById('cpu_lga1700')!;

describe('cpuSocket state machine', () => {
  it('rejects dropping a CPU while lever is down', () => {
    const res = transitionCpuSocket('lever_down', {
      type: 'DROP_CPU',
      component: am5Cpu,
      slot: cpuSlot,
      cpuRotation: 0,
    });
    expect(res.nextState).toBe('lever_down');
    expect(res.error).toBe('Lift the lever first.');
  });

  it('toggles lever between lever_down and lever_up, and locks after cpu_placed', () => {
    const lifted = transitionCpuSocket('lever_down', { type: 'TOGGLE_LEVER' });
    expect(lifted).toEqual({ nextState: 'lever_up' });

    const lowered = transitionCpuSocket(lifted.nextState, { type: 'TOGGLE_LEVER' });
    expect(lowered).toEqual({ nextState: 'lever_down' });

    const locked = transitionCpuSocket('cpu_placed', { type: 'TOGGLE_LEVER' });
    expect(locked).toEqual({ nextState: 'locked' });

    const alreadyLocked = transitionCpuSocket('locked', { type: 'TOGGLE_LEVER' });
    expect(alreadyLocked.nextState).toBe('locked');
    expect(alreadyLocked.error).toMatch(/already locked/i);
  });

  it('rejects an incompatible LGA1700 decoy CPU when lever is up', () => {
    const res = transitionCpuSocket('lever_up', {
      type: 'DROP_CPU',
      component: lgaCpu,
      slot: cpuSlot,
      cpuRotation: 0,
    });
    expect(res.nextState).toBe('lever_up');
    expect(res.error).toContain('LGA1700');
    expect(res.error).toContain('AM5');
    expect(res.alignmentError).toBeUndefined();
  });

  it('rejects a misaligned AM5 CPU drop and accepts an aligned drop', () => {
    for (const rot of [90, 180, 270] as const) {
      const bad = transitionCpuSocket('lever_up', {
        type: 'DROP_CPU',
        component: am5Cpu,
        slot: cpuSlot,
        cpuRotation: rot,
      });
      expect(bad.nextState).toBe('lever_up');
      expect(bad.alignmentError).toBe(true);
      expect(bad.error).toBe(
        "Align the CPU triangle marker with the socket's corner triangle first.",
      );
    }

    const ok = transitionCpuSocket('lever_up', {
      type: 'DROP_CPU',
      component: am5Cpu,
      slot: cpuSlot,
      cpuRotation: 0,
    });
    expect(ok).toEqual({ nextState: 'cpu_placed' });
  });

  it('cycles CPU rotation through all 4 orientations and never picks 0 initially', () => {
    let rot: CpuRotation = 0;
    const seen: CpuRotation[] = [];
    for (let i = 0; i < 4; i += 1) {
      rot = rotateCpuClockwise(rot);
      seen.push(rot);
    }
    expect(seen).toEqual([90, 180, 270, 0]);

    for (const sample of [0, 0.2, 0.5, 0.8, 0.99]) {
      expect(pickRandomMisalignedRotation(() => sample)).not.toBe(0);
    }
  });

  it('blocks the CPU cooler until the socket reaches locked', () => {
    for (const s of ['lever_down', 'lever_up', 'cpu_placed'] as const) {
      const blocked = transitionCpuSocket(s, { type: 'DROP_COOLER' });
      expect(blocked.error).toBe('Lock the CPU first.');
    }
    const allowed = transitionCpuSocket('locked', { type: 'DROP_COOLER' });
    expect(allowed).toEqual({ nextState: 'locked' });
  });

  it('completes the full lift -> rotate -> place -> lock sequence without rendering', () => {
    let state: CpuSocketState = 'lever_down';
    let rot: CpuRotation = 90;

    state = transitionCpuSocket(state, { type: 'TOGGLE_LEVER' }).nextState;
    expect(state).toBe('lever_up');

    while (rot !== 0) {
      rot = rotateCpuClockwise(rot);
    }
    expect(rot).toBe(0);

    state = transitionCpuSocket(state, {
      type: 'DROP_CPU',
      component: am5Cpu,
      slot: cpuSlot,
      cpuRotation: rot,
    }).nextState;
    expect(state).toBe('cpu_placed');

    state = transitionCpuSocket(state, { type: 'TOGGLE_LEVER' }).nextState;
    expect(state).toBe('locked');

    expect(getCpuSubSteps(state).every((step) => step.done)).toBe(true);
  });
});

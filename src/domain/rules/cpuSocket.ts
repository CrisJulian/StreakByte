import type { MotherboardSlotData, PcComponentData } from '../../data/pcLabData';
import type { CpuRotation, CpuSocketState } from '../../types/streakbyte';
import { checkCompatibility } from './pcCompatibility';

export type CpuSocketAction =
  | { type: 'TOGGLE_LEVER' }
  | {
      type: 'DROP_CPU';
      component: PcComponentData;
      slot: MotherboardSlotData;
      cpuRotation: CpuRotation;
    }
  | { type: 'DROP_COOLER' };

export interface CpuSocketTransitionResult {
  nextState: CpuSocketState;
  error?: string;
  alignmentError?: boolean;
}

export interface CpuSubStep {
  id: 'lift_lever' | 'place_cpu' | 'lock_lever';
  label: string;
  done: boolean;
}

export const MISALIGNED_ROTATIONS: readonly CpuRotation[] = [90, 180, 270];

/** Picks a non-zero initial rotation so the user must align the CPU corner triangle. */
export function pickRandomMisalignedRotation(rng: () => number = Math.random): CpuRotation {
  const raw = Math.floor(rng() * MISALIGNED_ROTATIONS.length);
  const idx = Math.max(0, Math.min(MISALIGNED_ROTATIONS.length - 1, raw));
  return MISALIGNED_ROTATIONS[idx];
}

export function rotateCpuClockwise(rotation: CpuRotation): CpuRotation {
  return ((rotation + 90) % 360) as CpuRotation;
}

export function isCpuAligned(
  rotation: CpuRotation,
  requiredRotation: CpuRotation = 0,
): boolean {
  return rotation === requiredRotation;
}

export function isCpuLocked(state: CpuSocketState): boolean {
  return state === 'locked';
}

export function getCpuSubSteps(state: CpuSocketState): CpuSubStep[] {
  return [
    { id: 'lift_lever', label: 'Lift lever', done: state !== 'lever_down' },
    {
      id: 'place_cpu',
      label: 'Place CPU',
      done: state === 'cpu_placed' || state === 'locked',
    },
    { id: 'lock_lever', label: 'Lock lever', done: state === 'locked' },
  ];
}

/** Pure CPU socket state machine: (state, action) -> { nextState, error? }. */
export function transitionCpuSocket(
  state: CpuSocketState,
  action: CpuSocketAction,
): CpuSocketTransitionResult {
  switch (action.type) {
    case 'TOGGLE_LEVER': {
      if (state === 'lever_down') return { nextState: 'lever_up' };
      if (state === 'lever_up') return { nextState: 'lever_down' };
      if (state === 'cpu_placed') return { nextState: 'locked' };
      return { nextState: 'locked', error: 'CPU socket is already locked.' };
    }

    case 'DROP_CPU': {
      if (state === 'lever_down') {
        return { nextState: state, error: 'Lift the lever first.' };
      }
      if (state === 'cpu_placed' || state === 'locked') {
        return { nextState: state, error: 'That slot already has a part installed.' };
      }

      const compat = checkCompatibility(action.component, action.slot);
      if (!compat.compatible) {
        return { nextState: state, error: compat.reason };
      }

      const requiredRotation = action.slot.requiredRotation ?? 0;
      if (!isCpuAligned(action.cpuRotation, requiredRotation)) {
        return {
          nextState: state,
          error: "Align the CPU triangle marker with the socket's corner triangle first.",
          alignmentError: true,
        };
      }

      return { nextState: 'cpu_placed' };
    }

    case 'DROP_COOLER': {
      if (state !== 'locked') {
        return { nextState: state, error: 'Lock the CPU first.' };
      }
      return { nextState: state };
    }
  }
}

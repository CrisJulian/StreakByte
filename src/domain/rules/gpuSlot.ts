import type { MotherboardSlotData, PcComponentData } from '../../data/pcLabData';
import type { GpuSlotState } from '../../types/streakbyte';
import { checkCompatibility } from './pcCompatibility';

export type GpuSlotAction =
  | { type: 'TOGGLE_LATCH' }
  | { type: 'DROP_GPU'; component: PcComponentData; slot: MotherboardSlotData }
  | { type: 'PRESS_TO_SEAT' }
  | { type: 'SECURE_BRACKET' };

export interface GpuSlotTransitionResult {
  nextState: GpuSlotState;
  error?: string;
  warnings?: string[];
}

export interface GpuSubStep {
  id: 'open_latch' | 'place_gpu' | 'press_to_seat';
  label: string;
  done: boolean;
}

export function createInitialGpuState(): GpuSlotState {
  return {
    status: 'latch_closed',
    installedGpuId: null,
    bracketSecured: false,
  };
}

export function isGpuSeated(state: GpuSlotState): boolean {
  return state.status === 'seated' || state.status === 'bracket_secured';
}

export function getGpuSubSteps(state: GpuSlotState): GpuSubStep[] {
  return [
    {
      id: 'open_latch',
      label: 'Open latch',
      done: state.status !== 'latch_closed',
    },
    {
      id: 'place_gpu',
      label: 'Place GPU',
      done:
        state.status === 'placed_unseated' ||
        state.status === 'seated' ||
        state.status === 'bracket_secured',
    },
    {
      id: 'press_to_seat',
      label: 'Press to seat',
      done: state.status === 'seated' || state.status === 'bracket_secured',
    },
  ];
}

/** Pure PCIe x16 GPU slot state machine: (state, action) -> { nextState, error?, warnings? }. */
export function transitionGpuSlot(
  state: GpuSlotState,
  action: GpuSlotAction,
): GpuSlotTransitionResult {
  switch (action.type) {
    case 'TOGGLE_LATCH': {
      if (state.status === 'latch_closed') {
        return { nextState: { ...state, status: 'latch_open' } };
      }
      if (state.status === 'latch_open') {
        return { nextState: { ...state, status: 'latch_closed' } };
      }
      return {
        nextState: state,
        error: 'PCIe latch cannot be toggled while a card is in the slot.',
      };
    }

    case 'DROP_GPU': {
      if (
        state.status === 'placed_unseated' ||
        state.status === 'seated' ||
        state.status === 'bracket_secured'
      ) {
        return { nextState: state, error: 'That slot already has a part installed.' };
      }
      if (state.status === 'latch_closed') {
        return { nextState: state, error: 'Open the PCIe latch first.' };
      }
      const compat = checkCompatibility(action.component, action.slot);
      if (!compat.compatible) {
        return { nextState: state, error: compat.reason };
      }
      return {
        nextState: {
          status: 'placed_unseated',
          installedGpuId: action.component.id,
          bracketSecured: false,
        },
      };
    }

    case 'PRESS_TO_SEAT': {
      if (state.status === 'placed_unseated') {
        return {
          nextState: { ...state, status: 'seated', bracketSecured: false },
        };
      }
      if (state.status === 'seated' || state.status === 'bracket_secured') {
        return { nextState: state, error: 'Graphics card is already seated.' };
      }
      return {
        nextState: state,
        error: 'Place a compatible graphics card in the PCIe x16 slot first.',
      };
    }

    case 'SECURE_BRACKET': {
      if (state.status === 'bracket_secured') {
        return { nextState: state, error: 'GPU rear bracket is already secured.' };
      }
      if (state.status !== 'seated') {
        return {
          nextState: state,
          error: 'Seat the graphics card in the PCIe x16 slot before securing the bracket.',
        };
      }
      return {
        nextState: { ...state, status: 'bracket_secured', bracketSecured: true },
      };
    }
  }
}

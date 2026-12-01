import type { MotherboardSlotData, PcComponentData } from '../../data/pcLabData';
import type { RamSlotId, RamSlotState } from '../../types/streakbyte';
import { checkCompatibility } from './pcCompatibility';

export type RamSlotAction =
  | { type: 'TOGGLE_CLIPS' }
  | {
      type: 'DROP_RAM';
      component: PcComponentData;
      slot: MotherboardSlotData;
      totalCommittedSticks: number;
      maxSticks?: number;
    }
  | { type: 'PRESS_TO_SEAT' }
  | { type: 'REMOVE_RAM' };

export interface RamSlotTransitionResult {
  nextState: RamSlotState;
  error?: string;
  warnings?: string[];
}

export interface RamSubStep {
  id: 'open_clips' | 'place_stick' | 'press_to_seat';
  label: string;
  done: boolean;
}

export const RAM_SLOT_IDS: readonly RamSlotId[] = ['A1', 'A2', 'B1', 'B2'];

export function createInitialRamSlots(): Record<RamSlotId, RamSlotState> {
  return {
    A1: 'clips_closed',
    A2: 'clips_closed',
    B1: 'clips_closed',
    B2: 'clips_closed',
  };
}

export function committedRamCount(ramSlots: Record<RamSlotId, RamSlotState>): number {
  return RAM_SLOT_IDS.filter(
    (id) => ramSlots[id] === 'placed_unseated' || ramSlots[id] === 'seated',
  ).length;
}

export function seatedRamCount(ramSlots: Record<RamSlotId, RamSlotState>): number {
  return RAM_SLOT_IDS.filter((id) => ramSlots[id] === 'seated').length;
}

export function openedOrUsedRamCount(ramSlots: Record<RamSlotId, RamSlotState>): number {
  return RAM_SLOT_IDS.filter((id) => ramSlots[id] !== 'clips_closed').length;
}

/** Pure RAM dual-channel rule check against motherboard's ideal slots (e.g. A2 and B2). */
export function checkDualChannelRam(
  ramSlots: Record<RamSlotId, RamSlotState>,
  idealSlots: readonly RamSlotId[] = ['A2', 'B2'],
): { isDualChannel: boolean; warning?: string } {
  const seated = seatedRamCount(ramSlots);
  if (seated < 2) {
    return { isDualChannel: false };
  }
  const matched = idealSlots.every((id) => ramSlots[id] === 'seated');
  if (matched) {
    return { isDualChannel: true };
  }
  return {
    isDualChannel: false,
    warning: `For dual-channel, use slots ${idealSlots.join(' and ')}.`,
  };
}

export function getRamSubSteps(ramSlots: Record<RamSlotId, RamSlotState>): RamSubStep[] {
  const opened = Math.min(2, openedOrUsedRamCount(ramSlots));
  const committed = Math.min(2, committedRamCount(ramSlots));
  const seated = Math.min(2, seatedRamCount(ramSlots));
  return [
    { id: 'open_clips', label: `Open clips (${opened}/2)`, done: opened >= 2 },
    { id: 'place_stick', label: `Place stick (${committed}/2)`, done: committed >= 2 },
    { id: 'press_to_seat', label: `Press to seat (${seated}/2)`, done: seated >= 2 },
  ];
}

/** Pure RAM slot state machine: (state, action) -> { nextState, error?, warnings? }. */
export function transitionRamSlot(
  state: RamSlotState,
  action: RamSlotAction,
): RamSlotTransitionResult {
  switch (action.type) {
    case 'TOGGLE_CLIPS': {
      if (state === 'clips_closed') return { nextState: 'clips_open' };
      if (state === 'clips_open') return { nextState: 'clips_closed' };
      return {
        nextState: state,
        error: 'Clips cannot be toggled while a RAM stick is in the slot.',
      };
    }

    case 'DROP_RAM': {
      if (state === 'placed_unseated' || state === 'seated') {
        return { nextState: state, error: 'That slot already has a part installed.' };
      }
      const maxSticks = action.maxSticks ?? 2;
      if (action.totalCommittedSticks >= maxSticks) {
        return { nextState: state, error: 'Both RAM sticks are already installed.' };
      }
      if (state === 'clips_closed') {
        return { nextState: state, error: 'Open the clips first.' };
      }
      const compat = checkCompatibility(action.component, action.slot);
      if (!compat.compatible) {
        return { nextState: state, error: compat.reason };
      }
      return { nextState: 'placed_unseated' };
    }

    case 'PRESS_TO_SEAT': {
      if (state === 'placed_unseated') {
        return { nextState: 'seated' };
      }
      if (state === 'seated') {
        return { nextState: state, error: 'RAM stick is already seated.' };
      }
      return { nextState: state, error: 'Place a DDR5 RAM stick in this slot first.' };
    }

    case 'REMOVE_RAM': {
      if (state === 'placed_unseated' || state === 'seated') {
        return { nextState: 'clips_open' };
      }
      return { nextState: state, error: 'No RAM stick is installed in that slot.' };
    }
  }
}

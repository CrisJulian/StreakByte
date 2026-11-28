import type { MotherboardSlotData, PcComponentData } from '../../data/pcLabData';
import type { M2SlotState } from '../../types/streakbyte';
import { checkCompatibility } from './pcCompatibility';

export type M2SlotAction =
  | { type: 'REMOVE_SCREW' }
  | { type: 'DROP_SSD'; component: PcComponentData; slot: MotherboardSlotData }
  | { type: 'PRESS_FLAT' }
  | { type: 'PLACE_SCREW' }
  | { type: 'FASTEN_SCREW' };

export interface M2SlotTransitionResult {
  nextState: M2SlotState;
  error?: string;
  warnings?: string[];
}

export interface M2SubStep {
  id: 'remove_screw' | 'seat_ssd' | 'fasten_screw';
  label: string;
  done: boolean;
}

export function createInitialM2State(): M2SlotState {
  return {
    status: 'screw_installed',
    screwLocation: 'standoff',
  };
}

export function isM2Secured(state: M2SlotState): boolean {
  return state.status === 'secured';
}

export function getM2SubSteps(state: M2SlotState): M2SubStep[] {
  return [
    {
      id: 'remove_screw',
      label: 'Remove screw',
      done: state.status !== 'screw_installed',
    },
    {
      id: 'seat_ssd',
      label: 'Seat SSD',
      done: state.status === 'ssd_flat' || state.status === 'secured',
    },
    {
      id: 'fasten_screw',
      label: 'Fasten screw',
      done: state.status === 'secured',
    },
  ];
}

/** Pure M.2 slot state machine: (state, action) -> { nextState, error?, warnings? }. */
export function transitionM2Slot(
  state: M2SlotState,
  action: M2SlotAction,
): M2SlotTransitionResult {
  switch (action.type) {
    case 'REMOVE_SCREW': {
      if (state.status !== 'screw_installed' || state.screwLocation !== 'standoff') {
        return {
          nextState: state,
          error: 'No removable screw is currently installed in the M.2 standoff.',
        };
      }
      return {
        nextState: { status: 'screw_removed', screwLocation: 'tray' },
        warnings: [],
      };
    }

    case 'DROP_SSD': {
      if (state.status === 'screw_installed') {
        return { nextState: state, error: 'Remove the screw first.' };
      }
      if (state.status !== 'screw_removed') {
        return { nextState: state, error: 'That slot already has a part installed.' };
      }
      const compat = checkCompatibility(action.component, action.slot);
      if (!compat.compatible) {
        return { nextState: state, error: compat.reason };
      }
      return {
        nextState: { status: 'ssd_angled', screwLocation: 'tray' },
        warnings: [],
      };
    }

    case 'PRESS_FLAT': {
      if (state.status !== 'ssd_angled') {
        return { nextState: state, error: 'Insert an M.2 SSD into the slot first.' };
      }
      return {
        nextState: { status: 'ssd_flat', screwLocation: 'tray' },
        warnings: ['M.2 SSD is not secured.'],
      };
    }

    case 'PLACE_SCREW': {
      if (state.screwLocation !== 'tray') {
        return { nextState: state, error: 'The M.2 screw is already on the standoff.' };
      }
      if (state.status !== 'ssd_flat') {
        return {
          nextState: state,
          error: 'Seat the M.2 SSD flat over the standoff before placing the screw.',
        };
      }
      return {
        nextState: { status: 'ssd_flat', screwLocation: 'standoff' },
        warnings: ['M.2 SSD is not secured.'],
      };
    }

    case 'FASTEN_SCREW': {
      if (state.status === 'secured') {
        return { nextState: state, error: 'M.2 SSD is already secured.' };
      }
      if (state.status !== 'ssd_flat') {
        return { nextState: state, error: 'Seat the M.2 SSD flat over the standoff first.' };
      }
      if (state.screwLocation !== 'standoff') {
        return {
          nextState: state,
          error: 'Place the M.2 screw from the screw tray onto the standoff first.',
        };
      }
      return {
        nextState: { status: 'secured', screwLocation: 'standoff' },
        warnings: [],
      };
    }
  }
}

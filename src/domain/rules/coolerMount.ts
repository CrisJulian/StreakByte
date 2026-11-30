import type {
  MotherboardSlotData,
  PasteThresholdsMs,
  PcComponentData,
} from '../../data/pcLabData';
import type { CpuSocketState, ThermalPasteState } from '../../types/streakbyte';
import { checkCompatibility } from './pcCompatibility';

export interface CoolerMountState {
  paste: ThermalPasteState;
  mounted: boolean;
}

export type CoolerMountAction =
  | {
      type: 'APPLY_PASTE';
      cpuSocketState: CpuSocketState;
      durationMs?: number;
      thresholds: PasteThresholdsMs;
    }
  | { type: 'WIPE_PASTE' }
  | {
      type: 'MOUNT_COOLER';
      cpuSocketState: CpuSocketState;
      component: PcComponentData;
      slot: MotherboardSlotData;
    };

export interface CoolerMountTransitionResult {
  nextState: CoolerMountState;
  error?: string;
  warnings?: string[];
}

export interface CoolerSubStep {
  id: 'apply_paste' | 'mount_cooler';
  label: string;
  done: boolean;
}

/** Maps a hold duration in milliseconds to a discrete thermal paste state using JSON thresholds. */
export function pasteStateFromDuration(
  ms: number,
  thresholds: PasteThresholdsMs,
): ThermalPasteState {
  if (ms <= 0) return 'none';
  if (ms < thresholds.goodMinMs) return 'too_little';
  if (ms < thresholds.tooMuchMinMs) return 'good';
  return 'too_much';
}

/** Returns a user-facing warning for non-optimal paste states (never a hard block). */
export function pasteWarningForState(
  paste: ThermalPasteState,
  mounted: boolean,
): string | undefined {
  if (paste === 'none' && mounted) {
    return 'No thermal paste applied';
  }
  if (paste === 'too_little') {
    return 'Too little thermal paste — CPU may overheat.';
  }
  if (paste === 'too_much') {
    return 'Excess thermal paste applied — may spill over the socket edge.';
  }
  return undefined;
}

export function getCoolerSubSteps(
  paste: ThermalPasteState,
  mounted: boolean,
): CoolerSubStep[] {
  return [
    { id: 'apply_paste', label: 'Apply paste', done: paste !== 'none' },
    { id: 'mount_cooler', label: 'Mount cooler', done: mounted },
  ];
}

/** Pure thermal paste + cooler mounting state machine: (state, action) -> { nextState, error?, warnings? }. */
export function transitionCoolerMount(
  state: CoolerMountState,
  action: CoolerMountAction,
): CoolerMountTransitionResult {
  switch (action.type) {
    case 'APPLY_PASTE': {
      if (state.mounted) {
        return {
          nextState: state,
          error: 'Thermal paste is locked once the cooler is mounted.',
        };
      }
      if (action.cpuSocketState !== 'locked') {
        return { nextState: state, error: 'Lock the CPU first.' };
      }
      const paste =
        action.durationMs !== undefined
          ? pasteStateFromDuration(action.durationMs, action.thresholds)
          : 'good';
      if (paste === 'none') {
        return { nextState: state, warnings: [] };
      }
      const warning = pasteWarningForState(paste, false);
      return {
        nextState: { ...state, paste },
        warnings: warning ? [warning] : [],
      };
    }

    case 'WIPE_PASTE': {
      if (state.mounted) {
        return {
          nextState: state,
          error: 'Cannot wipe thermal paste after the cooler is mounted.',
        };
      }
      return {
        nextState: { ...state, paste: 'none' },
        warnings: [],
      };
    }

    case 'MOUNT_COOLER': {
      if (action.cpuSocketState !== 'locked') {
        return { nextState: state, error: 'Lock the CPU first.' };
      }
      if (state.mounted) {
        return { nextState: state, error: 'That slot already has a part installed.' };
      }
      const compat = checkCompatibility(action.component, action.slot);
      if (!compat.compatible) {
        return { nextState: state, error: compat.reason };
      }
      const warning = pasteWarningForState(state.paste, true);
      return {
        nextState: { ...state, mounted: true },
        warnings: warning ? [warning] : [],
      };
    }
  }
}

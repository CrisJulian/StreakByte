import { describe, expect, it } from 'vitest';
import { DEFAULT_MOTHERBOARD, getComponentById, getSlotBySlotId } from '../../../data/pcLabData';
import {
  getCoolerSubSteps,
  pasteStateFromDuration,
  transitionCoolerMount,
} from '../coolerMount';

const coolerSlot = getSlotBySlotId(DEFAULT_MOTHERBOARD, 'COOLER')!;
const thresholds = coolerSlot.pasteThresholdsMs!;
const am5Cooler = getComponentById('cooler')!;
const lgaCooler = getComponentById('cooler_lga1700')!;

describe('coolerMount state machine', () => {
  it('maps hold duration boundaries to discrete thermal paste states', () => {
    expect(pasteStateFromDuration(0, thresholds)).toBe('none');
    expect(pasteStateFromDuration(1, thresholds)).toBe('too_little');
    expect(pasteStateFromDuration(349, thresholds)).toBe('too_little');
    expect(pasteStateFromDuration(350, thresholds)).toBe('good');
    expect(pasteStateFromDuration(1099, thresholds)).toBe('good');
    expect(pasteStateFromDuration(1100, thresholds)).toBe('too_much');
    expect(pasteStateFromDuration(2000, thresholds)).toBe('too_much');
  });

  it('blocks paste and cooler mounting until the CPU socket is locked', () => {
    for (const cpuState of ['lever_down', 'lever_up', 'cpu_placed'] as const) {
      const pasteBlocked = transitionCoolerMount(
        { paste: 'none', mounted: false },
        { type: 'APPLY_PASTE', cpuSocketState: cpuState, thresholds },
      );
      expect(pasteBlocked.error).toBe('Lock the CPU first.');

      const mountBlocked = transitionCoolerMount(
        { paste: 'none', mounted: false },
        {
          type: 'MOUNT_COOLER',
          cpuSocketState: cpuState,
          component: am5Cooler,
          slot: coolerSlot,
        },
      );
      expect(mountBlocked.error).toBe('Lock the CPU first.');
    }
  });

  it('emits warnings for too_little and too_much paste, allows wiping, and locks after mount', () => {
    const little = transitionCoolerMount(
      { paste: 'none', mounted: false },
      { type: 'APPLY_PASTE', cpuSocketState: 'locked', durationMs: 120, thresholds },
    );
    expect(little.nextState.paste).toBe('too_little');
    expect(little.warnings?.[0]).toMatch(/overheat/i);

    const excess = transitionCoolerMount(little.nextState, {
      type: 'APPLY_PASTE',
      cpuSocketState: 'locked',
      durationMs: 1500,
      thresholds,
    });
    expect(excess.nextState.paste).toBe('too_much');
    expect(excess.warnings?.[0]).toMatch(/excess paste|excess thermal paste/i);

    const wiped = transitionCoolerMount(excess.nextState, { type: 'WIPE_PASTE' });
    expect(wiped.nextState.paste).toBe('none');
    expect(wiped.warnings).toEqual([]);

    const good = transitionCoolerMount(wiped.nextState, {
      type: 'APPLY_PASTE',
      cpuSocketState: 'locked',
      durationMs: 600,
      thresholds,
    });
    expect(good.nextState.paste).toBe('good');
    expect(good.warnings).toEqual([]);

    const mounted = transitionCoolerMount(good.nextState, {
      type: 'MOUNT_COOLER',
      cpuSocketState: 'locked',
      component: am5Cooler,
      slot: coolerSlot,
    });
    expect(mounted.nextState.mounted).toBe(true);
    expect(mounted.warnings).toEqual([]);
    expect(getCoolerSubSteps(mounted.nextState.paste, mounted.nextState.mounted).every((s) => s.done)).toBe(true);

    // Locked after mount
    const wipeAfter = transitionCoolerMount(mounted.nextState, { type: 'WIPE_PASTE' });
    expect(wipeAfter.error).toMatch(/after the cooler is mounted/i);
  });

  it('rejects LGA1700 decoy cooler and warns when mounting AM5 cooler without paste', () => {
    const wrongBracket = transitionCoolerMount(
      { paste: 'good', mounted: false },
      {
        type: 'MOUNT_COOLER',
        cpuSocketState: 'locked',
        component: lgaCooler,
        slot: coolerSlot,
      },
    );
    expect(wrongBracket.nextState.mounted).toBe(false);
    expect(wrongBracket.error).toContain('LGA1700');
    expect(wrongBracket.error).toContain('AM5');

    const dryMount = transitionCoolerMount(
      { paste: 'none', mounted: false },
      {
        type: 'MOUNT_COOLER',
        cpuSocketState: 'locked',
        component: am5Cooler,
        slot: coolerSlot,
      },
    );
    expect(dryMount.nextState.mounted).toBe(true);
    expect(dryMount.warnings).toContain('No thermal paste applied');
  });
});

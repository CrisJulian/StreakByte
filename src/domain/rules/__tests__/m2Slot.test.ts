import { describe, expect, it } from 'vitest';
import { DEFAULT_MOTHERBOARD, getComponentById, getSlotBySlotId } from '../../../data/pcLabData';
import {
  createInitialM2State,
  getM2SubSteps,
  isM2Secured,
  transitionM2Slot,
} from '../m2Slot';

const m2Slot = getSlotBySlotId(DEFAULT_MOTHERBOARD, 'M2')!;
const nvmeSsd = getComponentById('m2')!;
const sataSsd = getComponentById('ssd_sata')!;

describe('m2Slot state machine', () => {
  it('starts with screw installed in standoff and rejects SSD drop until screw is removed', () => {
    const init = createInitialM2State();
    expect(init).toEqual({ status: 'screw_installed', screwLocation: 'standoff' });

    const blocked = transitionM2Slot(init, {
      type: 'DROP_SSD',
      component: nvmeSsd,
      slot: m2Slot,
    });
    expect(blocked.nextState).toEqual(init);
    expect(blocked.error).toBe('Remove the screw first.');
  });

  it('rejects a 2.5" SATA SSD decoy with SATA connector explanation', () => {
    const removed = transitionM2Slot(createInitialM2State(), { type: 'REMOVE_SCREW' }).nextState;
    expect(removed).toEqual({ status: 'screw_removed', screwLocation: 'tray' });

    const rejected = transitionM2Slot(removed, {
      type: 'DROP_SSD',
      component: sataSsd,
      slot: m2Slot,
    });
    expect(rejected.nextState).toEqual(removed);
    expect(rejected.error).toContain('SATA');
    expect(rejected.error).toContain('M.2');
  });

  it('walks screw_installed -> screw_removed -> ssd_angled -> ssd_flat (warn) -> secured with single screw location', () => {
    const s0 = createInitialM2State();
    expect(s0.screwLocation).toBe('standoff');

    const s1 = transitionM2Slot(s0, { type: 'REMOVE_SCREW' }).nextState;
    expect(s1).toEqual({ status: 'screw_removed', screwLocation: 'tray' });

    // Cannot place screw back before SSD is flat
    const earlyScrew = transitionM2Slot(s1, { type: 'PLACE_SCREW' });
    expect(earlyScrew.error).toMatch(/Seat the M\.2 SSD flat/i);

    const s2 = transitionM2Slot(s1, {
      type: 'DROP_SSD',
      component: nvmeSsd,
      slot: m2Slot,
    }).nextState;
    expect(s2).toEqual({ status: 'ssd_angled', screwLocation: 'tray' });

    const flatRes = transitionM2Slot(s2, { type: 'PRESS_FLAT' });
    expect(flatRes.nextState).toEqual({ status: 'ssd_flat', screwLocation: 'tray' });
    expect(flatRes.warnings).toContain('M.2 SSD is not secured.');
    expect(isM2Secured(flatRes.nextState)).toBe(false);

    // Cannot fasten while screw is still in tray
    const fastenWithoutScrew = transitionM2Slot(flatRes.nextState, { type: 'FASTEN_SCREW' });
    expect(fastenWithoutScrew.error).toMatch(/Place the M\.2 screw/i);

    const placedScrewRes = transitionM2Slot(flatRes.nextState, { type: 'PLACE_SCREW' });
    expect(placedScrewRes.nextState).toEqual({ status: 'ssd_flat', screwLocation: 'standoff' });
    expect(placedScrewRes.warnings).toContain('M.2 SSD is not secured.');

    // Screw cannot be placed twice once already on standoff
    const duplicateScrew = transitionM2Slot(placedScrewRes.nextState, { type: 'PLACE_SCREW' });
    expect(duplicateScrew.error).toMatch(/already on the standoff/i);

    const securedRes = transitionM2Slot(placedScrewRes.nextState, { type: 'FASTEN_SCREW' });
    expect(securedRes.nextState).toEqual({ status: 'secured', screwLocation: 'standoff' });
    expect(securedRes.warnings).toEqual([]);
    expect(isM2Secured(securedRes.nextState)).toBe(true);
    expect(getM2SubSteps(securedRes.nextState).every((step) => step.done)).toBe(true);
  });
});

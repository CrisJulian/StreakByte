import { describe, expect, it } from 'vitest';
import { DEFAULT_MOTHERBOARD, getComponentById, getSlotBySlotId } from '../../../data/pcLabData';
import {
  checkDualChannelRam,
  createInitialRamSlots,
  getRamSubSteps,
  transitionRamSlot,
} from '../ramSlot';

const slotA2 = getSlotBySlotId(DEFAULT_MOTHERBOARD, 'A2')!;
const ddr5 = getComponentById('ram')!;
const ddr4 = getComponentById('ram_ddr4')!;

describe('ramSlot state machine', () => {
  it('toggles clips and blocks dropping RAM when clips are closed', () => {
    const blocked = transitionRamSlot('clips_closed', {
      type: 'DROP_RAM',
      component: ddr5,
      slot: slotA2,
      totalCommittedSticks: 0,
    });
    expect(blocked.nextState).toBe('clips_closed');
    expect(blocked.error).toBe('Open the clips first.');

    const opened = transitionRamSlot('clips_closed', { type: 'TOGGLE_CLIPS' });
    expect(opened.nextState).toBe('clips_open');

    const closed = transitionRamSlot(opened.nextState, { type: 'TOGGLE_CLIPS' });
    expect(closed.nextState).toBe('clips_closed');
  });

  it('rejects DDR4 decoy RAM on a DDR5 slot', () => {
    const res = transitionRamSlot('clips_open', {
      type: 'DROP_RAM',
      component: ddr4,
      slot: slotA2,
      totalCommittedSticks: 0,
    });
    expect(res.nextState).toBe('clips_open');
    expect(res.error).toBe('DDR4 RAM does not fit a DDR5 slot.');
  });

  it('transitions clips_open -> placed_unseated -> seated', () => {
    const placed = transitionRamSlot('clips_open', {
      type: 'DROP_RAM',
      component: ddr5,
      slot: slotA2,
      totalCommittedSticks: 0,
    });
    expect(placed.nextState).toBe('placed_unseated');

    const seated = transitionRamSlot(placed.nextState, { type: 'PRESS_TO_SEAT' });
    expect(seated.nextState).toBe('seated');

    const toggleAfter = transitionRamSlot(seated.nextState, { type: 'TOGGLE_CLIPS' });
    expect(toggleAfter.error).toMatch(/cannot be toggled/i);
  });

  it('checks dual-channel A2/B2 rule in pure logic', () => {
    const wrongSlots = {
      ...createInitialRamSlots(),
      A1: 'seated' as const,
      B1: 'seated' as const,
    };
    expect(checkDualChannelRam(wrongSlots)).toEqual({
      isDualChannel: false,
      warning: 'For dual-channel, use slots A2 and B2.',
    });

    const rightSlots = {
      ...createInitialRamSlots(),
      A2: 'seated' as const,
      B2: 'seated' as const,
    };
    expect(checkDualChannelRam(rightSlots)).toEqual({ isDualChannel: true });
    expect(getRamSubSteps(rightSlots).every((s) => s.done)).toBe(true);
  });

  it('removes placed_unseated and seated RAM sticks back to clips_open and rejects empty slots', () => {
    expect(transitionRamSlot('clips_closed', { type: 'REMOVE_RAM' })).toEqual({
      nextState: 'clips_closed',
      error: 'No RAM stick is installed in that slot.',
    });
    expect(transitionRamSlot('clips_open', { type: 'REMOVE_RAM' })).toEqual({
      nextState: 'clips_open',
      error: 'No RAM stick is installed in that slot.',
    });
    expect(transitionRamSlot('placed_unseated', { type: 'REMOVE_RAM' })).toEqual({
      nextState: 'clips_open',
    });
    expect(transitionRamSlot('seated', { type: 'REMOVE_RAM' })).toEqual({
      nextState: 'clips_open',
    });
  });
});

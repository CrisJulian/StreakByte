import { describe, expect, it } from 'vitest';
import { DEFAULT_MOTHERBOARD, getComponentById, getSlotBySlotId } from '../../../data/pcLabData';
import {
  createInitialGpuState,
  getGpuSubSteps,
  isGpuSeated,
  transitionGpuSlot,
} from '../gpuSlot';

describe('gpuSlot state machine', () => {
  const pcieSlot = getSlotBySlotId(DEFAULT_MOTHERBOARD, 'PCIE')!;
  const gpu = getComponentById('gpu')!;
  const captureCard = getComponentById('gpu_capture_x1')!;

  it('starts latch_closed with bracketSecured false and completes all sub-steps through seated', () => {
    const initial = createInitialGpuState();
    expect(initial).toEqual({
      status: 'latch_closed',
      installedGpuId: null,
      bracketSecured: false,
    });
    expect(isGpuSeated(initial)).toBe(false);
    expect(getGpuSubSteps(initial).every((s) => !s.done)).toBe(true);

    // Closed latch rejects GPU drop
    const closedDrop = transitionGpuSlot(initial, {
      type: 'DROP_GPU',
      component: gpu,
      slot: pcieSlot,
    });
    expect(closedDrop.error).toBe('Open the PCIe latch first.');
    expect(closedDrop.nextState).toEqual(initial);

    // Open latch -> latch_open
    const opened = transitionGpuSlot(initial, { type: 'TOGGLE_LATCH' });
    expect(opened.error).toBeUndefined();
    expect(opened.nextState.status).toBe('latch_open');
    expect(getGpuSubSteps(opened.nextState)).toMatchObject([
      { id: 'open_latch', done: true },
      { id: 'place_gpu', done: false },
      { id: 'press_to_seat', done: false },
    ]);

    // Decoy PCIe x1 capture card rejected while open
    const decoyDrop = transitionGpuSlot(opened.nextState, {
      type: 'DROP_GPU',
      component: captureCard,
      slot: pcieSlot,
    });
    expect(decoyDrop.error).toMatch(/PCIe x1/i);
    expect(decoyDrop.nextState).toEqual(opened.nextState);

    // Compatible PCIe x16 GPU placed -> placed_unseated
    const placed = transitionGpuSlot(opened.nextState, {
      type: 'DROP_GPU',
      component: gpu,
      slot: pcieSlot,
    });
    expect(placed.error).toBeUndefined();
    expect(placed.nextState).toEqual({
      status: 'placed_unseated',
      installedGpuId: 'gpu',
      bracketSecured: false,
    });
    expect(isGpuSeated(placed.nextState)).toBe(false);

    // Press to seat -> seated with bracketSecured still false for Case stage
    const seated = transitionGpuSlot(placed.nextState, { type: 'PRESS_TO_SEAT' });
    expect(seated.error).toBeUndefined();
    expect(seated.nextState).toEqual({
      status: 'seated',
      installedGpuId: 'gpu',
      bracketSecured: false,
    });
    expect(isGpuSeated(seated.nextState)).toBe(true);
    expect(getGpuSubSteps(seated.nextState).every((s) => s.done)).toBe(true);

    // Future Case stage bracket screw transition -> bracket_secured
    const secured = transitionGpuSlot(seated.nextState, { type: 'SECURE_BRACKET' });
    expect(secured.error).toBeUndefined();
    expect(secured.nextState).toEqual({
      status: 'bracket_secured',
      installedGpuId: 'gpu',
      bracketSecured: true,
    });
    expect(isGpuSeated(secured.nextState)).toBe(true);
  });

  it('prevents toggling latch once a card occupies the slot', () => {
    const opened = transitionGpuSlot(createInitialGpuState(), { type: 'TOGGLE_LATCH' }).nextState;
    const placed = transitionGpuSlot(opened, {
      type: 'DROP_GPU',
      component: gpu,
      slot: pcieSlot,
    }).nextState;
    const blockedToggle = transitionGpuSlot(placed, { type: 'TOGGLE_LATCH' });
    expect(blockedToggle.error).toMatch(/cannot be toggled/i);
    expect(blockedToggle.nextState).toEqual(placed);
  });
});

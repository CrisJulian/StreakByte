import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { useStreakByteStore } from '../../../store/useStreakByteStore';
import { PcBuildLab } from '../../../views/labs/PcBuildLab';
import type { RamSlotId } from '../../../types/streakbyte';

function getClipElements(container: HTMLElement, slotId: RamSlotId) {
  const group = container.querySelector(`#ram-clips-${slotId.toLowerCase()}`)!;
  const top = group.querySelector('[data-clip="top"]') as SVGGElement;
  const bottom = group.querySelector('[data-clip="bottom"]') as SVGGElement;
  return { group, top, bottom };
}

describe('RAM clips and press-to-seat rendering', () => {
  beforeEach(() => {
    localStorage.clear();
    useStreakByteStore.getState().resetAll();
  });

  it('keeps clips open with Press to seat cue when unseated, then closes clips to 0deg on seat with intact transform origin', async () => {
    const user = userEvent.setup();
    const { container } = render(<PcBuildLab />);

    // Open Debug overlay so we can verify debug pill cue too
    await user.click(screen.getByRole('button', { name: /Debug OFF/i }));

    // Initially A2 clips are closed (0deg)
    let a2Clips = getClipElements(container, 'A2');
    expect(a2Clips.group).toHaveAttribute('data-state', 'clips_closed');
    expect(a2Clips.top).toHaveAttribute('data-angle', '0');
    expect(a2Clips.top.style.transform).toBe('rotate(0deg)');
    expect(a2Clips.bottom).toHaveAttribute('data-angle', '0');
    expect(a2Clips.bottom.style.transform).toBe('rotate(0deg)');
    expect(a2Clips.top.style.transformBox).toBe('view-box');
    expect(a2Clips.top.style.transformOrigin).toBe('485px 50px');
    expect(a2Clips.bottom.style.transformOrigin).toBe('485px 395px');

    // Open A2 clips -> clips rotate open (-38deg / 38deg)
    await user.click(screen.getByRole('button', { name: 'Open RAM slot A2 clips' }));
    expect(useStreakByteStore.getState().pc.ramSlots.A2).toBe('clips_open');
    a2Clips = getClipElements(container, 'A2');
    expect(a2Clips.top).toHaveAttribute('data-angle', '-38');
    expect(a2Clips.top.style.transform).toBe('rotate(-38deg)');
    expect(a2Clips.bottom).toHaveAttribute('data-angle', '38');
    expect(a2Clips.bottom.style.transform).toBe('rotate(38deg)');

    // Insert DDR5 RAM into A2 -> placed_unseated, clips stay open, pulsing + Press to seat cue shown
    const tray = screen.getByRole('group', { name: 'Parts tray' });
    await user.click(within(tray).getByRole('button', { name: /DDR5 RAM stick 2x/i }));
    await user.click(screen.getByRole('button', { name: 'RAM slot A2' }));

    expect(useStreakByteStore.getState().pc.ramSlots.A2).toBe('placed_unseated');
    expect(a2Clips.group).toHaveAttribute('data-state', 'placed_unseated');
    expect(a2Clips.top).toHaveAttribute('data-angle', '-38');
    expect(a2Clips.bottom).toHaveAttribute('data-angle', '38');
    expect(screen.getByTestId('ram-press-cue-A2')).toHaveTextContent('Press to seat');
    expect(container.querySelector('#ram-stick-a2 .pcb-ram-pulse')).toBeInTheDocument();
    expect(screen.getByText(/dimm_a2 · placed_unseated \(press to seat\)/i)).toBeInTheDocument();

    // Press to seat -> slot state is seated AND clip elements rotate closed to 0deg
    await user.click(screen.getByRole('button', { name: 'RAM slot A2' }));

    expect(useStreakByteStore.getState().pc.ramSlots.A2).toBe('seated');
    a2Clips = getClipElements(container, 'A2');
    expect(a2Clips.group).toHaveAttribute('data-state', 'seated');
    expect(a2Clips.top).toHaveAttribute('data-angle', '0');
    expect(a2Clips.top.style.transform).toBe('rotate(0deg)');
    expect(a2Clips.bottom).toHaveAttribute('data-angle', '0');
    expect(a2Clips.bottom.style.transform).toBe('rotate(0deg)');
    expect(a2Clips.top.style.transformBox).toBe('view-box');
    expect(a2Clips.top.style.transformOrigin).toBe('485px 50px');
    expect(a2Clips.bottom.style.transformOrigin).toBe('485px 395px');
    expect(screen.queryByTestId('ram-press-cue-A2')).not.toBeInTheDocument();
    expect(screen.getByText(/dimm_a2 · seated/i)).toBeInTheDocument();
  });

  it('updates each slot clips independently when two sticks are inserted', async () => {
    const user = userEvent.setup();
    const { container } = render(<PcBuildLab />);

    // Open both A2 and B2 clips
    await user.click(screen.getByRole('button', { name: 'Open RAM slot A2 clips' }));
    await user.click(screen.getByRole('button', { name: 'Open RAM slot B2 clips' }));

    // Place DDR5 into both A2 and B2 without seating either yet
    const tray = screen.getByRole('group', { name: 'Parts tray' });
    await user.click(within(tray).getByRole('button', { name: /DDR5 RAM stick 2x/i }));
    await user.click(screen.getByRole('button', { name: 'RAM slot A2' }));
    await user.click(screen.getByRole('button', { name: 'RAM slot B2' }));

    expect(useStreakByteStore.getState().pc.ramSlots.A2).toBe('placed_unseated');
    expect(useStreakByteStore.getState().pc.ramSlots.B2).toBe('placed_unseated');
    expect(screen.getByTestId('ram-press-cue-A2')).toBeInTheDocument();
    expect(screen.getByTestId('ram-press-cue-B2')).toBeInTheDocument();

    // Seat A2 only -> A2 clips close to 0deg while B2 remains open (-38deg / 38deg)
    await user.click(screen.getByRole('button', { name: 'RAM slot A2' }));

    expect(useStreakByteStore.getState().pc.ramSlots.A2).toBe('seated');
    expect(useStreakByteStore.getState().pc.ramSlots.B2).toBe('placed_unseated');

    const a2Clips = getClipElements(container, 'A2');
    const b2Clips = getClipElements(container, 'B2');
    expect(a2Clips.top.style.transform).toBe('rotate(0deg)');
    expect(a2Clips.bottom.style.transform).toBe('rotate(0deg)');
    expect(b2Clips.top.style.transform).toBe('rotate(-38deg)');
    expect(b2Clips.bottom.style.transform).toBe('rotate(38deg)');
    expect(screen.queryByTestId('ram-press-cue-A2')).not.toBeInTheDocument();
    expect(screen.getByTestId('ram-press-cue-B2')).toBeInTheDocument();

    // Seat B2 -> B2 clips close to 0deg too
    await user.click(screen.getByRole('button', { name: 'RAM slot B2' }));
    expect(useStreakByteStore.getState().pc.ramSlots.B2).toBe('seated');
    expect(b2Clips.top.style.transform).toBe('rotate(0deg)');
    expect(b2Clips.bottom.style.transform).toBe('rotate(0deg)');
    expect(screen.queryByTestId('ram-press-cue-B2')).not.toBeInTheDocument();
  });
});

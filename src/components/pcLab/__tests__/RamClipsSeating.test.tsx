import { act, render, screen, within } from '@testing-library/react';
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

  it('allows removing installed RAM via slot clips or Remove RAM buttons', async () => {
    const user = userEvent.setup();
    const { container } = render(<PcBuildLab />);

    // Open A1 & B1 clips and seat sticks in the non-ideal slots
    await user.click(screen.getByRole('button', { name: 'Open RAM slot A1 clips' }));
    await user.click(screen.getByRole('button', { name: 'Open RAM slot B1 clips' }));
    const tray = screen.getByRole('group', { name: 'Parts tray' });
    await user.click(within(tray).getByRole('button', { name: /DDR5 RAM stick 2x/i }));
    await user.click(screen.getByRole('button', { name: 'RAM slot A1' }));
    await user.click(screen.getByRole('button', { name: 'RAM slot B1' }));
    await user.click(screen.getByRole('button', { name: 'RAM slot A1' }));
    await user.click(screen.getByRole('button', { name: 'RAM slot B1' }));

    expect(screen.getByRole('note', { name: 'Build warnings' })).toHaveTextContent(
      /use slots A2 and B2/i,
    );
    expect(screen.getByRole('button', { name: 'Remove RAM A1' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove RAM B1' })).toBeInTheDocument();

    // Remove A1 by clicking its retention clip -> slot opens, tray re-enables 1x stick
    await user.click(screen.getByRole('button', { name: 'Remove RAM from slot A1' }));
    expect(useStreakByteStore.getState().pc.ramSlots.A1).toBe('clips_open');
    const a1Clips = getClipElements(container, 'A1');
    expect(a1Clips.top.style.transform).toBe('rotate(-38deg)');
    expect(a1Clips.bottom.style.transform).toBe('rotate(38deg)');
    expect(within(tray).getByRole('button', { name: /DDR5 RAM stick 1x/i })).toBeEnabled();

    // Remove B1 using the Remove RAM B1 button -> tray restores 2x, dual-channel warning clears
    await user.click(screen.getByRole('button', { name: 'Remove RAM B1' }));
    expect(useStreakByteStore.getState().pc.ramSlots.B1).toBe('clips_open');
    expect(within(tray).getByRole('button', { name: /DDR5 RAM stick 2x/i })).toBeEnabled();
    expect(screen.queryByRole('note', { name: 'Build warnings' })).not.toBeInTheDocument();

    // Re-install into A2 and B2 cleanly
    await user.click(screen.getByRole('button', { name: 'Open RAM slot A2 clips' }));
    await user.click(screen.getByRole('button', { name: 'Open RAM slot B2 clips' }));
    await user.click(within(tray).getByRole('button', { name: /DDR5 RAM stick 2x/i }));
    await user.click(screen.getByRole('button', { name: 'RAM slot A2' }));
    await user.click(screen.getByRole('button', { name: 'RAM slot B2' }));
    await user.click(screen.getByRole('button', { name: 'RAM slot A2' }));
    await user.click(screen.getByRole('button', { name: 'RAM slot B2' }));
    expect(useStreakByteStore.getState().pc.ram).toEqual({ A2: true, B2: true });
    expect(screen.queryByRole('note', { name: 'Build warnings' })).not.toBeInTheDocument();
  });

  it('places the case-stage banner in the right column above Check build', () => {
    render(<PcBuildLab />);
    act(() => {
      const store = useStreakByteStore.getState();
      store.toggleCpuLever();
      while (useStreakByteStore.getState().pc.cpuRotation !== 0) {
        useStreakByteStore.getState().rotateCpu();
      }
      store.placePcPart('CPU', 'cpu_am5');
      store.toggleCpuLever();
      store.applyThermalPaste(600);
      store.placePcPart('COOLER', 'cooler');
      store.toggleRamClips('A2');
      store.placePcPart('A2', 'ram');
      store.seatRamStick('A2');
      store.toggleRamClips('B2');
      store.placePcPart('B2', 'ram');
      store.seatRamStick('B2');
      store.removeM2Screw();
      store.placePcPart('M2', 'm2');
      store.pressM2Flat();
      store.placeM2Screw();
      store.fastenM2Screw();
      store.toggleGpuLatch();
      store.placePcPart('PCIE', 'gpu');
      store.seatGpuCard();
    });

    const boardSection = screen.getByRole('region', { name: 'Build a PC' });
    const installCaseBtn = screen.getByRole('button', { name: 'Install the board in the case' });
    const checkBuildBtn = screen.getByRole('button', { name: /Check build/i });
    expect(boardSection).not.toContainElement(installCaseBtn);
    expect(
      Boolean(
        installCaseBtn.compareDocumentPosition(checkBuildBtn) & Node.DOCUMENT_POSITION_FOLLOWING,
      ),
    ).toBe(true);
  });
});

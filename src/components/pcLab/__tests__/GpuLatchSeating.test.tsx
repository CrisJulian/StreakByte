import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { useStreakByteStore } from '../../../store/useStreakByteStore';
import { PcBuildLab } from '../../../views/labs/PcBuildLab';

describe('GPU PCIe latch & press-to-seat rendering', () => {
  beforeEach(() => {
    localStorage.clear();
    useStreakByteStore.getState().resetAll();
    useStreakByteStore.getState().navigate('lesson/pc');
  });

  it('rejects drop with closed latch, rejects PCIe x1 decoy, shows Press to seat cue, and snaps latch to 0deg on seat', async () => {
    const user = userEvent.setup();
    render(<PcBuildLab />);

    const tray = screen.getByRole('group', { name: 'Parts tray' });
    const gpuBtn = within(tray).getByRole('button', { name: 'Graphics card' });
    const captureCardBtn = within(tray).getByRole('button', {
      name: 'Capture card (PCIe x1)',
    });
    const pcieSlotBtn = screen.getByRole('button', { name: 'PCIe x16 graphics card slot' });

    const latch = document.getElementById('pcie-x16-latch')!;
    expect(latch.getAttribute('data-latch-state')).toBe('latch_closed');
    expect(latch.getAttribute('data-angle')).toBe('0');
    expect(latch.style.transform).toBe('rotate(0deg)');
    expect(latch.style.transformOrigin).toBe('368px 347px');
    expect(latch.style.transformBox).toBe('view-box');

    // Dropping GPU while latch closed is rejected
    await user.click(gpuBtn);
    await user.click(pcieSlotBtn);
    expect(screen.getByText('Open the PCIe latch first.')).toBeInTheDocument();

    // Open latch -> 42deg
    await user.click(screen.getByRole('button', { name: 'Open PCIe latch' }));
    expect(latch.getAttribute('data-latch-state')).toBe('latch_open');
    expect(latch.getAttribute('data-angle')).toBe('42');
    expect(latch.style.transform).toBe('rotate(42deg)');

    // Decoy PCIe x1 capture card rejected
    await user.click(captureCardBtn);
    await user.click(pcieSlotBtn);
    expect(screen.getByText(/PCIe x1 interface/i)).toBeInTheDocument();
    expect(useStreakByteStore.getState().pc.gpuState.status).toBe('latch_open');

    // Place GPU -> placed_unseated with "Press to seat" cue & DebugOverlay indicator
    await user.click(gpuBtn);
    await user.click(pcieSlotBtn);
    expect(useStreakByteStore.getState().pc.gpuState.status).toBe('placed_unseated');
    expect(screen.getByTestId('gpu-press-cue')).toHaveTextContent('Press to seat');
    expect(latch.getAttribute('data-angle')).toBe('42');

    await user.click(screen.getByRole('button', { name: /Debug OFF/i }));
    expect(screen.getByText(/pcie_x16_1 · placed_unseated \(press to seat\)/i)).toBeInTheDocument();

    // Click GPU card to seat -> latch snaps to 0deg and bracketSecured stays false
    await user.click(document.getElementById('gpu-card-installed')!);
    expect(useStreakByteStore.getState().pc.gpuState).toEqual({
      status: 'seated',
      installedGpuId: 'gpu',
      bracketSecured: false,
    });
    expect(useStreakByteStore.getState().pc.gpu).toBe(true);
    expect(latch.getAttribute('data-latch-state')).toBe('seated');
    expect(latch.getAttribute('data-angle')).toBe('0');
    expect(latch.style.transform).toBe('rotate(0deg)');
    expect(screen.getByText('Bracket secures in Case stage')).toBeInTheDocument();
  });
});

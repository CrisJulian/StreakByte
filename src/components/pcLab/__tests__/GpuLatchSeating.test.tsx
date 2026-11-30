import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_MOTHERBOARD } from '../../../data/pcLabData';
import { useStreakByteStore } from '../../../store/useStreakByteStore';
import { PcBuildLab } from '../../../views/labs/PcBuildLab';
import { GpuCardSvg } from '../svg/GpuCardSvg';
import { PCIE_LATCH_IMAGE_HREF } from '../svg/PcieLatchSvg';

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
    expect(latch.style.transformOrigin).toBe('356px 450px');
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

    // Real latch art integrated with preserveAspectRatio meet and fallback onError
    const latchImg = latch.querySelector('image')!;
    expect(latchImg).toHaveAttribute('href', PCIE_LATCH_IMAGE_HREF);
    expect(latchImg).toHaveAttribute('preserveAspectRatio', 'xMidYMid meet');
    fireEvent.error(latchImg);
    expect(latch.querySelector('image')).toBeNull();
    expect(latch.querySelector('circle')).not.toBeNull();

    // GPU tray icons include all three card images with readable tags
    expect(tray.querySelector('img[src="/art/pc-lab/gpu-standard-tray.webp"]')).not.toBeNull();
    expect(tray.querySelector('img[src="/art/pc-lab/gpu-long-tray.webp"]')).not.toBeNull();
    expect(tray.querySelector('img[src="/art/pc-lab/capture-card-tray.webp"]')).not.toBeNull();
    expect(within(tray).getByText('dual fan')).toBeInTheDocument();
    expect(within(tray).getByText('triple fan')).toBeInTheDocument();
    expect(within(tray).getByText('x1')).toBeInTheDocument();
  });

  it('renders code-drawn GPU strips driven by part JSON with no SVG filters', () => {
    const pcieSlot = DEFAULT_MOTHERBOARD.slots.find((s) => s.slotId === 'PCIE')!;
    const { container } = render(
      <svg>
        <GpuCardSvg
          id="gpu-dual"
          slot={pcieSlot}
          gpuState={{ status: 'seated', installedGpuId: 'gpu', bracketSecured: false }}
        />
        <GpuCardSvg
          id="gpu-triple"
          slot={pcieSlot}
          gpuState={{ status: 'seated', installedGpuId: 'gpu_long_x16', bracketSecured: false }}
        />
        <GpuCardSvg
          id="gpu-x1"
          slot={pcieSlot}
          overrideGpuId="gpu_capture_x1"
          gpuState={{ status: 'seated', installedGpuId: null, bracketSecured: false }}
        />
      </svg>,
    );

    expect(container.querySelectorAll('filter')).toHaveLength(0);
    const dual = container.querySelector('#gpu-dual')!;
    const triple = container.querySelector('#gpu-triple')!;
    const x1 = container.querySelector('#gpu-x1')!;
    expect(dual.getAttribute('data-gpu-model')).toBe('gpu');
    expect(triple.getAttribute('data-gpu-model')).toBe('gpu_long_x16');
    expect(x1.getAttribute('data-gpu-model')).toBe('gpu_capture_x1');
    // Triple-fan shroud is longer and has 2 power headers vs 1 on dual-fan and 0 on x1
    const shroudW = (g: Element) => Number(g.querySelectorAll('rect')[1].getAttribute('width'));
    expect(shroudW(triple)).toBeGreaterThan(shroudW(dual));
    expect(shroudW(dual)).toBeGreaterThan(shroudW(x1));
  });
});

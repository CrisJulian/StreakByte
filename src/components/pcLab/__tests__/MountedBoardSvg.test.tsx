import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { DEFAULT_CASE, DEFAULT_MOTHERBOARD } from '../../../data/pcLabData';
import { createInitialPcState } from '../../../domain/rules/pcBuild';
import { useStreakByteStore } from '../../../store/useStreakByteStore';
import type { PcBuildState } from '../../../types/streakbyte';
import { PcBuildLab } from '../../../views/labs/PcBuildLab';
import { CASE_ATX_IMAGE_HREF } from '../svg/CaseChassisSvg';
import { PSU_300W_IMAGE_HREF, PSU_650W_IMAGE_HREF } from '../svg/CasePsuSvg';
import { IO_SHIELD_IMAGE_HREF } from '../svg/IoShieldSvg';
import { MOUNTED_BOARD_IMAGE_HREF, MountedBoardSvg } from '../svg/MountedBoardSvg';

function baseCasePlacedPc(overrides: Partial<PcBuildState> = {}): PcBuildState {
  const initial = createInitialPcState({ initialCpuRotation: 0, buildMode: 'sandbox' });
  return {
    ...initial,
    stage: 'case',
    caseState: {
      ...initial.caseState,
      selectedCaseId: DEFAULT_CASE.id,
      boardStatus: 'board_placed',
    },
    ...overrides,
  };
}

describe('MountedBoardSvg data-driven silhouettes', () => {
  it('renders standard 70mm cooler, 260mm GPU, A2/B2 RAM, and secured M.2 cleanly inside clearance', () => {
    const pc = baseCasePlacedPc({
      cpu: true,
      installedCpuId: 'cpu_am5',
      cooler: true,
      installedCoolerId: 'cooler',
      ram: { A2: true, B2: true },
      ramSlots: {
        A1: 'clips_closed',
        A2: 'seated',
        B1: 'clips_closed',
        B2: 'seated',
      },
      m2: true,
      m2State: { status: 'secured', screwLocation: 'standoff' },
      gpu: true,
      gpuState: { status: 'seated', installedGpuId: 'gpu', bracketSecured: false },
    });

    const { container } = render(
      <svg>
        <MountedBoardSvg pcCase={DEFAULT_CASE} pc={pc} hasClearanceError={false} />
      </svg>,
    );

    const cooler = container.querySelector('[data-mounted-cooler="cooler"]')!;
    expect(cooler).toBeInTheDocument();
    expect(cooler).toHaveAttribute('data-cooler-height-mm', '70');
    expect(cooler).toHaveAttribute('data-clearance-overflow', 'false');

    const gpu = container.querySelector('[data-mounted-gpu="gpu"]')!;
    expect(gpu).toBeInTheDocument();
    expect(gpu).toHaveAttribute('data-gpu-length-mm', '260');
    expect(gpu).toHaveAttribute('data-clearance-overflow', 'false');

    expect(container.querySelector('[data-mounted-ram="A2"]')).toBeInTheDocument();
    expect(container.querySelector('[data-mounted-ram="B2"]')).toBeInTheDocument();
    expect(container.querySelector('[data-mounted-ram="A1"]')).not.toBeInTheDocument();
    expect(container.querySelector('[data-mounted-ram="B1"]')).not.toBeInTheDocument();
    expect(container.querySelector('[data-mounted-m2="secured"]')).toBeInTheDocument();
  });

  it('scales up decoy 175mm tall cooler and 340mm triple-fan GPU and flags clearance overflow', () => {
    const stdPc = baseCasePlacedPc({
      cpu: true,
      cooler: true,
      installedCoolerId: 'cooler',
      gpu: true,
      gpuState: { status: 'seated', installedGpuId: 'gpu', bracketSecured: false },
    });
    const tallPc = baseCasePlacedPc({
      cpu: true,
      cooler: true,
      installedCoolerId: 'cooler_tall_am5',
      gpu: true,
      gpuState: { status: 'seated', installedGpuId: 'gpu_long_x16', bracketSecured: false },
    });

    const { container: stdContainer } = render(
      <svg>
        <MountedBoardSvg pcCase={DEFAULT_CASE} pc={stdPc} hasClearanceError={false} />
      </svg>,
    );
    const { container: tallContainer } = render(
      <svg>
        <MountedBoardSvg pcCase={DEFAULT_CASE} pc={tallPc} hasClearanceError />
      </svg>,
    );

    const stdCoolerH = Number(
      stdContainer.querySelector('[data-mounted-cooler]')!.getAttribute('data-cooler-height-mm') === '70'
        ? stdContainer.querySelector('[data-mounted-cooler]')!.getAttribute('height')
        : 0,
    );
    const tallCooler = tallContainer.querySelector('[data-mounted-cooler="cooler_tall_am5"]')!;
    expect(tallCooler).toHaveAttribute('data-cooler-height-mm', '175');
    expect(tallCooler).toHaveAttribute('data-clearance-overflow', 'true');
    expect(Number(tallCooler.getAttribute('height'))).toBeGreaterThan(stdCoolerH);

    const stdGpuW = Number(stdContainer.querySelector('[data-mounted-gpu]')!.getAttribute('width'));
    const longGpu = tallContainer.querySelector('[data-mounted-gpu="gpu_long_x16"]')!;
    expect(longGpu).toHaveAttribute('data-gpu-length-mm', '340');
    expect(longGpu).toHaveAttribute('data-clearance-overflow', 'true');
    const longGpuRightEdge = Number(longGpu.getAttribute('x')) + Number(longGpu.getAttribute('width'));
    expect(Number(longGpu.getAttribute('width'))).toBeGreaterThan(stdGpuW);
    expect(longGpuRightEdge).toBeGreaterThan(DEFAULT_CASE.frontPanelRect.x);
  });

  it('omits missing Sandbox parts (no CPU, no cooler, no M.2, no GPU) and renders only present RAM sticks', () => {
    const incompletePc = baseCasePlacedPc({
      cpu: false,
      cooler: false,
      ram: {},
      ramSlots: {
        A1: 'placed_unseated',
        A2: 'clips_closed',
        B1: 'clips_closed',
        B2: 'clips_closed',
      },
      m2: false,
      m2State: { status: 'screw_removed', screwLocation: 'tray' },
      gpu: false,
      gpuState: { status: 'latch_closed', installedGpuId: null, bracketSecured: false },
    });

    const { container } = render(
      <svg>
        <MountedBoardSvg pcCase={DEFAULT_CASE} pc={incompletePc} hasClearanceError={false} />
      </svg>,
    );

    expect(container.querySelector('[data-mounted-cpu="missing"]')).toBeInTheDocument();
    expect(container.querySelector('[data-mounted-cooler]')).not.toBeInTheDocument();
    expect(container.querySelector('[data-mounted-ram="A1"]')).toHaveAttribute(
      'data-ram-state',
      'placed_unseated',
    );
    expect(container.querySelector('[data-mounted-ram="A2"]')).not.toBeInTheDocument();
    expect(container.querySelector('[data-mounted-m2]')).not.toBeInTheDocument();
    expect(container.querySelector('[data-mounted-gpu]')).not.toBeInTheDocument();
  });

  it('stays isolated on CaseSpec motherboardBay.boardRect instead of board viewBox/boardRect', () => {
    const pc = baseCasePlacedPc();
    const { container } = render(
      <svg>
        <MountedBoardSvg pcCase={DEFAULT_CASE} pc={pc} hasClearanceError={false} />
      </svg>,
    );

    const mountedGroup = container.querySelector('#case-board-mounted')!;
    const pcbRect = mountedGroup.querySelector(':scope > rect')!;
    const bayRect = DEFAULT_CASE.motherboardBay.boardRect;

    expect(Number(pcbRect.getAttribute('x'))).toBe(bayRect.x);
    expect(Number(pcbRect.getAttribute('y'))).toBe(bayRect.y);
    expect(Number(pcbRect.getAttribute('width'))).toBe(bayRect.w);
    expect(Number(pcbRect.getAttribute('height'))).toBe(bayRect.h);
    expect(DEFAULT_MOTHERBOARD.viewBox).toEqual({ width: 640, height: 630 });
    expect(Number(pcbRect.getAttribute('width'))).not.toBe(DEFAULT_MOTHERBOARD.boardRect.width);
    expect(Number(pcbRect.getAttribute('height'))).not.toBe(DEFAULT_MOTHERBOARD.boardRect.height);
    expect(container.querySelector('[data-art="case-board-photo"]')).toHaveAttribute(
      'href',
      MOUNTED_BOARD_IMAGE_HREF,
    );
  });

  it('integrates case chassis, I/O shield, 650W/300W PSU, plug art, tray icons, and PCIe-into-EPS compare close-up', async () => {
    const user = userEvent.setup();
    localStorage.clear();
    useStreakByteStore.getState().resetAll();
    render(<PcBuildLab />);

    await user.click(screen.getByRole('button', { name: 'sandbox' }));
    await user.click(screen.getByRole('button', { name: 'Enter case stage early' }));

    const caseTray = screen.getByRole('group', { name: 'Parts tray' });
    const trayImgs = Array.from(caseTray.querySelectorAll('img')).map((im) => im.getAttribute('src'));
    expect(trayImgs).toContain(CASE_ATX_IMAGE_HREF);
    expect(trayImgs).toContain(IO_SHIELD_IMAGE_HREF);
    expect(trayImgs).toContain(PSU_650W_IMAGE_HREF);
    expect(trayImgs).toContain(PSU_300W_IMAGE_HREF);

    await user.click(within(caseTray).getByRole('button', { name: 'ATX Mid-Tower Case' }));
    await user.click(screen.getByRole('button', { name: 'PC case bench' }));
    expect(document.querySelector('[data-art="case-chassis-case_atx_mid"]')).toHaveAttribute(
      'href',
      CASE_ATX_IMAGE_HREF,
    );

    await user.click(within(caseTray).getByRole('button', { name: 'Rear I/O shield' }));
    await user.click(screen.getByRole('button', { name: 'Rear I/O shield cutout' }));
    expect(document.querySelector('[data-art="case-io-shield"]')).toHaveAttribute(
      'href',
      IO_SHIELD_IMAGE_HREF,
    );

    await user.click(within(caseTray).getByRole('button', { name: 'Assembled AM5 board' }));
    await user.click(screen.getByRole('button', { name: 'Motherboard standoffs bay' }));
    await user.click(within(caseTray).getByRole('button', { name: '650W Modular PSU' }));
    await user.click(screen.getByRole('button', { name: 'PSU mount bay' }));
    expect(document.querySelector('[data-art="case-psu"]')).toHaveAttribute('href', PSU_650W_IMAGE_HREF);
    expect(document.querySelector('[data-art="case-plug-PSU_PCIE"]')).toHaveAttribute(
      'href',
      '/art/pc-lab/plug-8pin-pcie.webp',
    );

    // Plug PCIe 8-pin into CPU EPS header -> rejection shows PlugCompareCard close-up
    await user.click(within(caseTray).getByRole('button', { name: 'PCIe 8-pin (GPU)' }));
    await user.click(screen.getByRole('button', { name: 'PSU PCIe VGA port' }));
    await user.click(screen.getByRole('button', { name: 'CPU 8-pin EPS header' }));
    expect(screen.getByTestId('plug-compare-card')).toBeInTheDocument();

    // Verify fallback on case image error
    fireEvent.error(document.querySelector('[data-art="case-psu"]')!);
    expect(document.querySelector('[data-art="case-psu"]')).toBeNull();
  });
});

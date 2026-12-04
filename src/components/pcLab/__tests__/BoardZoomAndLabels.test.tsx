import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_MOTHERBOARD } from '../../../data/pcLabData';
import { createInitialPcState } from '../../../domain/rules/pcBuild';
import { useStreakByteStore } from '../../../store/useStreakByteStore';
import { PcBuildLab } from '../../../views/labs/PcBuildLab';
import { BoardView } from '../BoardView';
import {
  BOARD_REGIONS,
  BOARD_REGION_MAP,
  MOBILE_ZOOM_MEDIA_QUERY,
  TABLET_MAX_ZOOM,
  TABLET_ZOOM_MEDIA_QUERY,
  getRegionViewBox,
} from '../boardRegions';

function mockMatchMedia(viewport: boolean | 'phone' | 'tablet' | 'desktop', reducedMotion = false) {
  const mode = viewport === true ? 'phone' : viewport === false ? 'desktop' : viewport;
  const listeners = new Set<(ev: MediaQueryListEvent) => void>();
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches:
        query === MOBILE_ZOOM_MEDIA_QUERY
          ? mode === 'phone'
          : query === TABLET_ZOOM_MEDIA_QUERY
            ? mode === 'tablet'
            : query === '(prefers-reduced-motion: reduce)'
              ? reducedMotion
              : false,
      media: query,
      onchange: null,
      addEventListener: (_type: string, fn: (ev: MediaQueryListEvent) => void) => {
        listeners.add(fn);
      },
      removeEventListener: (_type: string, fn: (ev: MediaQueryListEvent) => void) => {
        listeners.delete(fn);
      },
      addListener: () => { },
      removeListener: () => { },
      dispatchEvent: () => false,
    })),
  );
}

describe('Mobile board label suppression and zoom-to-region behavior', () => {
  beforeEach(() => {
    localStorage.clear();
    useStreakByteStore.getState().resetAll();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('hides text labels in overview at small viewports while keeping numbered step badges', () => {
    mockMatchMedia(true);
    const { container } = render(<PcBuildLab />);

    expect(container.querySelectorAll('.pcb-overlay-label')).toHaveLength(0);
    const badges = container.querySelectorAll('svg.pcb .badge');
    expect(badges.length).toBeGreaterThanOrEqual(4);
    expect(screen.queryByText('Rear I/O')).not.toBeInTheDocument();
    expect(screen.queryByText('VRM')).not.toBeInTheDocument();
  });

  it('shows overview text labels on desktop and shows only the active region labels when zoomed', () => {
    mockMatchMedia(false);
    const pc = createInitialPcState({ initialCpuRotation: 0, buildMode: 'guided' });
    const noop = () => { };

    const { container: desktopContainer } = render(
      <BoardView
        board={DEFAULT_MOTHERBOARD}
        pc={pc}
        draggingPartId={null}
        showDebug={false}
        activeRegion="overview"
        hideOverviewLabels={false}
        onActivateSlot={noop}
        onToggleLever={noop}
        onApplyPaste={noop}
        onToggleRamClips={noop}
        onSeatRamStick={noop}
        onRemoveM2Screw={noop}
        onPressM2Flat={noop}
        onFastenM2Screw={noop}
        onToggleGpuLatch={noop}
        onSeatGpuCard={noop}
      />,
    );
    expect(desktopContainer.querySelectorAll('.pcb-overlay-label').length).toBeGreaterThanOrEqual(10);

    const { container: cpuContainer } = render(
      <BoardView
        board={DEFAULT_MOTHERBOARD}
        pc={pc}
        draggingPartId={null}
        showDebug={false}
        activeRegion="cpu"
        hideOverviewLabels
        onActivateSlot={noop}
        onToggleLever={noop}
        onApplyPaste={noop}
        onToggleRamClips={noop}
        onSeatRamStick={noop}
        onRemoveM2Screw={noop}
        onPressM2Flat={noop}
        onFastenM2Screw={noop}
        onToggleGpuLatch={noop}
        onSeatGpuCard={noop}
      />,
    );
    const cpuLabels = Array.from(cpuContainer.querySelectorAll('.pcb-overlay-label')).map(
      (n) => n.textContent,
    );
    expect(cpuLabels).toEqual(['CPU socket']);

    const { container: ramTopContainer } = render(
      <BoardView
        board={DEFAULT_MOTHERBOARD}
        pc={pc}
        draggingPartId={null}
        showDebug={false}
        activeRegion="ram_top"
        hideOverviewLabels
        onActivateSlot={noop}
        onToggleLever={noop}
        onApplyPaste={noop}
        onToggleRamClips={noop}
        onSeatRamStick={noop}
        onRemoveM2Screw={noop}
        onPressM2Flat={noop}
        onFastenM2Screw={noop}
        onToggleGpuLatch={noop}
        onSeatGpuCard={noop}
      />,
    );
    const ramTopLabels = Array.from(ramTopContainer.querySelectorAll('.pcb-overlay-label')).map(
      (n) => n.textContent,
    );
    expect(ramTopLabels).toEqual(['A1', 'A2', 'B1', 'B2']);
  });

  it('matches container aspect ratio (~1.015:1) for every zoom region', () => {
    expect(BOARD_REGION_MAP.cpu.viewBox.y).toBe(32);
    const boardAspect = DEFAULT_MOTHERBOARD.viewBox.width / DEFAULT_MOTHERBOARD.viewBox.height;
    expect(BOARD_REGIONS.map((r) => r.id)).toEqual([
      'overview',
      'cpu',
      'ram_top',
      'ram_bottom',
      'm2',
      'pcie',
    ]);
    for (const region of BOARD_REGIONS) {
      const regionAspect = region.viewBox.w / region.viewBox.h;
      const relDiff = Math.abs(regionAspect - boardAspect) / boardAspect;
      expect(relDiff, `${region.id} aspect ${regionAspect.toFixed(4)} vs ${boardAspect.toFixed(4)}`).toBeLessThan(0.005);
    }
  });

  it('supports keyboard-accessible region buttons with aria-pressed and reduced-motion viewBox snap', async () => {
    const user = userEvent.setup();
    mockMatchMedia(true, true);
    render(<PcBuildLab />);

    const regionBar = screen.getByRole('group', { name: 'Board zoom regions' });
    const overviewBtn = within(regionBar).getByRole('button', { name: 'Overview' });
    const cpuBtn = within(regionBar).getByRole('button', { name: 'CPU' });
    const ramTopBtn = within(regionBar).getByRole('button', { name: 'RAM top' });
    const ramBotBtn = within(regionBar).getByRole('button', { name: 'RAM bottom' });
    const m2Btn = within(regionBar).getByRole('button', { name: 'M.2' });
    const pcieBtn = within(regionBar).getByRole('button', { name: 'PCIe' });

    const svg = document.querySelector('svg.pcb')!;
    expect(overviewBtn).toHaveAttribute('aria-pressed', 'true');
    expect(svg.getAttribute('viewBox')).toBe('0 0 640 630');

    // Keyboard activation moves focus and snaps viewBox immediately when prefers-reduced-motion is active
    cpuBtn.focus();
    await user.keyboard('{Enter}');
    expect(cpuBtn).toHaveAttribute('aria-pressed', 'true');
    expect(overviewBtn).toHaveAttribute('aria-pressed', 'false');
    expect(svg.getAttribute('data-active-region')).toBe('cpu');
    const cpuVb = BOARD_REGION_MAP.cpu.viewBox;
    expect(svg.getAttribute('viewBox')).toBe(`${cpuVb.x} ${cpuVb.y} ${cpuVb.w} ${cpuVb.h}`);

    for (const [btn, id] of [
      [ramTopBtn, 'ram_top'],
      [ramBotBtn, 'ram_bottom'],
      [m2Btn, 'm2'],
      [pcieBtn, 'pcie'],
      [overviewBtn, 'overview'],
    ] as const) {
      await user.click(btn);
      const vb = BOARD_REGION_MAP[id].viewBox;
      expect(btn).toHaveAttribute('aria-pressed', 'true');
      expect(svg.getAttribute('data-active-region')).toBe(id);
      expect(svg.getAttribute('viewBox')).toBe(`${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
    }
  });

  it('shows one-tap Open/Close all RAM clips button only inside RAM regions and toggles all 4 slots', async () => {
    const user = userEvent.setup();
    mockMatchMedia(true, true);
    render(<PcBuildLab />);

    expect(screen.queryByRole('button', { name: /RAM clips$/i })).not.toBeInTheDocument();

    const regionBar = screen.getByRole('group', { name: 'Board zoom regions' });
    await user.click(within(regionBar).getByRole('button', { name: 'RAM top' }));

    const toggleAllBtn = screen.getByRole('button', { name: 'Open all RAM clips' });
    await user.click(toggleAllBtn);
    expect(useStreakByteStore.getState().pc.ramSlots).toEqual({
      A1: 'clips_open',
      A2: 'clips_open',
      B1: 'clips_open',
      B2: 'clips_open',
    });

    const closeAllBtn = screen.getByRole('button', { name: 'Close all RAM clips' });
    await user.click(closeAllBtn);
    expect(useStreakByteStore.getState().pc.ramSlots).toEqual({
      A1: 'clips_closed',
      A2: 'clips_closed',
      B1: 'clips_closed',
      B2: 'clips_closed',
    });
  });

  it('auto-zooms on tray selection in Guided and Sandbox modes, but NEVER in Exam mode', async () => {
    const user = userEvent.setup();
    mockMatchMedia(true, true);
    render(<PcBuildLab />);

    const svg = document.querySelector('svg.pcb')!;
    const tray = screen.getByRole('group', { name: 'Parts tray' });

    // Guided mode: selecting tray part auto-zooms to its region
    await user.click(within(tray).getByRole('button', { name: /DDR5 RAM stick/i }));
    expect(svg.getAttribute('data-active-region')).toBe('ram_top');
    await user.click(within(tray).getByRole('button', { name: 'NVMe M.2 SSD (2280)' }));
    expect(svg.getAttribute('data-active-region')).toBe('m2');
    await user.click(within(tray).getByRole('button', { name: 'Graphics card' }));
    expect(svg.getAttribute('data-active-region')).toBe('pcie');
    await user.click(within(tray).getByRole('button', { name: 'CPU (AM5)' }));
    expect(svg.getAttribute('data-active-region')).toBe('cpu');

    // Sandbox mode: auto-zoom works too
    await user.click(screen.getByRole('button', { name: 'sandbox' }));
    await user.click(within(tray).getByRole('button', { name: 'Graphics card' }));
    expect(svg.getAttribute('data-active-region')).toBe('pcie');

    // Reset into Exam (timed session) mode on lesson/pc with XP available
    act(() => {
      useStreakByteStore.getState().resetAll();
      useStreakByteStore.getState().navigate('lesson/pc');
      useStreakByteStore.setState({
        labSessionMode: 'timed',
        labBonusXp: 200,
      });
    });
    const regionBar = screen.getByRole('group', { name: 'Board zoom regions' });
    await user.click(within(regionBar).getByRole('button', { name: 'Overview' }));
    expect(svg.getAttribute('data-active-region')).toBe('overview');

    const overviewBtn = within(regionBar).getByRole('button', { name: 'Overview' });
    const targetRegionBtns = ['CPU', 'RAM top', 'RAM bottom', 'M.2', 'PCIe'].map((label) =>
      within(regionBar).getByRole('button', { name: label }),
    );

    for (const partMatcher of ['CPU (AM5)', /DDR5 RAM stick/i, 'NVMe M.2 SSD (2280)', 'Graphics card']) {
      await user.click(within(tray).getByRole('button', { name: partMatcher }));
      // (a) No auto-zoom
      expect(svg.getAttribute('data-active-region')).toBe('overview');
      expect(svg.getAttribute('viewBox')).toBe('0 0 640 630');
      // (b) Region bar does not highlight or hint destination region
      expect(overviewBtn).toHaveAttribute('aria-pressed', 'true');
      const expectedInactiveClass = targetRegionBtns[0].className;
      for (const btn of targetRegionBtns) {
        expect(btn).toHaveAttribute('aria-pressed', 'false');
        expect(btn.className).toBe(expectedInactiveClass);
        const tokens = btn.className.split(/\s+/);
        expect(tokens).not.toContain('bg-cyan');
        expect(tokens).not.toContain('border-cyan');
      }
    }

    // (c) Hints are removed and Study Buddy remains locked in timed exam mode
    expect(screen.queryByRole('button', { name: /Hint/i })).not.toBeInTheDocument();
    const xpBeforeHint = useStreakByteStore.getState().xpSpent;
    act(() => {
      useStreakByteStore.getState().triggerPcHint();
    });
    expect(useStreakByteStore.getState().pc.hintSlots).toEqual([]);
    expect(useStreakByteStore.getState().xpSpent).toBe(xpBeforeHint);
    act(() => {
      useStreakByteStore.getState().setChatOpen(true);
    });
    expect(useStreakByteStore.getState().chat.open).toBe(false);
    expect(useStreakByteStore.getState().toastMessage).toMatch(/lab exams/i);
  });

  it('suppresses drag valid-target glow on BoardView when hideHints is true', () => {
    const pc = createInitialPcState({ initialCpuRotation: 0, buildMode: 'guided' });
    const noop = () => { };

    const { container: guidedContainer } = render(
      <BoardView
        board={DEFAULT_MOTHERBOARD}
        pc={pc}
        draggingPartId="gpu"
        showDebug={false}
        onActivateSlot={noop}
        onToggleLever={noop}
        onApplyPaste={noop}
        onToggleRamClips={noop}
        onSeatRamStick={noop}
        onRemoveM2Screw={noop}
        onPressM2Flat={noop}
        onFastenM2Screw={noop}
        onToggleGpuLatch={noop}
        onSeatGpuCard={noop}
      />,
    );
    expect(guidedContainer.querySelector('[data-slot="PCIE"]')).toHaveClass('valid-target');

    const { container: timedContainer } = render(
      <BoardView
        board={DEFAULT_MOTHERBOARD}
        pc={pc}
        draggingPartId="gpu"
        hideHints
        showDebug={false}
        onActivateSlot={noop}
        onToggleLever={noop}
        onApplyPaste={noop}
        onToggleRamClips={noop}
        onSeatRamStick={noop}
        onRemoveM2Screw={noop}
        onPressM2Flat={noop}
        onFastenM2Screw={noop}
        onToggleGpuLatch={noop}
        onSeatGpuCard={noop}
      />,
    );
    expect(timedContainer.querySelector('[data-slot="PCIE"]')).not.toHaveClass('valid-target');
  });

  it('keeps desktop on overview by default and keeps Debug/Ref Art overlays working with filtered pills when zoomed', async () => {
    const user = userEvent.setup();
    mockMatchMedia(false, true);
    render(<PcBuildLab />);

    const svg = document.querySelector('svg.pcb')!;
    const tray = screen.getByRole('group', { name: 'Parts tray' });
    expect(screen.queryByRole('group', { name: 'Board zoom regions' })).not.toBeInTheDocument();

    // Selecting a tray part on desktop stays on overview
    await user.click(within(tray).getByRole('button', { name: /DDR5 RAM stick/i }));
    expect(svg.getAttribute('data-active-region')).toBe('overview');

    // Toggle desktop Zoom ON -> region bar appears, tray select does NOT auto-zoom (phone-only <=480px),
    // and Debug pills filter to intersecting slots
    await user.click(screen.getByRole('button', { name: /Zoom OFF/i }));
    await user.click(within(tray).getByRole('button', { name: /DDR5 RAM stick/i }));
    expect(svg.getAttribute('data-active-region')).toBe('overview');
    const regionBar = screen.getByRole('group', { name: 'Board zoom regions' });
    await user.click(within(regionBar).getByRole('button', { name: 'M.2' }));
    expect(svg.getAttribute('data-active-region')).toBe('m2');

    await user.click(screen.getByRole('button', { name: /Debug OFF/i }));
    await user.click(screen.getByRole('button', { name: /Ref Art OFF/i }));
    const debugOverlay = screen.getByTestId('pc-debug-overlay');
    expect(debugOverlay).toBeInTheDocument();
    expect(screen.getByTestId('pc-ref-art-overlay')).toBeInTheDocument();
    expect(within(debugOverlay).getByText(/m2_slot_1/i)).toBeInTheDocument();
    expect(within(debugOverlay).queryByText(/dimm_b2/i)).not.toBeInTheDocument();
  });

  it('limits default region bar & auto-zoom to <=480px and caps 481..768px tablet zoom at <=1.2x', async () => {
    expect(MOBILE_ZOOM_MEDIA_QUERY).toBe('(max-width: 480px)');
    expect(TABLET_ZOOM_MEDIA_QUERY).toBe('(min-width: 481px) and (max-width: 768px)');
    expect(TABLET_MAX_ZOOM).toBe(1.2);

    const user = userEvent.setup();
    mockMatchMedia('tablet', true);
    const { container } = render(<PcBuildLab />);

    const svg = container.querySelector('svg.pcb')!;
    const tray = screen.getByRole('group', { name: 'Parts tray' });

    // Tablet starts on Overview with full labels visible and no region bar by default
    expect(screen.queryByRole('group', { name: 'Board zoom regions' })).not.toBeInTheDocument();
    expect(container.querySelectorAll('.pcb-overlay-label').length).toBeGreaterThanOrEqual(10);

    // Selecting a tray part on tablet does NOT auto-zoom
    await user.click(within(tray).getByRole('button', { name: /DDR5 RAM stick/i }));
    expect(svg.getAttribute('data-active-region')).toBe('overview');
    expect(svg.getAttribute('viewBox')).toBe('0 0 640 630');

    // Optional Zoom toggle is available and caps every region zoom at <= 1.2x while matching aspect
    await user.click(screen.getByRole('button', { name: /Zoom OFF/i }));
    const regionBar = screen.getByRole('group', { name: 'Board zoom regions' });
    const boardAspect = DEFAULT_MOTHERBOARD.viewBox.width / DEFAULT_MOTHERBOARD.viewBox.height;

    for (const region of BOARD_REGIONS) {
      if (region.id === 'overview') continue;
      await user.click(within(regionBar).getByRole('button', { name: region.label }));
      const capped = getRegionViewBox(region.id, TABLET_MAX_ZOOM);
      const zoomFactor = DEFAULT_MOTHERBOARD.viewBox.width / capped.w;
      expect(zoomFactor).toBeLessThanOrEqual(TABLET_MAX_ZOOM + 1e-9);
      const aspectDiff = Math.abs(capped.w / capped.h - boardAspect) / boardAspect;
      expect(aspectDiff).toBeLessThan(0.005);
      expect(svg.getAttribute('viewBox')).toBe(`${capped.x} ${capped.y} ${capped.w} ${capped.h}`);
    }
  });

  it('shows DDR4 vs DDR5 notch diagram on DDR4 rejection and targets M2 when selecting/dropping NVMe from ram_bottom', async () => {
    const user = userEvent.setup();
    mockMatchMedia(true, true);
    render(<PcBuildLab />);

    const regionBar = screen.getByRole('group', { name: 'Board zoom regions' });
    const tray = screen.getByRole('group', { name: 'Parts tray' });
    const svg = document.querySelector('svg.pcb')!;

    await user.click(screen.getByRole('button', { name: 'sandbox' }));

    // Zoom to RAM top, open clips, test DDR4 rejection -> notch diagram appears
    await user.click(within(regionBar).getByRole('button', { name: 'RAM top' }));
    await user.click(screen.getByRole('button', { name: 'Open all RAM clips' }));
    await user.click(within(tray).getByRole('button', { name: /DDR4 RAM/i }));
    await user.click(screen.getByRole('button', { name: 'RAM slot A2' }));
    expect(screen.getByTestId('ddr-notch-diagram')).toBeInTheDocument();

    // Switch to RAM bottom, select NVMe SSD -> auto-zooms cleanly to m2 and exposes M2 dropzone
    await user.click(within(regionBar).getByRole('button', { name: 'RAM bottom' }));
    expect(svg.getAttribute('data-active-region')).toBe('ram_bottom');
    const ramBotVb = BOARD_REGION_MAP.ram_bottom.viewBox;
    const m2Drop = DEFAULT_MOTHERBOARD.slots.find((s) => s.slotId === 'M2')!.hotspots!.dropzone;
    const visibleX = Math.max(m2Drop.x, ramBotVb.x);
    const visibleRight = Math.min(m2Drop.x + m2Drop.w, ramBotVb.x + ramBotVb.w);
    expect(visibleRight - visibleX).toBeGreaterThanOrEqual(16);

    await user.click(within(tray).getByRole('button', { name: 'NVMe M.2 SSD (2280)' }));
    expect(svg.getAttribute('data-active-region')).toBe('m2');
    expect(screen.queryByTestId('ddr-notch-diagram')).not.toBeInTheDocument();

    // Removing M2 screw and activating M2 dropzone places NVMe cleanly
    act(() => {
      useStreakByteStore.getState().removeM2Screw();
      useStreakByteStore.getState().placePcPart('M2', 'm2');
    });
    expect(useStreakByteStore.getState().pc.m2State.status).toBe('ssd_angled');
  });
});

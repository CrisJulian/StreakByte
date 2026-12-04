import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { useStreakByteStore } from '../../../store/useStreakByteStore';
import { LessonPlayerView } from '../../LessonPlayerView';

describe('Interactive Labs (PcBuildLab & NetworkBuildLab)', () => {
  beforeEach(() => {
    localStorage.clear();
    useStreakByteStore.getState().resetAll();
  });

  it('supports tap-to-place, wrong-slot hint feedback, Hint button, and Check build in PcBuildLab', async () => {
    const user = userEvent.setup();
    useStreakByteStore.getState().navigate('lesson/pc');

    render(<LessonPlayerView />);

    expect(screen.getByRole('heading', { name: 'Build a PC' })).toBeInTheDocument();
    expect(screen.getByText('Step 1 of 12')).toBeInTheDocument();

    const tray = screen.getByRole('group', { name: 'Parts tray' });
    const cpuButton = within(tray).getByRole('button', { name: 'CPU (AM5)' });
    const decoyCpuButton = within(tray).getByRole('button', { name: 'CPU (LGA1700)' });
    const pasteButton = within(tray).getByRole('button', { name: 'Thermal paste' });
    const coolerButton = within(tray).getByRole('button', { name: 'CPU cooler (AM5)' });
    const decoyCoolerButton = within(tray).getByRole('button', { name: 'CPU cooler (LGA1700)' });
    const ramButton = within(tray).getByRole('button', { name: /DDR5 RAM stick 2x/i });
    const decoyRamButton = within(tray).getByRole('button', { name: /DDR4 RAM stick 2x/i });
    const m2Button = within(tray).getByRole('button', { name: 'NVMe M.2 SSD (2280)' });
    const decoySataButton = within(tray).getByRole('button', { name: '2.5" SATA SSD' });
    const gpuButton = within(tray).getByRole('button', { name: 'Graphics card' });
    expect(ramButton).toHaveAttribute('aria-roledescription', 'draggable');

    // Debug overlay is off by default and toggles on/off
    expect(screen.queryByTestId('pc-debug-overlay')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Debug OFF/i }));
    expect(screen.getByTestId('pc-debug-overlay')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Debug ON/i }));
    expect(screen.queryByTestId('pc-debug-overlay')).not.toBeInTheDocument();

    // Trying to submit with 0/12 steps completed refuses completion and lists missing steps
    await user.click(screen.getByRole('button', { name: /Check build \(0\/12\)/i }));
    expect(useStreakByteStore.getState().view).toBe('lesson');
    expect(screen.getByText(/Build incomplete \(0\/12 steps completed\)/i)).toBeInTheDocument();

    // Mounting cooler on unrelated slot fails with placement hint
    await user.click(coolerButton);
    await user.click(screen.getByRole('button', { name: 'RAM slot A1' }));
    expect(screen.getByText(/Not there.*CPU cooler mounts/i)).toBeInTheDocument();

    // Dropping CPU while lever is down is rejected
    await user.click(cpuButton);
    await user.click(screen.getByRole('button', { name: 'CPU socket' }));
    expect(screen.getByText('Lift the lever first.')).toBeInTheDocument();

    // Lift socket lever, then reject LGA1700 decoy CPU
    await user.click(screen.getByRole('button', { name: 'Lift CPU socket lever' }));
    await user.click(decoyCpuButton);
    await user.click(screen.getByRole('button', { name: 'CPU socket' }));
    expect(screen.getByText(/LGA1700 CPU does not fit an AM5 socket/i)).toBeInTheDocument();

    // Misaligned AM5 CPU is rejected with no mistake penalty until rotated to 0°
    const badBeforeMisaligned = useStreakByteStore.getState().pc.bad;
    await user.click(cpuButton);
    await user.click(screen.getByRole('button', { name: 'CPU socket' }));
    expect(
      screen.getByText(/Align the CPU triangle marker with the socket's corner triangle first/i),
    ).toBeInTheDocument();
    expect(useStreakByteStore.getState().pc.bad).toBe(badBeforeMisaligned);

    // Rotate CPU via Rotate button / R key / tray CPU graphic until 0° aligned
    const rotateBtn = screen.getByRole('button', { name: /Rotate CPU 90°/i });
    while (useStreakByteStore.getState().pc.cpuRotation !== 0) {
      await user.click(rotateBtn);
    }
    expect(screen.getByText(/0° \(aligned\)/i)).toBeInTheDocument();

    // Place aligned AM5 CPU -> seated, cooler still blocked until lever is locked
    await user.click(screen.getByRole('button', { name: 'CPU socket' }));
    expect(screen.getByText('Step 1 of 12')).toBeInTheDocument();

    await user.click(coolerButton);
    await user.click(screen.getByRole('button', { name: 'CPU socket' }));
    expect(screen.getByText('Lock the CPU first.')).toBeInTheDocument();

    // Lock lever -> Step 1 complete -> Step 2 of 12 active
    await user.click(screen.getByRole('button', { name: 'Lock CPU socket lever' }));
    expect(screen.getByText('Step 2 of 12')).toBeInTheDocument();

    // Apply thermal paste (too little from quick click -> warning shown), wipe, then reapply via keyboard Enter (good)
    await user.click(pasteButton);
    await user.click(screen.getByRole('button', { name: 'CPU cooler mount' }));
    expect(screen.getByRole('note', { name: 'Build warnings' })).toHaveTextContent(/overheat/i);
    await user.click(screen.getByRole('button', { name: 'Wipe paste' }));
    expect(screen.queryByRole('note', { name: 'Build warnings' })).not.toBeInTheDocument();

    await user.click(pasteButton);
    const coolerMount = screen.getByRole('button', { name: 'CPU cooler mount' });
    coolerMount.focus();
    await user.keyboard('{Enter}');
    expect(useStreakByteStore.getState().pc.thermalPaste).toBe('good');

    // Decoy LGA1700 cooler is rejected, AM5 cooler mounts cleanly
    await user.click(decoyCoolerButton);
    await user.click(coolerMount);
    expect(screen.getByText(/LGA1700 cooler bracket does not fit an AM5 socket/i)).toBeInTheDocument();

    await user.click(coolerButton);
    await user.click(coolerMount);
    expect(screen.getByText('Step 3 of 12')).toBeInTheDocument();

    // Wrong slot attempt: select GPU then tap RAM slot A1
    await user.click(gpuButton);
    await user.click(screen.getByRole('button', { name: 'RAM slot A1' }));
    expect(screen.getByText(/Not there.*PCIe x16/i)).toBeInTheDocument();

    // Hint button requires 300 XP, then highlights dual-channel A2/B2 and deducts 300 XP
    const hintButton = screen.getByRole('button', { name: /Hint · 300 XP/i });
    expect(hintButton).toBeDisabled();

    act(() => {
      useStreakByteStore.setState({ labBonusXp: 600 });
    });
    expect(hintButton).not.toBeDisabled();
    await user.click(hintButton);
    expect(screen.getByText(/Use A2 and B2 for dual-channel/i)).toBeInTheDocument();
    expect(useStreakByteStore.getState().xpSpent).toBe(300);
    expect(screen.getByRole('button', { name: 'Hint used' })).toBeDisabled();

    // Closed clips reject RAM placement
    await user.click(ramButton);
    await user.click(screen.getByRole('button', { name: 'RAM slot A2' }));
    expect(screen.getByText('Open the clips first.')).toBeInTheDocument();

    // Open A2 and B2 clips; DDR4 decoy is rejected
    await user.click(screen.getByRole('button', { name: 'Open RAM slot A2 clips' }));
    await user.click(screen.getByRole('button', { name: 'Open RAM slot B2 clips' }));

    await user.click(decoyRamButton);
    await user.click(screen.getByRole('button', { name: 'RAM slot A2' }));
    expect(screen.getByText('DDR4 RAM does not fit a DDR5 slot.')).toBeInTheDocument();

    // Place DDR5 into A2 -> unseated (tray shows 1x, hint still locked), press to seat -> A2 seated
    await user.click(ramButton);
    await user.click(screen.getByRole('button', { name: 'RAM slot A2' }));
    expect(within(tray).getByRole('button', { name: /DDR5 RAM stick 1x/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hint used' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'RAM slot A2' }));
    expect(useStreakByteStore.getState().pc.ramSlots.A2).toBe('seated');

    // Place DDR5 into B2 (ram stays selected), then press to seat -> Step 4 of 6 & hint re-enabled
    expect(within(tray).getByRole('button', { name: /DDR5 RAM stick 1x/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await user.click(screen.getByRole('button', { name: 'RAM slot B2' }));
    expect(within(tray).getByRole('button', { name: /DDR5 RAM installed/i })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'RAM slot B2' }));
    expect(screen.getByText('Step 4 of 12')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Hint · 300 XP/i })).not.toBeDisabled();

    // Step 4: M.2 screw removal -> SATA decoy rejection -> NVMe angled -> flat warning -> screw place & fasten
    const looseScrewsTray = screen.getByLabelText('Loose screws');
    expect(within(looseScrewsTray).getByText(/No loose screws/i)).toBeInTheDocument();

    await user.click(m2Button);
    await user.click(screen.getByRole('button', { name: 'M.2 SSD slot' }));
    expect(screen.getByText('Remove the screw first.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Remove M.2 screw' }));
    expect(within(looseScrewsTray).getByRole('button', { name: 'M.2 screw' })).toBeInTheDocument();

    await user.click(decoySataButton);
    await user.click(screen.getByRole('button', { name: 'M.2 SSD slot' }));
    expect(screen.getByText(/SATA data and power cable connector/i)).toBeInTheDocument();

    await user.click(m2Button);
    await user.click(screen.getByRole('button', { name: 'M.2 SSD slot' }));
    expect(screen.getByTestId('m2-press-cue')).toHaveTextContent('Press flat');
    expect(screen.getByText('Step 4 of 12')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'M.2 SSD slot' }));
    expect(screen.getByRole('note', { name: 'Build warnings' })).toHaveTextContent(
      'M.2 SSD is not secured.',
    );

    await user.click(within(looseScrewsTray).getByRole('button', { name: 'M.2 screw' }));
    await user.click(screen.getByRole('button', { name: 'M.2 SSD slot' }));
    expect(within(looseScrewsTray).getByText(/No loose screws/i)).toBeInTheDocument();
    expect(screen.getByTestId('m2-fasten-cue')).toHaveTextContent('Hold to fasten');

    await user.click(screen.getByRole('button', { name: 'Fasten M.2 screw' }));
    expect(screen.queryByRole('note', { name: 'Build warnings' })).not.toBeInTheDocument();
    expect(screen.getByText('Step 5 of 12')).toBeInTheDocument();

    // Step 5: GPU latch open -> decoy PCIe x1 rejected -> place GPU -> press to seat -> Case transition
    const decoyCaptureBtn = within(tray).getByRole('button', {
      name: 'Capture card (PCIe x1)',
    });
    await user.click(gpuButton);
    await user.click(screen.getByRole('button', { name: 'PCIe x16 graphics card slot' }));
    expect(screen.getByText('Open the PCIe latch first.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Open PCIe latch' }));
    await user.click(decoyCaptureBtn);
    await user.click(screen.getByRole('button', { name: 'PCIe x16 graphics card slot' }));
    expect(screen.getByText(/PCIe x1 interface/i)).toBeInTheDocument();

    await user.click(gpuButton);
    await user.click(screen.getByRole('button', { name: 'PCIe x16 graphics card slot' }));
    expect(screen.getByTestId('gpu-press-cue')).toHaveTextContent('Press to seat');
    await user.click(document.getElementById('gpu-card-installed')!);
    expect(screen.getByText('Step 6 of 12')).toBeInTheDocument();

    // Enter Case stage
    await user.click(screen.getByRole('button', { name: 'Install the board in the case' }));
    const caseTray = screen.getByRole('group', { name: 'Parts tray' });

    // Mini-ITX decoy rejected, ATX Mid-Tower accepted
    await user.click(within(caseTray).getByRole('button', { name: 'Compact Mini-ITX Case' }));
    await user.click(screen.getByRole('button', { name: 'PC case bench' }));
    expect(screen.getByText(/Micro-ATX board, which is too large/i)).toBeInTheDocument();

    await user.click(within(caseTray).getByRole('button', { name: 'ATX Mid-Tower Case' }));
    await user.click(screen.getByRole('button', { name: 'PC case bench' }));
    expect(screen.getByText('Step 7 of 12')).toBeInTheDocument();

    // Fit Rear I/O shield, lower board, fasten 4 board screws
    await user.click(within(caseTray).getByRole('button', { name: 'Rear I/O shield' }));
    await user.click(screen.getByRole('button', { name: 'Rear I/O shield cutout' }));
    expect(screen.getByText('Step 8 of 12')).toBeInTheDocument();

    await user.click(within(caseTray).getByRole('button', { name: 'Assembled AM5 board' }));
    await user.click(screen.getByRole('button', { name: 'Motherboard standoffs bay' }));

    for (let i = 1; i <= 4; i += 1) {
      await user.click(
        within(looseScrewsTray).getByRole('button', { name: /Motherboard screw/i }),
      );
      await user.click(screen.getByRole('button', { name: 'Motherboard standoffs bay' }));
      await user.click(
        screen.getByRole('button', { name: `Fasten motherboard screw mb_screw_${i}` }),
      );
    }
    expect(screen.getByText('Step 9 of 12')).toBeInTheDocument();

    // Decoy 300W PSU rejected in Guided; 650W Modular PSU + 2 PSU screws
    await user.click(within(caseTray).getByRole('button', { name: '300W Budget PSU' }));
    await user.click(screen.getByRole('button', { name: 'PSU mount bay' }));
    expect(screen.getByText(/321W.*300W/i)).toBeInTheDocument();

    await user.click(within(caseTray).getByRole('button', { name: '650W Modular PSU' }));
    await user.click(screen.getByRole('button', { name: 'PSU mount bay' }));
    for (let i = 1; i <= 2; i += 1) {
      await user.click(within(looseScrewsTray).getByRole('button', { name: /PSU screw/i }));
      await user.click(screen.getByRole('button', { name: 'PSU mount bay' }));
      await user.click(screen.getByRole('button', { name: `Fasten PSU screw psu_screw_${i}` }));
    }
    expect(screen.getByText('Step 10 of 12')).toBeInTheDocument();

    // GPU rear bracket screw -> Step 11 of 12 (Connect power cables)
    await user.click(within(looseScrewsTray).getByRole('button', { name: 'GPU bracket screw' }));
    await user.click(screen.getByRole('button', { name: 'GPU rear expansion bracket' }));
    await user.click(
      screen.getByRole('button', { name: 'Fasten GPU bracket screw gpu_screw_1' }),
    );
    expect(screen.getByText('Step 11 of 12')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Power on' })).toBeDisabled();

    // Step 11: Wrong cable rejections + valid alternate 4+4-pin EPS + 24-pin + PCIe 8-pin
    await user.click(within(caseTray).getByRole('button', { name: 'PCIe 8-pin (GPU)' }));
    await user.click(screen.getByRole('button', { name: 'PSU PCIe VGA port' }));
    await user.click(screen.getByRole('button', { name: 'CPU 8-pin EPS header' }));
    expect(screen.getByText(/different \+12V and ground pin wiring/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'GPU 8-pin PCIe power header' }));

    await user.click(within(caseTray).getByRole('button', { name: '4-pin ATX12V (older)' }));
    await user.click(screen.getByRole('button', { name: 'PSU CPU EPS port' }));
    await user.click(screen.getByRole('button', { name: 'CPU 8-pin EPS header' }));
    expect(screen.getByText(/full 8-pin connection/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Unplug 4-pin ATX12V (older)' }));

    await user.click(within(caseTray).getByRole('button', { name: '4+4-pin EPS (CPU)' }));
    await user.click(screen.getByRole('button', { name: 'PSU CPU EPS port' }));
    await user.click(screen.getByRole('button', { name: 'CPU 8-pin EPS header' }));

    await user.click(within(caseTray).getByRole('button', { name: '24-pin ATX Cable' }));
    await user.click(screen.getByRole('button', { name: 'PSU 24-pin ATX port' }));
    await user.click(screen.getByRole('button', { name: '24-pin ATX header' }));
    expect(screen.getByText('Step 12 of 12')).toBeInTheDocument();

    // Step 12: Power on -> POST & Boot monitor -> Continue to summary -> 12 / 12
    const powerOnBtn = screen.getByRole('button', { name: 'Power on' });
    expect(powerOnBtn).not.toBeDisabled();
    await user.click(powerOnBtn);
    const bootMonitor = screen.getByRole('region', { name: 'POST & Boot monitor' });
    expect(bootMonitor).toHaveTextContent(/POST OK/i);
    expect(screen.getByText('All steps done')).toBeInTheDocument();

    await user.click(within(bootMonitor).getByRole('button', { name: 'Continue to summary' }));
    expect(useStreakByteStore.getState().view).toBe('complete');
    expect(useStreakByteStore.getState().completion?.partsValue).toBe('12 / 12');
    expect(useStreakByteStore.getState().completion?.review[0][1]).toBe('Slots A2 and B2 matched');
    expect(
      useStreakByteStore.getState().completion?.review.some(([k]) => k === 'POST & thermals'),
    ).toBe(true);
  }, 35000);

  it('supports placing 4 devices, wiring WAN & LAN cables, configuring IPs, running ping, and finishing NetworkBuildLab', async () => {
    const user = userEvent.setup();
    useStreakByteStore.getState().navigate('lesson/network');

    render(<LessonPlayerView />);

    expect(screen.getByLabelText('Build a network')).toBeInTheDocument();
    expect(screen.getByText('Step 1 of 5')).toBeInTheDocument();

    // Hint requires 300 XP, locks once bought on Router step, and unlocks after placing Router
    const netHintButton = screen.getByRole('button', { name: /Hint · 300 XP/i });
    expect(netHintButton).toBeDisabled();

    act(() => {
      useStreakByteStore.setState({ labBonusXp: 600 });
    });
    expect(netHintButton).not.toBeDisabled();
    await user.click(netHintButton);
    expect(screen.getByText(/Select Router in the tray/i)).toBeInTheDocument();
    expect(useStreakByteStore.getState().xpSpent).toBe(300);
    expect(screen.getByRole('button', { name: 'Hint used' })).toBeDisabled();

    // Place Router, Switch, PC, and Laptop
    const devicesTray = screen.getByRole('group', { name: 'Devices' });
    const routerBtn = within(devicesTray).getByRole('button', { name: 'Router' });
    expect(routerBtn).toHaveAttribute('aria-roledescription', 'draggable');
    await user.click(routerBtn);
    await user.click(screen.getByRole('button', { name: 'Router slot' }));
    expect(routerBtn).toBeDisabled();
    expect(screen.getByRole('button', { name: /Hint · 300 XP/i })).not.toBeDisabled();

    await user.click(within(devicesTray).getByRole('button', { name: '8-Port Switch' }));
    await user.click(screen.getByRole('button', { name: '8-Port Switch slot' }));

    await user.click(within(devicesTray).getByRole('button', { name: 'Workstation PC' }));
    await user.click(screen.getByRole('button', { name: 'Workstation PC slot' }));

    await user.click(within(devicesTray).getByRole('button', { name: 'Laptop' }));
    await user.click(screen.getByRole('button', { name: 'Laptop slot' }));
    expect(screen.getByText('Step 2 of 5')).toBeInTheDocument();

    // Test connection fails before wiring & IPs are complete
    await user.click(screen.getByRole('button', { name: /Test connection/i }));
    expect(useStreakByteStore.getState().view).toBe('lesson');
    expect(screen.getByText(/Connection test failed\. Still needed:/i)).toBeInTheDocument();

    // Ethernet on WAN is rejected; Fiber on WAN succeeds
    const cablesTray = screen.getByRole('group', { name: 'Cables' });
    await user.click(within(cablesTray).getByRole('button', { name: 'Ethernet Cat6' }));
    await user.click(screen.getByRole('button', { name: 'WAN link from ISP to Router' }));
    expect(screen.getByText(/Plug Fiber or Coax into the ISP/i)).toBeInTheDocument();

    await user.click(within(cablesTray).getByRole('button', { name: 'Fiber (WAN)' }));
    await user.click(screen.getByRole('button', { name: 'WAN link from ISP to Router' }));

    // Wire Router -> Switch, Switch -> PC, Switch -> Laptop with Ethernet Cat6
    await user.click(within(cablesTray).getByRole('button', { name: 'Ethernet Cat6' }));
    await user.click(screen.getByRole('button', { name: 'LAN uplink from Router to Switch' }));
    expect(screen.getByText('Step 3 of 5')).toBeInTheDocument();

    await user.click(within(cablesTray).getByRole('button', { name: 'Ethernet Cat6' }));
    await user.click(screen.getByRole('button', { name: 'Ethernet link from Switch to Workstation PC' }));

    await user.click(within(cablesTray).getByRole('button', { name: 'Ethernet Cat6' }));
    await user.click(screen.getByRole('button', { name: 'Ethernet link from Switch to Laptop' }));
    expect(screen.getByText('Step 4 of 5')).toBeInTheDocument();

    // Configure PC first
    await user.click(screen.getByRole('button', { name: 'PC, click to set up' }));
    const pcIpInput = screen.getByLabelText('IP address');
    await user.clear(pcIpInput);
    await user.type(pcIpInput, '192.168.1.10');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText('PC: 192.168.1.10')).toBeInTheDocument();

    // Open Laptop, test invalid IP error, then save valid IP
    await user.click(screen.getByRole('button', { name: 'Laptop, click to set up' }));
    const laptopIpInput = screen.getByLabelText('IP address');
    await user.clear(laptopIpInput);
    await user.type(laptopIpInput, '999.1.1.1');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText(/Enter four numbers from 0 to 255/i)).toBeInTheDocument();
    expect(laptopIpInput).toHaveAttribute('aria-invalid', 'true');

    await user.clear(laptopIpInput);
    await user.type(laptopIpInput, '192.168.1.20');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText('Laptop: 192.168.1.20')).toBeInTheDocument();
    expect(screen.getByText('Step 5 of 5')).toBeInTheDocument();

    // Run ping verification, then Finish build
    await user.click(screen.getByRole('button', { name: /Test connection/i }));
    expect(screen.getByText('All steps done')).toBeInTheDocument();
    expect(screen.getByText(/All ping checks passed/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Finish build' }));
    expect(useStreakByteStore.getState().view).toBe('complete');
    expect(useStreakByteStore.getState().completion?.xp).toBe('+150');
    expect(useStreakByteStore.getState().completion?.partsValue).toBe('4 / 4');
  }, 15000);

  it('supports keyboard Enter/Space tap-to-place without KeyboardSensor hijack and keeps StepBadges non-blocking', async () => {
    const user = userEvent.setup();
    useStreakByteStore.getState().navigate('lesson/pc');

    const { container } = render(<LessonPlayerView />);

    // Keyboard user opens A2 clips, selects DDR5 RAM, places in A2, and presses Enter to seat
    const a2Clips = screen.getByRole('button', { name: 'Open RAM slot A2 clips' });
    a2Clips.focus();
    await user.keyboard('{Enter}');

    const tray = screen.getByRole('group', { name: 'Parts tray' });
    const ramButton = within(tray).getByRole('button', { name: /DDR5 RAM stick 2x/i });
    ramButton.focus();
    await user.keyboard('{Enter}');
    expect(ramButton).toHaveAttribute('aria-pressed', 'true');

    const slotA2 = screen.getByRole('button', { name: 'RAM slot A2' });
    slotA2.focus();
    await user.keyboard('{Enter}');
    expect(within(tray).getByRole('button', { name: /DDR5 RAM stick 1x/i })).toBeInTheDocument();
    await user.keyboard('{Enter}');
    expect(useStreakByteStore.getState().pc.ramSlots.A2).toBe('seated');

    // Step badges rendered over slots must not block clicks
    const badges = container.querySelectorAll('g.badge');
    expect(badges.length).toBeGreaterThanOrEqual(4);
    badges.forEach((badge) => {
      expect(badge).toHaveAttribute('pointer-events', 'none');
    });
  });

  it('counts down from chosen time in Timed mode and shows Time\'s Up failure modal at zero', async () => {
    const user = userEvent.setup();
    useStreakByteStore.getState().setSetupMode('timed');
    useStreakByteStore.getState().setSetupLength('5');
    useStreakByteStore.getState().openSetup('pc');
    useStreakByteStore.getState().startSessionFromModal();

    expect(useStreakByteStore.getState().lessonSeconds).toBe(300);

    render(<LessonPlayerView />);
    expect(screen.getByText('5:00')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Hint/i })).not.toBeInTheDocument();

    // Wrong-slot placement in Timed mode records a mistake without leaking the target slot name
    act(() => {
      useStreakByteStore.getState().placePcPart('A1', 'gpu');
    });
    expect(useStreakByteStore.getState().pc.bad).toBe(1);
    expect(screen.getByText('Not there. That part does not belong in this slot.')).toBeInTheDocument();

    // Switching to Network lab in Timed mode also hides the Hint button and strips wrong-slot hints
    await user.click(screen.getByRole('button', { name: 'Final Lesson: Build a Network' }));
    expect(screen.queryByRole('button', { name: /Hint/i })).not.toBeInTheDocument();
    act(() => {
      useStreakByteStore.getState().placeNetworkDevice('pc', 'router');
    });
    expect(useStreakByteStore.getState().net.bad).toBe(1);
    expect(screen.getByText('Wrong slot. That device does not belong here.')).toBeInTheDocument();

    // Tick down to 0
    act(() => {
      useStreakByteStore.setState({ lessonSeconds: 1 });
      useStreakByteStore.getState().tickLessonTimer();
    });
    expect(useStreakByteStore.getState().lessonSeconds).toBe(0);
    expect(useStreakByteStore.getState().labTimedOut).toBe(true);

    expect(screen.getByRole('alertdialog', { name: "Time's up" })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(useStreakByteStore.getState().labTimedOut).toBe(false);
    expect(useStreakByteStore.getState().lessonSeconds).toBe(300);
  });

  it('rotates the CPU via the tray CPU graphic button and the R key', async () => {
    const user = userEvent.setup();
    useStreakByteStore.getState().navigate('lesson/pc');
    render(<LessonPlayerView />);

    const initialRot = useStreakByteStore.getState().pc.cpuRotation;
    expect(initialRot).not.toBe(0);

    await user.click(screen.getByRole('button', { name: 'Rotate CPU (AM5) graphic' }));
    expect(useStreakByteStore.getState().pc.cpuRotation).toBe(((initialRot + 90) % 360));

    await user.keyboard('r');
    expect(useStreakByteStore.getState().pc.cpuRotation).toBe(((initialRot + 180) % 360));
  });
});

import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { useStreakByteStore } from '../../../store/useStreakByteStore';
import { LessonPlayerView } from '../../LessonPlayerView';

describe('Hands-on lab XP-gated checklist sub-steps', () => {
  beforeEach(() => {
    localStorage.clear();
    useStreakByteStore.getState().resetAll();
  });

  it('keeps main PC checklist steps visible while locking specific sub-steps until unlocked with XP', async () => {
    const user = userEvent.setup();
    useStreakByteStore.getState().navigate('lesson/pc');

    render(<LessonPlayerView />);

    const checklist = screen.getByRole('region', { name: 'Build checklist' });
    // Main steps remain visible
    expect(within(checklist).getByText('Install CPU')).toBeInTheDocument();
    expect(within(checklist).getByText('Mount cooler')).toBeInTheDocument();
    expect(within(checklist).getByText('Insert RAM')).toBeInTheDocument();

    // Specific CPU sub-steps stay hidden before buying a hint
    expect(screen.queryByRole('list', { name: 'Install CPU sub-steps' })).not.toBeInTheDocument();
    expect(within(checklist).queryByText('Lift lever')).not.toBeInTheDocument();

    // Inline unlock button is disabled at 0 XP
    const inlineUnlock = within(checklist).getByRole('button', {
      name: /Unlock 3 specific steps for Install CPU \(300 XP\)/i,
    });
    expect(inlineUnlock).toBeDisabled();

    // Grant 600 XP -> inline button enables and spends 300 XP to reveal specific sub-steps
    act(() => {
      useStreakByteStore.setState({ labBonusXp: 600 });
    });
    expect(within(checklist).getByText('600 XP')).toBeInTheDocument();
    expect(inlineUnlock).not.toBeDisabled();

    await user.click(inlineUnlock);

    expect(useStreakByteStore.getState().xpSpent).toBe(300);
    expect(within(checklist).getByText('300 XP')).toBeInTheDocument();

    const cpuSubList = screen.getByRole('list', { name: 'Install CPU sub-steps' });
    expect(within(cpuSubList).getByText('Lift lever')).toBeInTheDocument();
    expect(within(cpuSubList).getByText('Place CPU')).toBeInTheDocument();
    expect(within(cpuSubList).getByText('Lock lever')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hint used' })).toBeDisabled();

    // Lifting the CPU lever checks off the first revealed sub-step live
    await user.click(screen.getByRole('button', { name: 'Lift CPU socket lever' }));
    expect(within(cpuSubList).getByText('Lift lever').closest('li')).toHaveTextContent('✓Lift lever');

    // Finish CPU installation -> advances to Mount cooler, whose specific sub-steps are locked
    while (useStreakByteStore.getState().pc.cpuRotation !== 0) {
      await user.click(screen.getByRole('button', { name: /Rotate CPU 90°/i }));
    }
    const tray = screen.getByRole('group', { name: 'Parts tray' });
    await user.click(within(tray).getByRole('button', { name: 'CPU (AM5)' }));
    await user.click(screen.getByRole('button', { name: 'CPU socket' }));
    await user.click(screen.getByRole('button', { name: 'Lock CPU socket lever' }));

    expect(screen.queryByRole('list', { name: 'Mount cooler sub-steps' })).not.toBeInTheDocument();
    expect(
      within(checklist).getByRole('button', {
        name: /Unlock 2 specific steps for Mount cooler \(300 XP\)/i,
      }),
    ).not.toBeDisabled();
  });

  it('shows locked-in-Timed-mode message under active PC step sub-steps', () => {
    useStreakByteStore.getState().setSetupMode('timed');
    useStreakByteStore.getState().openSetup('pc');
    useStreakByteStore.getState().startSessionFromModal();

    render(<LessonPlayerView />);

    const checklist = screen.getByRole('region', { name: 'Build checklist' });
    expect(within(checklist).getByText('Specific steps locked in Timed mode')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Install CPU sub-steps' })).not.toBeInTheDocument();
  });

  it('unlocks LAN checklist specific sub-steps in NetworkBuildLab using XP and ticks off completed devices', async () => {
    const user = userEvent.setup();
    useStreakByteStore.setState({ labBonusXp: 600 });
    useStreakByteStore.getState().navigate('lesson/network');

    render(<LessonPlayerView />);

    const checklist = screen.getByRole('region', { name: 'Network checklist' });
    expect(within(checklist).getByText('Place 4 devices')).toBeInTheDocument();
    expect(within(checklist).getByText('Wire WAN & uplink')).toBeInTheDocument();
    expect(
      screen.queryByRole('list', { name: 'Place 4 devices sub-steps' }),
    ).not.toBeInTheDocument();

    const unlockBtn = within(checklist).getByRole('button', {
      name: /Unlock 4 specific steps for Place 4 devices \(300 XP\)/i,
    });
    await user.click(unlockBtn);

    expect(useStreakByteStore.getState().xpSpent).toBe(300);
    const subList = screen.getByRole('list', { name: 'Place 4 devices sub-steps' });
    expect(within(subList).getByText('Place Router')).toBeInTheDocument();
    expect(within(subList).getByText('Place 8-Port Switch')).toBeInTheDocument();

    // Placing Router checks off the first sub-step while remaining sub-steps stay visible
    const devicesTray = screen.getByRole('group', { name: 'Devices' });
    await user.click(within(devicesTray).getByRole('button', { name: 'Router' }));
    await user.click(screen.getByRole('button', { name: 'Router slot' }));

    expect(within(subList).getByText('Place Router').closest('li')).toHaveTextContent('✓Place Router');
  });
});

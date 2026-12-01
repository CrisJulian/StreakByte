import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { services } from '../../composition';
import type { DuelRoom } from '../../domain/rules/duel';
import { useStreakByteStore } from '../../store/useStreakByteStore';
import { ArenaView } from '../ArenaView';

const CLASSROOMS = [
  { id: 'c-1', name: 'CS 3103', joinCode: 'A2UPVM', createdBy: 'u-1', memberCount: 2 },
  { id: 'c-2', name: 'NetLab', joinCode: 'NET123', createdBy: 'u-2', memberCount: 4 },
];

function makeOpenRoom(overrides: Partial<DuelRoom> = {}): DuelRoom {
  return {
    id: 'duel-open-1',
    code: 'JOIN99',
    classroomId: 'c-1',
    track: 'mixed',
    wagerXp: 0,
    wagerMode: 'xp',
    status: 'waiting',
    questionIds: ['hw-1-1'],
    hostId: 'u-2',
    hostName: 'Kurt Andrei',
    hostReady: false,
    hostScore: null,
    hostTimeMs: null,
    hostAnswers: [],
    guestId: null,
    guestName: null,
    guestReady: false,
    guestScore: null,
    guestTimeMs: null,
    guestAnswers: [],
    startedAt: null,
    createdAt: new Date().toISOString(),
    winnerId: null,
    settled: false,
    bountyXp: 0,
    fullByteBonusXp: 0,
    shieldAwarded: false,
    shieldConsumed: false,
    ...overrides,
  };
}

describe('ArenaView classroom challenges', () => {
  beforeEach(() => {
    localStorage.clear();
    window.location.hash = '#arena';
    useStreakByteStore.getState().resetAll();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    useStreakByteStore.getState().resetAll();
  });

  it('defaults Invite scope to the selected classroom and respects manually switching to private', async () => {
    const user = userEvent.setup();
    vi.spyOn(services.duel, 'listOpenClassroomDuels').mockResolvedValue([]);
    vi.spyOn(services.duel, 'subscribeClassroomDuels').mockReturnValue(() => undefined);
    const createSpy = vi
      .spyOn(services.duel, 'createDuel')
      .mockResolvedValue(makeOpenRoom({ hostId: 'u-1', hostName: 'Cris', classroomId: 'c-2' }));
    const leaveSpy = vi
      .spyOn(services.duel, 'cancelOrForfeitDuel')
      .mockResolvedValue(makeOpenRoom({ status: 'cancelled' }));

    act(() => {
      useStreakByteStore.setState({
        isGuest: false,
        authUser: { id: 'u-1', email: 'cris@example.com', displayName: 'Cris' },
        classrooms: CLASSROOMS,
        selectedClassroomId: 'c-2',
      });
    });

    render(<ArenaView />);

    const select = screen.getByLabelText('Invite scope') as HTMLSelectElement;
    expect(select.value).toBe('c-2');

    await user.click(screen.getByRole('button', { name: 'Create 1v1 Room' }));
    expect(createSpy).toHaveBeenCalledWith(expect.objectContaining({ classroomId: 'c-2' }));
    expect(screen.getByText(/Shared with classroom: NetLab/)).toBeInTheDocument();

    // Return to lobby and explicitly choose Private room code only — must not be overridden
    await user.click(screen.getByRole('button', { name: 'Leave Room' }));
    expect(leaveSpy).toHaveBeenCalledWith('duel-open-1');
    const scopeAfterLeave = screen.getByLabelText('Invite scope') as HTMLSelectElement;
    await user.selectOptions(scopeAfterLeave, '');
    expect(scopeAfterLeave.value).toBe('');
  });

  it('syncs classrooms + refreshes open challenges on Refresh click and shows Rejoin vs Accept', async () => {
    const ownRoom = makeOpenRoom({ id: 'd-own', code: 'OWN111', hostId: 'u-1', hostName: 'Cris' });
    const peerRoom = makeOpenRoom({
      id: 'd-peer',
      code: 'PEER22',
      hostId: 'u-2',
      hostName: 'Kurt Andrei',
    });

    const loadClassroomsSpy = vi
      .spyOn(services.progress, 'loadMyClassrooms')
      .mockResolvedValue(CLASSROOMS);
    const listSpy = vi
      .spyOn(services.duel, 'listOpenClassroomDuels')
      .mockResolvedValueOnce([ownRoom])
      .mockResolvedValue([ownRoom, peerRoom]);
    vi.spyOn(services.duel, 'subscribeClassroomDuels').mockReturnValue(() => undefined);

    act(() => {
      useStreakByteStore.setState({
        isGuest: false,
        authUser: { id: 'u-1', email: 'cris@example.com', displayName: 'Cris' },
        classrooms: [CLASSROOMS[0]],
        selectedClassroomId: 'c-1',
      });
    });

    render(<ArenaView />);

    await waitFor(() => {
      expect(screen.getByText(/Cris \(you\) · Mixed/)).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: 'Rejoin' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));

    await waitFor(() => {
      expect(loadClassroomsSpy).toHaveBeenCalledTimes(1);
      expect(listSpy).toHaveBeenCalledWith(['c-1', 'c-2']);
      expect(screen.getByText(/Kurt Andrei · Mixed/)).toBeInTheDocument();
      expect(useStreakByteStore.getState().toastMessage).toBe(
        'Found 2 open classroom challenges.',
      );
    });
    expect(screen.getByRole('button', { name: 'Accept' })).toBeInTheDocument();
  });

  it('automatically refreshes Classroom Challenges when realtime reports a duels table change', async () => {
    let realtimeCb: (() => void) | undefined;
    vi.spyOn(services.duel, 'subscribeClassroomDuels').mockImplementation((_ids, onChange) => {
      realtimeCb = onChange;
      return () => undefined;
    });
    const listSpy = vi
      .spyOn(services.duel, 'listOpenClassroomDuels')
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([makeOpenRoom()]);

    act(() => {
      useStreakByteStore.setState({
        isGuest: false,
        authUser: { id: 'u-1', email: 'cris@example.com', displayName: 'Cris' },
        classrooms: [CLASSROOMS[0]],
      });
    });

    render(<ArenaView />);
    await waitFor(() => expect(listSpy).toHaveBeenCalledTimes(1));
    expect(screen.getByText(/No open classroom duels right now/i)).toBeInTheDocument();

    act(() => {
      realtimeCb?.();
    });

    await waitFor(() => {
      expect(screen.getByText(/Kurt Andrei · Mixed/)).toBeInTheDocument();
    });
  });
});

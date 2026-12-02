import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ARENA_SCENARIO_BY_ID } from '../../data/arenaScenarios';
import { getQuizQuestionById } from '../../data/quizBank';
import { resolveArenaQuestion } from '../../domain/rules/arenaQuestions';
import type { DuelRoom } from '../../domain/rules/duel';
import { useStreakByteStore } from '../../store/useStreakByteStore';
import { ArenaView } from '../ArenaView';

describe('ArenaView post-battle review', () => {
  beforeEach(() => {
    localStorage.clear();
    window.location.hash = '';
    useStreakByteStore.getState().resetAll();
  });

  afterEach(() => {
    vi.useRealTimers();
    cleanup();
    vi.restoreAllMocks();
    useStreakByteStore.getState().resetAll();
  });

  it('shows all questions, right/wrong breakdowns, explanations, and BYTE Bot answers after a Test 1v1 duel', async () => {
    vi.useFakeTimers();

    act(() => {
      useStreakByteStore.getState().setAuthUser({
        id: 'u-1',
        email: 'ada@example.com',
        displayName: 'Ada Lovelace',
      });
      useStreakByteStore.getState().startBotTestDuel('mixed');
      useStreakByteStore.setState((s) => ({
        activeDuel: s.activeDuel
          ? { ...s.activeDuel, startedAt: new Date(Date.now() - 5000).toISOString() }
          : null,
      }));
    });

    const active = useStreakByteStore.getState().activeDuel!;
    const questions = active.questionIds
      .map((id) => resolveArenaQuestion(id, ARENA_SCENARIO_BY_ID, getQuizQuestionById))
      .filter((q): q is NonNullable<typeof q> => Boolean(q));
    expect(questions).toHaveLength(8);

    render(<ArenaView />);

    // During an active duel, stats bar & lobby header are hidden so the battle stage takes focus
    expect(screen.queryByRole('region', { name: 'Your Arena record' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Arena' })).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Battle question stage' })).toBeInTheDocument();
    expect(screen.getByText('VS')).toBeInTheDocument();

    // Intentionally miss questions #2 and #5 (indices 1 and 4), answer the rest right
    for (let i = 0; i < questions.length; i += 1) {
      const q = questions[i];
      const shouldMiss = i === 1 || i === 4;
      const pickIndex = shouldMiss ? (q.correctIndex + 1) % q.choices.length : q.correctIndex;
      const choiceButtons = screen
        .getAllByRole('button')
        .filter((b) => /^[ABCD]/.test(b.textContent ?? ''));
      fireEvent.click(choiceButtons[pickIndex]);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(300);
      });
    }

    expect(screen.getByRole('region', { name: 'Your Arena record' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Battle Review' })).toBeInTheDocument();
    expect(screen.getAllByText(/6 right · 2 wrong/i)).toHaveLength(2);
    expect(screen.getAllByText('BYTE Bot (Test)').length).toBeGreaterThanOrEqual(1);

    const reviewList = screen.getByRole('list');
    expect(within(reviewList).getAllByRole('listitem')).toHaveLength(8);
    expect(within(reviewList).getByText(questions[1].explanation)).toBeInTheDocument();

    // Filter to Missed (2) and Correct (6)
    fireEvent.click(screen.getByRole('button', { name: 'Missed (2)' }));
    const missedItems = within(screen.getByRole('list')).getAllByRole('listitem');
    expect(missedItems).toHaveLength(2);
    expect(within(missedItems[0]).getByText(`Bit 2 · ${questions[1].topic}`)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Correct (6)' }));
    expect(within(screen.getByRole('list')).getAllByRole('listitem')).toHaveLength(6);

    fireEvent.click(screen.getByRole('button', { name: 'All (8)' }));
    expect(within(screen.getByRole('list')).getAllByRole('listitem')).toHaveLength(8);
  });

  it('displays live 1v1 opponent choices and accuracy breakdown from the guest perspective', async () => {
    const user = userEvent.setup();
    const tokenIds = [
      'quiz:hw-1-1:12345',
      'quiz:net-1-1:23456',
      'arena:arena-hw-1:34567',
    ];
    const resolved = tokenIds
      .map((id) => resolveArenaQuestion(id, ARENA_SCENARIO_BY_ID, getQuizQuestionById))
      .filter((q): q is NonNullable<typeof q> => Boolean(q));

    const wrong0 = (resolved[0].correctIndex + 1) % resolved[0].choices.length;
    const wrong1 = (resolved[1].correctIndex + 1) % resolved[1].choices.length;

    const finishedRoom: DuelRoom = {
      id: 'duel-live-1',
      code: 'LV99ZZ',
      classroomId: null,
      track: 'mixed',
      wagerXp: 100,
      wagerMode: 'xp',
      status: 'finished',
      questionIds: tokenIds,
      hostId: 'host-1',
      hostName: 'Ada Lovelace',
      hostReady: true,
      hostScore: 2,
      hostTimeMs: 11200,
      hostAnswers: [wrong0, resolved[1].correctIndex, resolved[2].correctIndex],
      guestId: 'guest-2',
      guestName: 'Grace Hopper',
      guestReady: true,
      guestScore: 2,
      guestTimeMs: 9800,
      guestAnswers: [resolved[0].correctIndex, wrong1, resolved[2].correctIndex],
      startedAt: new Date(Date.now() - 20_000).toISOString(),
      winnerId: 'guest-2',
      settled: true,
      bountyXp: 0,
      fullByteBonusXp: 0,
      shieldAwarded: false,
      shieldConsumed: false,
    };

    act(() => {
      useStreakByteStore.getState().setAuthUser({
        id: 'guest-2',
        email: 'grace@example.com',
        displayName: 'Grace Hopper',
      });
      useStreakByteStore.getState().setActiveDuel(finishedRoom);
    });

    render(<ArenaView />);

    expect(screen.getByRole('heading', { name: 'Victory!' })).toBeInTheDocument();
    expect(screen.getAllByText(/Ada Lovelace/).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/Grace Hopper \(you\)/)).toBeInTheDocument();

    const letters = ['A', 'B', 'C', 'D'] as const;
    const items = within(screen.getByRole('list')).getAllByRole('listitem');
    expect(items).toHaveLength(3);

    // On Bit 1, Grace answered correctly and Ada picked wrong0
    expect(within(items[0]).getAllByText('Correct')).toHaveLength(2);
    expect(within(items[0]).getByText('Wrong')).toBeInTheDocument();
    expect(
      within(items[0]).getByText(`${letters[wrong0]} · ${resolved[0].choices[wrong0]}`),
    ).toBeInTheDocument();

    // Filter to Missed (1) for Grace -> shows Bit 2
    await user.click(screen.getByRole('button', { name: 'Missed (1)' }));
    const missed = within(screen.getByRole('list')).getAllByRole('listitem');
    expect(missed).toHaveLength(1);
    expect(within(missed[0]).getByText(`Bit 2 · ${resolved[1].topic}`)).toBeInTheDocument();
  });
});

import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useStreakByteStore } from '../../store/useStreakByteStore';
import { ArenaView } from '../ArenaView';
import { QuizView } from '../QuizView';

describe('QuizView keyboard navigation (1–4, Tab, Enter)', () => {
  beforeEach(() => {
    localStorage.clear();
    window.location.hash = '';
    useStreakByteStore.getState().resetAll();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    useStreakByteStore.getState().resetAll();
  });

  it('selects options A–D with keys 1–4, submits with Enter, locks choices, and advances on Enter', async () => {
    const user = userEvent.setup();
    act(() => {
      useStreakByteStore.getState().syncFromHash('#quiz/hw-1');
    });
    render(<QuizView />);

    const getRadios = () => screen.getAllByRole('radio');

    await user.keyboard('1');
    expect(getRadios()[0]).toHaveAttribute('aria-checked', 'true');
    expect(getRadios()[0]).toHaveFocus();

    await user.keyboard('2');
    expect(getRadios()[1]).toHaveAttribute('aria-checked', 'true');

    await user.keyboard('3');
    expect(getRadios()[2]).toHaveAttribute('aria-checked', 'true');

    await user.keyboard('4');
    expect(getRadios()[3]).toHaveAttribute('aria-checked', 'true');

    await user.keyboard('{Enter}');
    expect(useStreakByteStore.getState().quiz?.submitted).toBe(true);
    expect(screen.getByRole('button', { name: 'Next question' })).toHaveFocus();

    // Pressing 1 after submit must not change the selected choice
    await user.keyboard('1');
    expect(getRadios()[3]).toHaveAttribute('aria-checked', 'true');

    await user.keyboard('{Enter}');
    expect(useStreakByteStore.getState().quiz?.index).toBe(1);
    expect(useStreakByteStore.getState().quiz?.submitted).toBe(false);
  });

  it('tabs sequentially through options A–D and Check answer, and selects focused option with Enter without prematurely submitting', async () => {
    const user = userEvent.setup();
    act(() => {
      useStreakByteStore.getState().syncFromHash('#quiz/hw-1');
    });
    render(<QuizView />);

    const radios = screen.getAllByRole('radio');
    const checkBtn = screen.getByRole('button', { name: 'Check answer' });

    await user.tab();
    expect(radios[0]).toHaveFocus();

    await user.tab();
    expect(radios[1]).toHaveFocus();

    await user.tab();
    expect(radios[2]).toHaveFocus();

    // First Enter on unselected Option C selects it without submitting
    await user.keyboard('{Enter}');
    expect(radios[2]).toHaveAttribute('aria-checked', 'true');
    expect(useStreakByteStore.getState().quiz?.submitted).toBe(false);

    await user.tab();
    expect(radios[3]).toHaveFocus();

    await user.tab();
    expect(checkBtn).toHaveFocus();
  });
});

describe('ArenaView keyboard navigation (1–4, Tab)', () => {
  beforeEach(() => {
    localStorage.clear();
    window.location.hash = '';
    useStreakByteStore.getState().resetAll();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    useStreakByteStore.getState().resetAll();
  });

  it('picks option B when pressing key 2 during an active 1v1 duel', async () => {
    const user = userEvent.setup();
    act(() => {
      useStreakByteStore.getState().startBotTestDuel('mixed');
      useStreakByteStore.setState((s) => ({
        activeDuel: s.activeDuel
          ? { ...s.activeDuel, startedAt: new Date(Date.now() - 5000).toISOString() }
          : null,
      }));
    });

    render(<ArenaView />);

    const buttons = screen.getAllByRole('button').filter((b) => /^[ABCD]/.test(b.textContent ?? ''));
    expect(buttons).toHaveLength(4);

    await user.keyboard('2');

    // Choice buttons disable immediately while transitioning and Option B shows feedback styling
    for (const btn of buttons) {
      expect(btn).toBeDisabled();
    }
    expect(buttons[1].className).toMatch(/border-(green|red)/);
    expect(screen.getAllByText(/\/8 right/).length).toBeGreaterThanOrEqual(2);
  });

  it('cycles Tab focus across duel choices A–D and ignores 1–4 when typing in the room code input', async () => {
    const user = userEvent.setup();
    act(() => {
      useStreakByteStore.getState().setAuthUser({
        id: 'u-1',
        email: 'ada@example.com',
        displayName: 'Ada Lovelace',
      });
    });

    const { rerender } = render(<ArenaView />);

    // In lobby, typing 1234 into Duel room code works normally
    const codeInput = screen.getByLabelText('Duel room code');
    await user.click(codeInput);
    await user.keyboard('1234');
    expect(codeInput).toHaveValue('1234');

    // Enter active duel past countdown and verify Tab walks A -> B -> C -> D
    act(() => {
      useStreakByteStore.getState().startBotTestDuel('mixed');
      useStreakByteStore.setState((s) => ({
        activeDuel: s.activeDuel
          ? { ...s.activeDuel, startedAt: new Date(Date.now() - 5000).toISOString() }
          : null,
      }));
    });
    rerender(<ArenaView />);

    const choiceBtns = screen
      .getAllByRole('button')
      .filter((b) => /^[ABCD]/.test(b.textContent ?? ''));
    expect(choiceBtns).toHaveLength(4);

    await user.tab();
    expect(choiceBtns[0]).toHaveFocus();

    await user.tab();
    expect(choiceBtns[1]).toHaveFocus();

    await user.tab();
    expect(choiceBtns[2]).toHaveFocus();

    await user.tab();
    expect(choiceBtns[3]).toHaveFocus();
  });
});

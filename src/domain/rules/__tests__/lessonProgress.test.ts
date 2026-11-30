import { describe, expect, it } from 'vitest';
import type { LessonCompletion, LessonKind } from '../../entities/progress';
import {
  deriveTrackProgress,
  DEFAULT_PASS_MARK,
  getCompletedSectionPrefix,
  isLessonComplete,
  isLessonUnlocked,
  isQuizPassed,
  lessonKeyFor,
  mergeCompletedSections,
  normalizeCompletedSections,
  recordCompletion,
  recordSectionCompletion,
} from '../lessonProgress';

const done = (key: string, correct = 4): LessonCompletion => ({
  lessonKey: key,
  correct,
  total: 4,
  completedAt: '2026-11-24T00:00:00.000Z',
});

const HW: LessonKind[] = ['learn', 'learn', 'learn', 'learn', 'learn', 'final'];
const NET: LessonKind[] = ['learn', 'learn', 'learn', 'learn', 'final'];

describe('quiz pass mark', () => {
  it('defaults to 12 of 15', () => {
    expect(DEFAULT_PASS_MARK).toBe(12);
    expect(isQuizPassed(12, 15)).toBe(true);
    expect(isQuizPassed(15, 15)).toBe(true);
    expect(isQuizPassed(11, 15)).toBe(false);
    expect(isQuizPassed(0, 15)).toBe(false);
  });

  it('never passes an empty quiz and never needs more than the question count', () => {
    expect(isQuizPassed(0, 0)).toBe(false);
    expect(isQuizPassed(2, 2)).toBe(true);
    expect(isQuizPassed(3, 4, 4)).toBe(false);
  });
});

describe('recordCompletion', () => {
  it('compares percentages, so a longer quiz cannot lower an old perfect score', () => {
    const old = done('hw-1', 4);
    const longer = { ...done('hw-1', 12), total: 15 };
    expect(recordCompletion([old], longer)[0]).toMatchObject({ correct: 4, total: 4 });
  });

  it('adds a lesson once and is idempotent', () => {
    const once = recordCompletion([], done('hw-1', 3));
    const twice = recordCompletion(once, done('hw-1', 3));
    expect(twice).toHaveLength(1);
    expect(isLessonComplete(twice, 'hw-1')).toBe(true);
  });

  it('keeps the best score and the first date', () => {
    const first = { ...done('hw-1', 3), completedAt: 'first' };
    const better = { ...done('hw-1', 4), completedAt: 'second' };
    const list = recordCompletion([first], better);
    expect(list).toHaveLength(1);
    expect(list[0].correct).toBe(4);
    expect(list[0].completedAt).toBe('first');
    expect(recordCompletion(list, done('hw-1', 3))[0].correct).toBe(4);
  });

  it('does not change the input list', () => {
    const input: LessonCompletion[] = [];
    recordCompletion(input, done('hw-1'));
    expect(input).toHaveLength(0);
  });
});

describe('deriveTrackProgress', () => {
  it('starts with lesson 1 current and lessons 2 to Final Lesson locked sequentially', () => {
    const p = deriveTrackProgress('hw', HW, []);
    expect(p.lessons.map((l) => l.status)).toEqual(['cur', 'lock', 'lock', 'lock', 'lock', 'lock']);
    expect(p.lessons[1].lockMessage).toBe('Finish lesson 1 to unlock');
    expect(p.lessons[5].lockMessage).toBe('Finish lessons 1 to 5 to unlock');
    expect(p.doneCount).toBe(0);
    expect(p.total).toBe(6);
  });

  it('unlocks lesson 2 once lesson 1 is passed while keeping later lessons locked', () => {
    const p = deriveTrackProgress('hw', HW, [done('hw-1')]);
    expect(p.lessons.map((l) => l.status)).toEqual(['done', 'cur', 'lock', 'lock', 'lock', 'lock']);
    expect(p.lessons[2].lockMessage).toBe('Finish lessons 1 to 2 to unlock');
    expect(isLessonUnlocked('hw', HW, [done('hw-1')], 1)).toBe(true);
    expect(isLessonUnlocked('hw', HW, [done('hw-1')], 2)).toBe(false);
  });

  it('uses the right message for the networking track', () => {
    const p = deriveTrackProgress('net', NET, []);
    expect(p.lessons[4].status).toBe('lock');
    expect(p.lessons[4].lockMessage).toBe('Finish lessons 1 to 4 to unlock');
  });

  it('stays locked while even one earlier lesson is missing', () => {
    const completions = [1, 2, 3, 5].map((n) => done(`hw-${n}`));
    const p = deriveTrackProgress('hw', HW, completions);
    expect(p.lessons[3].status).toBe('cur');
    expect(p.lessons[5].status).toBe('lock');
    expect(isLessonUnlocked('hw', HW, completions, 5)).toBe(false);
  });

  it('unlocks the Final Lesson when lessons 1 to 5 are done, and it becomes current', () => {
    const completions = [1, 2, 3, 4, 5].map((n) => done(`hw-${n}`));
    const p = deriveTrackProgress('hw', HW, completions);
    expect(p.lessons.map((l) => l.status)).toEqual(['done', 'done', 'done', 'done', 'done', 'cur']);
    expect(p.lessons[5].lockMessage).toBeUndefined();
    expect(isLessonUnlocked('hw', HW, completions, 5)).toBe(true);
  });

  it('leaves Final Lessons open when unlockFinal is enabled', () => {
    const p = deriveTrackProgress('hw', HW, [], { unlockFinal: true });
    expect(p.lessons.map((l) => l.status)).toEqual(['cur', 'lock', 'lock', 'lock', 'lock', 'open']);
    expect(p.lessons[5].lockMessage).toBeUndefined();
  });

  it('counts done lessons for any order of completion', () => {
    const p = deriveTrackProgress('net', NET, [done('net-2'), done('net-1')]);
    expect(p.doneCount).toBe(2);
    expect(p.lessons[2].status).toBe('cur');
  });

  it('ignores completions from another track', () => {
    const p = deriveTrackProgress('net', NET, [done('hw-1'), done('hw-2')]);
    expect(p.doneCount).toBe(0);
  });

  it('builds lesson keys the same way the quiz bank does', () => {
    expect(lessonKeyFor('hw', 0)).toBe('hw-1');
    expect(lessonKeyFor('net', 4)).toBe('net-5');
  });
});

describe('completed section helpers', () => {
  it('normalizes arbitrary inputs into valid sorted non-negative indices per lesson key', () => {
    expect(normalizeCompletedSections(null)).toEqual({});
    expect(normalizeCompletedSections([1, 2])).toEqual({});
    expect(
      normalizeCompletedSections({
        'hw-1': [2, 0, -1, 1.5, 2, 'x'],
        'bad_key!': [0],
        'net-2': [],
      }),
    ).toEqual({ 'hw-1': [0, 2] });
  });

  it('merges completed sections monotonically across devices', () => {
    expect(mergeCompletedSections({ 'hw-1': [0, 2] }, { 'hw-1': [1, 2], 'net-1': [0] })).toEqual({
      'hw-1': [0, 1, 2],
      'net-1': [0],
    });
  });

  it('records section completion idempotently and computes consecutive prefix', () => {
    const first = recordSectionCompletion({}, 'hw-3', 0);
    expect(first).toEqual({ 'hw-3': [0] });
    expect(recordSectionCompletion(first, 'hw-3', 0)).toBe(first);
    expect(recordSectionCompletion(first, 'hw-3', -1)).toBe(first);
    expect(recordSectionCompletion(first, 'bad', 0)).toBe(first);

    const second = recordSectionCompletion(first, 'hw-3', 2);
    expect(getCompletedSectionPrefix(second['hw-3'], 5)).toBe(1);
    const third = recordSectionCompletion(second, 'hw-3', 1);
    expect(getCompletedSectionPrefix(third['hw-3'], 5)).toBe(3);
  });
});

import { describe, expect, it } from 'vitest';
import type { SrsState } from '../models/srs.model';
import { LeitnerScheduler, leitnerInterval } from './leitner.scheduler';

function makeState(overrides: Partial<SrsState> = {}): SrsState {
  return {
    algo: 'leitner',
    state: 'new',
    ease: 2.5,
    intervalDays: 0,
    reps: 0,
    lapses: 0,
    box: 1,
    due: '2026-08-29',
    lastReviewed: null,
    ...overrides,
  };
}

const today = new Date(2026, 7, 29); // 2026-08-29 local

describe('leitnerInterval', () => {
  it('returns powers of two for boxes 1..5', () => {
    expect(leitnerInterval(1)).toBe(1);
    expect(leitnerInterval(2)).toBe(2);
    expect(leitnerInterval(3)).toBe(4);
    expect(leitnerInterval(4)).toBe(8);
    expect(leitnerInterval(5)).toBe(16);
  });

  it('clamps out-of-range boxes', () => {
    expect(leitnerInterval(0)).toBe(1);
    expect(leitnerInterval(9)).toBe(16);
  });
});

describe('LeitnerScheduler', () => {
  const scheduler = new LeitnerScheduler();

  it('moves one box forward on "good" with the box interval', () => {
    const next = scheduler.schedule(makeState(), 'good', today);
    expect(next.box).toBe(2);
    expect(next.intervalDays).toBe(2);
    expect(next.due).toBe('2026-08-31');
    expect(next.state).toBe('learning');
  });

  it('moves two boxes forward on "easy"', () => {
    const next = scheduler.schedule(makeState(), 'easy', today);
    expect(next.box).toBe(3);
    expect(next.intervalDays).toBe(4);
    expect(next.due).toBe('2026-09-02');
  });

  it('resets to box 1 on "again" as relearning', () => {
    const state = makeState({ box: 4, intervalDays: 8, reps: 6, lapses: 0 });
    const next = scheduler.schedule(state, 'again', today);
    expect(next.box).toBe(1);
    expect(next.intervalDays).toBe(1);
    expect(next.state).toBe('relearning');
    expect(next.reps).toBe(0);
    expect(next.lapses).toBe(1);
  });

  it('stays in box 1 on "hard"', () => {
    const next = scheduler.schedule(makeState({ box: 1 }), 'hard', today);
    expect(next.box).toBe(1);
    expect(next.intervalDays).toBe(1);
  });

  it('drops one box on "hard" when box > 1', () => {
    const next = scheduler.schedule(makeState({ box: 4, intervalDays: 8 }), 'hard', today);
    expect(next.box).toBe(3);
    expect(next.intervalDays).toBe(4);
  });

  it('caps progression at box 5', () => {
    const fromFive = scheduler.schedule(makeState({ box: 5, intervalDays: 16 }), 'good', today);
    expect(fromFive.box).toBe(5);
    expect(fromFive.intervalDays).toBe(16);

    const easyFromFour = scheduler.schedule(makeState({ box: 4, intervalDays: 8 }), 'easy', today);
    expect(easyFromFour.box).toBe(5);
    expect(easyFromFour.intervalDays).toBe(16);
  });

  it('keeps ease at 2.5 for schema compatibility', () => {
    const next = scheduler.schedule(makeState({ box: 3, intervalDays: 4 }), 'good', today);
    expect(next.ease).toBe(2.5);
  });

  it('promotes relearning cards to review on a passing grade', () => {
    const relearning = makeState({ state: 'relearning', box: 1, intervalDays: 1 });
    const next = scheduler.schedule(relearning, 'good', today);
    expect(next.state).toBe('review');
    expect(next.box).toBe(2);
  });
});

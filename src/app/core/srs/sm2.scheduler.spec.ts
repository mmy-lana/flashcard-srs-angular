import { describe, expect, it } from 'vitest';
import type { SrsState } from '../models/srs.model';
import { Sm2Scheduler } from './sm2.scheduler';

function makeState(overrides: Partial<SrsState> = {}): SrsState {
  return {
    algo: 'sm2',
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

describe('Sm2Scheduler', () => {
  const scheduler = new Sm2Scheduler();

  it('schedules a first "good" as a 1-day learning step', () => {
    const next = scheduler.schedule(makeState(), 'good', today);
    expect(next.intervalDays).toBe(1);
    expect(next.state).toBe('learning');
    expect(next.reps).toBe(1);
    expect(next.lapses).toBe(0);
    expect(next.due).toBe('2026-08-30');
    expect(next.lastReviewed).not.toBeNull();
  });

  it('follows the 1 -> 6 -> 6*ease interval ladder for "good"', () => {
    const first = scheduler.schedule(makeState(), 'good', today);
    expect(first.intervalDays).toBe(1);

    const second = scheduler.schedule(first, 'good', new Date(2026, 7, 30));
    expect(second.intervalDays).toBe(6);
    expect(second.state).toBe('review');
    expect(second.reps).toBe(2);
    expect(second.due).toBe('2026-09-05');

    const third = scheduler.schedule(second, 'good', new Date(2026, 8, 5));
    expect(third.intervalDays).toBe(Math.round(6 * 2.5));
    expect(third.intervalDays).toBe(15);
    expect(third.due).toBe('2026-09-20');
  });

  it('keeps ease unchanged on "good" (base SM-2 delta is zero at q=4)', () => {
    const next = scheduler.schedule(makeState(), 'good', today);
    expect(next.ease).toBe(2.5);
  });

  it('resets reps, increments lapses, drops to 1 day and reduces ease on "again"', () => {
    const state = makeState({ state: 'review', ease: 2.5, intervalDays: 30, reps: 5, lapses: 2 });
    const next = scheduler.schedule(state, 'again', today);
    expect(next.reps).toBe(0);
    expect(next.lapses).toBe(3);
    expect(next.state).toBe('relearning');
    expect(next.intervalDays).toBe(1);
    expect(next.ease).toBeCloseTo(2.3, 5);
    expect(next.due).toBe('2026-08-30');
  });

  it('applies the "hard" modifier: at least prev+1 days and ease -0.15', () => {
    const state = makeState({ state: 'review', ease: 2.5, intervalDays: 6, reps: 2 });
    const next = scheduler.schedule(state, 'hard', today);
    // base interval round(6 * 2.5) = 15 -> max(6+1, round(15*0.8)=12) = 12
    expect(next.intervalDays).toBe(12);
    expect(next.ease).toBeCloseTo(2.35, 5);
    expect(next.reps).toBe(3);
    expect(next.due).toBe('2026-09-10');
  });

  it('applies the "hard" modifier on a first pass without shrinking below 1 day', () => {
    const next = scheduler.schedule(makeState(), 'hard', today);
    expect(next.intervalDays).toBe(1);
    expect(next.state).toBe('learning');
  });

  it('applies the "easy" modifier: interval *1.3 and ease +0.15', () => {
    const state = makeState({ state: 'review', ease: 2.5, intervalDays: 6, reps: 2 });
    const next = scheduler.schedule(state, 'easy', today);
    // base 15 -> round(15 * 1.3) = round(19.5) = 20
    expect(next.intervalDays).toBe(20);
    expect(next.ease).toBeCloseTo(2.65, 5);
    expect(next.reps).toBe(3);
    expect(next.due).toBe('2026-09-18');
  });

  it('clamps ease to the [1.3, 3.0] floor/ceiling', () => {
    let state = makeState({ state: 'review', intervalDays: 10, reps: 3 });
    for (let i = 0; i < 10; i++) {
      state = scheduler.schedule(state, 'again', today);
    }
    expect(state.ease).toBe(1.3);

    state = makeState({ state: 'review', intervalDays: 10, reps: 3, ease: 1.3 });
    for (let i = 0; i < 20; i++) {
      state = scheduler.schedule(state, 'easy', today);
    }
    expect(state.ease).toBeCloseTo(3.0, 5);
  });

  it('computes due dates across month boundaries', () => {
    const jan = new Date(2026, 0, 31);
    const next = scheduler.schedule(makeState(), 'good', jan);
    expect(next.due).toBe('2026-02-01');
  });

  it('computes due dates across leap-year boundaries', () => {
    const leap = new Date(2024, 1, 28);
    const next = scheduler.schedule(makeState(), 'good', leap);
    expect(next.due).toBe('2024-02-29');
  });

  it('is interruptible: scheduling an "again" after a "good" re-queues tomorrow', () => {
    const good = scheduler.schedule(makeState(), 'good', today);
    const again = scheduler.schedule(good, 'again', today);
    expect(again.state).toBe('relearning');
    expect(again.intervalDays).toBe(1);
    expect(again.due).toBe('2026-08-30');
  });
});

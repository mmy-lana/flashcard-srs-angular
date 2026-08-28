import { describe, expect, it } from 'vitest';
import { createNewSrsState, createScheduler } from './scheduler.factory';
import { LeitnerScheduler } from './leitner.scheduler';
import { Sm2Scheduler } from './sm2.scheduler';

describe('createScheduler', () => {
  it('returns an SM-2 scheduler by default', () => {
    expect(createScheduler('sm2')).toBeInstanceOf(Sm2Scheduler);
  });

  it('returns a Leitner scheduler for "leitner"', () => {
    expect(createScheduler('leitner')).toBeInstanceOf(LeitnerScheduler);
  });
});

describe('createNewSrsState', () => {
  it('creates a default new-card state due today', () => {
    const today = new Date(2026, 7, 29);
    const state = createNewSrsState('sm2', today);
    expect(state).toEqual({
      algo: 'sm2',
      state: 'new',
      ease: 2.5,
      intervalDays: 0,
      reps: 0,
      lapses: 0,
      box: 1,
      due: '2026-08-29',
      lastReviewed: null,
    });
  });

  it('honors the leitner algorithm choice', () => {
    const state = createNewSrsState('leitner', new Date(2026, 0, 1));
    expect(state.algo).toBe('leitner');
  });
});

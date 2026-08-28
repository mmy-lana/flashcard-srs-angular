import type { SrsAlgo, SrsState } from '../models/srs.model';
import { toIsoDate } from '../util/date.util';
import { LeitnerScheduler } from './leitner.scheduler';
import type { Scheduler } from './scheduler';
import { Sm2Scheduler } from './sm2.scheduler';

export function createScheduler(algo: SrsAlgo): Scheduler {
  return algo === 'leitner' ? new LeitnerScheduler() : new Sm2Scheduler();
}

/** Default SrsState for a freshly created card. */
export function createNewSrsState(algo: SrsAlgo, today: Date): SrsState {
  return {
    algo,
    state: 'new',
    ease: 2.5,
    intervalDays: 0,
    reps: 0,
    lapses: 0,
    box: 1,
    due: toIsoDate(today),
    lastReviewed: null,
  };
}

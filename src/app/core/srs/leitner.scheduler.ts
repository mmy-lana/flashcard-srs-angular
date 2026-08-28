import type { SrsState } from '../models/srs.model';
import { SRS_LEITNER_BOXES } from '../models/srs.model';
import { addDays, startOfDay, toIsoDate } from '../util/date.util';
import type { Scheduler } from './scheduler';
import type { Grade } from '../models/srs.model';

/** Box n interval in days: 2^(n-1) -> 1, 2, 4, 8, 16. */
export function leitnerInterval(box: number): number {
  return Math.pow(2, Math.max(1, Math.min(box, SRS_LEITNER_BOXES)) - 1);
}

export class LeitnerScheduler implements Scheduler {
  readonly algo = 'leitner' as const;

  schedule(state: SrsState, grade: Grade, today: Date): SrsState {
    let box = state.box;
    let nextState: SrsState['state'];
    let reps = state.reps;
    let lapses = state.lapses;

    if (grade === 'again') {
      box = 1;
      nextState = 'relearning';
      reps = 0;
      lapses += 1;
    } else {
      reps += 1;
      nextState = state.state === 'new' ? 'learning' : 'review';
      if (grade === 'hard') {
        box = box > 1 ? box - 1 : 1;
      } else if (grade === 'good') {
        box = Math.min(box + 1, SRS_LEITNER_BOXES);
      } else {
        // easy
        box = Math.min(box + 2, SRS_LEITNER_BOXES);
      }
    }

    const intervalDays = leitnerInterval(box);
    const due = toIsoDate(addDays(startOfDay(today), intervalDays));

    return {
      algo: 'leitner',
      state: nextState,
      ease: 2.5,
      intervalDays,
      reps,
      lapses,
      box,
      due,
      lastReviewed: new Date().toISOString(),
    };
  }
}

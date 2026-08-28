import type { SrsState } from '../models/srs.model';
import { SRS_EASE_MAX, SRS_EASE_MIN } from '../models/srs.model';
import { clamp } from '../util/clamp.util';
import { addDays, startOfDay, toIsoDate } from '../util/date.util';
import type { Scheduler } from './scheduler';
import type { Grade } from '../models/srs.model';

/** Maps UI grades to SM-2 quality scores. */
export const GRADE_TO_QUALITY: Readonly<Record<Grade, number>> = {
  again: 1,
  hard: 3,
  good: 4,
  easy: 5,
};

export class Sm2Scheduler implements Scheduler {
  readonly algo = 'sm2' as const;

  schedule(state: SrsState, grade: Grade, today: Date): SrsState {
    const quality = GRADE_TO_QUALITY[grade];
    const prevInterval = state.intervalDays;
    let ease = state.ease;
    let reps = state.reps;
    let lapses = state.lapses;
    let intervalDays: number;
    let nextState: SrsState['state'];

    if (grade === 'again') {
      // Fail: reset reps, count a lapse, relearn tomorrow, ease -0.2.
      reps = 0;
      lapses += 1;
      intervalDays = 1;
      nextState = 'relearning';
      ease = clamp(ease - 0.2, SRS_EASE_MIN, SRS_EASE_MAX);
    } else {
      // Passing grades: standard interval ladder, then per-grade modifiers.
      if (reps === 0) {
        intervalDays = 1;
        nextState = 'learning';
      } else if (reps === 1) {
        intervalDays = 6;
        nextState = 'review';
      } else {
        intervalDays = Math.round(prevInterval * ease);
        nextState = 'review';
      }
      reps += 1;

      if (grade === 'hard') {
        intervalDays = Math.max(prevInterval + 1, Math.round(intervalDays * 0.8));
        ease = clamp(ease - 0.15, SRS_EASE_MIN, SRS_EASE_MAX);
      } else if (grade === 'easy') {
        intervalDays = Math.round(intervalDays * 1.3);
        ease = clamp(ease + 0.15, SRS_EASE_MIN, SRS_EASE_MAX);
      } else {
        // good: base SM-2 ease formula with q=4 (net delta is 0 at q=4).
        ease = clamp(
          ease + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)),
          SRS_EASE_MIN,
          SRS_EASE_MAX,
        );
      }
    }

    const due = toIsoDate(addDays(startOfDay(today), intervalDays));

    return {
      algo: 'sm2',
      state: nextState,
      ease,
      intervalDays,
      reps,
      lapses,
      box: 0,
      due,
      lastReviewed: new Date().toISOString(),
    };
  }
}

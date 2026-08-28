import type { Grade, SrsAlgo, SrsState } from '../models/srs.model';

export interface Scheduler {
  readonly algo: SrsAlgo;
  schedule(state: SrsState, grade: Grade, today: Date): SrsState;
}

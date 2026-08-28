export type Grade = 'again' | 'hard' | 'good' | 'easy';
export type SrsAlgo = 'sm2' | 'leitner';
export type CardState = 'new' | 'learning' | 'review' | 'relearning';

export interface SrsState {
  algo: SrsAlgo;
  state: CardState;
  ease: number; // SM-2 ease factor (>=1.3)
  intervalDays: number; // current scheduled interval
  reps: number; // successful repetitions
  lapses: number; // times forgotten
  box: number; // Leitner box 1..5 (0 when using sm2)
  due: string; // start-of-day ISO date (YYYY-MM-DD)
  lastReviewed: string | null; // full ISO timestamp
}

export const SRS_EASE_MIN = 1.3;
export const SRS_EASE_MAX = 3.0;
export const SRS_LEITNER_BOXES = 5;

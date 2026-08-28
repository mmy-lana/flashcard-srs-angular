import type { Grade } from './srs.model';

export interface SessionReview {
  cardId: string;
  grade: Grade;
  ts: string;
}

export interface SessionLog {
  id: string;
  deckId: string | null;
  startedAt: string;
  endedAt: string | null;
  reviews: SessionReview[];
  cardsDue: number;
  cardsDone: number;
}

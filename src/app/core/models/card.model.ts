import type { SrsState } from './srs.model';

export interface Card {
  id: string;
  deckId: string;
  front: string; // markdown
  back: string; // markdown
  tags: string[];
  srs: SrsState;
  createdAt: string;
  updatedAt: string;
}

export interface CardInput {
  deckId: string;
  front: string;
  back: string;
  tags: string[];
}

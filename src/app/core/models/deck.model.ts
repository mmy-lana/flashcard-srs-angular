export type DeckColor =
  'pastel-rose' | 'pastel-amber' | 'pastel-sky' | 'pastel-mint' | 'pastel-lavender';

export interface Deck {
  id: string;
  name: string;
  description: string;
  color: DeckColor;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface DeckInput {
  name: string;
  description: string;
  color: DeckColor;
  tags: string[];
}

export const DECK_COLORS: readonly DeckColor[] = [
  'pastel-rose',
  'pastel-amber',
  'pastel-sky',
  'pastel-mint',
  'pastel-lavender',
];

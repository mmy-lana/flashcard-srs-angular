export const STORAGE_KEYS = {
  decks: 'flashcard-srs.decks',
  cards: 'flashcard-srs.cards',
  sessions: 'flashcard-srs.sessions',
  streak: 'flashcard-srs.streak',
  settings: 'flashcard-srs.settings',
  seeded: 'flashcard-srs.seeded',
} as const;

export type StorageKey = (typeof STORAGE_KEYS)[keyof typeof STORAGE_KEYS];

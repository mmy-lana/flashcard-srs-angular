import { describe, expect, it } from 'vitest';
import type { Card } from '../models/card.model';
import type { Deck } from '../models/deck.model';
import { buildJsonExport } from './json.exporter';
import { importJsonExport } from './json.importer';

function makeDeck(overrides: Partial<Deck> = {}): Deck {
  return {
    id: 'deck-1',
    name: 'Spanish Basics',
    description: 'Starter vocabulary.',
    color: 'pastel-rose',
    tags: [],
    createdAt: '2026-08-29T00:00:00.000Z',
    updatedAt: '2026-08-29T00:00:00.000Z',
    ...overrides,
  };
}

function makeCard(overrides: Partial<Card> = {}): Card {
  return {
    id: 'card-1',
    deckId: 'deck-1',
    front: 'hola',
    back: 'hello',
    tags: ['greeting'],
    createdAt: '2026-08-29T00:00:00.000Z',
    updatedAt: '2026-08-29T00:00:00.000Z',
    srs: {
      algo: 'sm2',
      state: 'new',
      ease: 2.5,
      intervalDays: 0,
      reps: 0,
      lapses: 0,
      box: 1,
      due: '2026-08-29',
      lastReviewed: null,
    },
    ...overrides,
  };
}

function exportJson(decks: Deck[], cards: Card[]): string {
  return JSON.stringify(buildJsonExport(decks, cards));
}

describe('importJsonExport', () => {
  it('reports an empty file', () => {
    const result = importJsonExport('   ', 'replace', { decks: [], cards: [] });
    expect(result.errors).toHaveLength(1);
    expect(result.cards).toHaveLength(0);
  });

  it('reports malformed JSON', () => {
    const result = importJsonExport('{oops', 'replace', { decks: [], cards: [] });
    expect(result.errors).toEqual(['File is not valid JSON.']);
  });

  it('reports validation failures without injecting data', () => {
    const raw = JSON.stringify({ version: 3, exportedAt: 'x', decks: [], cards: [] });
    const result = importJsonExport(raw, 'replace', { decks: [], cards: [] });
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.decks).toEqual([]);
    expect(result.cards).toEqual([]);
  });

  it('replaces existing content with the imported content', () => {
    const existing = { decks: [makeDeck({ id: 'old' })], cards: [makeCard({ id: 'old-card' })] };
    const imported = {
      decks: [makeDeck({ id: 'new' })],
      cards: [makeCard({ id: 'new-card', deckId: 'new' })],
    };
    const result = importJsonExport(
      exportJson(imported.decks, imported.cards),
      'replace',
      existing,
    );
    expect(result.decks.map((d) => d.id)).toEqual(['new']);
    expect(result.cards.map((c) => c.id)).toEqual(['new-card']);
  });

  it('merges by id, preferring imported items on collision', () => {
    const existing = {
      decks: [
        makeDeck({ id: 'shared', name: 'Old Name' }),
        makeDeck({ id: 'keep', name: 'Keep Me' }),
      ],
      cards: [makeCard({ id: 'shared-card' })],
    };
    const imported = {
      decks: [makeDeck({ id: 'shared', name: 'New Name' })],
      cards: [makeCard({ id: 'shared-card', front: 'nuevo' })],
    };
    const result = importJsonExport(exportJson(imported.decks, imported.cards), 'merge', existing);
    expect(result.decks).toHaveLength(2);
    expect(result.decks.find((d) => d.id === 'shared')?.name).toBe('New Name');
    expect(result.decks.find((d) => d.id === 'keep')).toBeDefined();
    expect(result.cards.find((c) => c.id === 'shared-card')?.front).toBe('nuevo');
  });

  it('adds everything as new entities with fresh ids and remapped deck links', () => {
    const existing = {
      decks: [makeDeck({ id: 'existing' })],
      cards: [makeCard({ id: 'c-existing' })],
    };
    const imported = {
      decks: [makeDeck({ id: 'dup-id', name: 'Imported Deck' })],
      cards: [makeCard({ id: 'dup-card', deckId: 'dup-id', front: 'nuevo', back: 'new' })],
    };
    const result = importJsonExport(exportJson(imported.decks, imported.cards), 'new', existing);
    expect(result.decks).toHaveLength(2);
    expect(result.cards).toHaveLength(2);

    const freshDeck = result.decks.find((d) => d.name === 'Imported Deck');
    expect(freshDeck?.id).not.toBe('dup-id');
    const freshCard = result.cards.find((c) => c.front === 'nuevo');
    expect(freshCard?.id).not.toBe('dup-card');
    expect(freshCard?.deckId).toBe(freshDeck?.id);
  });
});

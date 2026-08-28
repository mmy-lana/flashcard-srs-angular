import { describe, expect, it } from 'vitest';
import type { Card } from '../models/card.model';
import type { Deck } from '../models/deck.model';
import { validateExportPayload } from './schema.validator';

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

describe('validateExportPayload', () => {
  it('accepts a well-formed payload', () => {
    const result = validateExportPayload({
      version: 1,
      exportedAt: '2026-08-29T00:00:00.000Z',
      decks: [makeDeck()],
      cards: [makeCard()],
    });
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it('rejects a non-object payload', () => {
    expect(validateExportPayload(null).valid).toBe(false);
    expect(validateExportPayload('nope').valid).toBe(false);
    expect(validateExportPayload([1, 2]).valid).toBe(false);
  });

  it('rejects an unsupported version', () => {
    const result = validateExportPayload({ version: 2, exportedAt: 'x', decks: [], cards: [] });
    expect(result.errors).toContain('version: expected 1');
  });

  it('rejects decks with wrong types', () => {
    const result = validateExportPayload({
      version: 1,
      exportedAt: 'x',
      decks: [
        {
          id: '',
          name: 42,
          description: 'd',
          color: 'neon',
          tags: 'no',
          createdAt: 1,
          updatedAt: 2,
        },
      ],
      cards: [],
    });
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes('id'))).toBe(true);
    expect(result.errors.some((e) => e.includes('name'))).toBe(true);
    expect(result.errors.some((e) => e.includes('color'))).toBe(true);
    expect(result.errors.some((e) => e.includes('tags'))).toBe(true);
  });

  it('rejects cards with a broken SRS state', () => {
    const card = makeCard();
    card.srs = { ...card.srs, algo: 'quantum', ease: 'fast' } as unknown as typeof card.srs;
    const result = validateExportPayload({
      version: 1,
      exportedAt: 'x',
      decks: [makeDeck()],
      cards: [card],
    });
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes('algo'))).toBe(true);
    expect(result.errors.some((e) => e.includes('ease'))).toBe(true);
  });

  it('rejects cards missing front/back', () => {
    const card = makeCard();
    card.front = '';
    card.back = '';
    const result = validateExportPayload({
      version: 1,
      exportedAt: 'x',
      decks: [makeDeck()],
      cards: [card],
    });
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes('front'))).toBe(true);
    expect(result.errors.some((e) => e.includes('back'))).toBe(true);
  });

  it('rejects a non-string lastReviewed', () => {
    const card = makeCard();
    card.srs = { ...card.srs, lastReviewed: 123 } as unknown as typeof card.srs;
    const result = validateExportPayload({
      version: 1,
      exportedAt: 'x',
      decks: [makeDeck()],
      cards: [card],
    });
    expect(result.errors.some((e) => e.includes('lastReviewed'))).toBe(true);
  });

  it('rejects missing or non-object srs', () => {
    const missingSrs = makeCard();
    delete (missingSrs as { srs?: unknown }).srs;
    const result = validateExportPayload({
      version: 1,
      exportedAt: 'x',
      decks: [makeDeck()],
      cards: [missingSrs as unknown as Card],
    });
    expect(result.errors.some((e) => e.includes('srs'))).toBe(true);
  });

  it('rejects non-array decks and cards collections', () => {
    const result = validateExportPayload({ version: 1, exportedAt: 'x', decks: 'nope', cards: 42 });
    expect(result.errors).toContain('decks: expected an array');
    expect(result.errors).toContain('cards: expected an array');
  });

  it('rejects a missing exportedAt', () => {
    const result = validateExportPayload({ version: 1, decks: [], cards: [] });
    expect(result.errors).toContain('exportedAt: expected a string');
  });

  it('reports a deck entry that is not an object', () => {
    const result = validateExportPayload({ version: 1, exportedAt: 'x', decks: [null], cards: [] });
    expect(result.errors.some((e) => e.startsWith('decks[0]'))).toBe(true);
  });

  it('reports nested errors with paths', () => {
    const result = validateExportPayload({
      version: 1,
      exportedAt: 'x',
      decks: [makeDeck()],
      cards: [{ id: 1 }],
    });
    expect(result.errors.some((e) => e.startsWith('cards[0]'))).toBe(true);
  });
});

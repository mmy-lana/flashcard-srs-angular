import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Card } from '../models/card.model';
import type { Deck } from '../models/deck.model';
import { buildJsonExport, downloadJsonExport } from './json.exporter';

afterEach(() => {
  vi.restoreAllMocks();
});

function makeDeck(): Deck {
  return {
    id: 'deck-1',
    name: 'Spanish Basics',
    description: 'Starter vocabulary.',
    color: 'pastel-rose',
    tags: [],
    createdAt: '2026-08-29T00:00:00.000Z',
    updatedAt: '2026-08-29T00:00:00.000Z',
  };
}

function makeCard(): Card {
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
  };
}

describe('buildJsonExport', () => {
  it('produces a versioned export with timestamp', () => {
    const payload = buildJsonExport([makeDeck()], [makeCard()]);
    expect(payload.version).toBe(1);
    expect(payload.exportedAt).toEqual(expect.any(String));
    expect(payload.decks).toHaveLength(1);
    expect(payload.cards).toHaveLength(1);
    expect(JSON.parse(JSON.stringify(payload)).decks[0].id).toBe('deck-1');
  });

  it('triggers a JSON file download with a dated name', () => {
    vi.stubGlobal('URL', {
      createObjectURL: vi.fn(() => 'blob:fake'),
      revokeObjectURL: vi.fn(),
    });
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    downloadJsonExport([makeDeck()], [makeCard()]);
    expect(click).toHaveBeenCalledTimes(1);
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:fake');
  });
});

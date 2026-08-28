import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Card } from '../models/card.model';
import type { Deck } from '../models/deck.model';
import { buildCsvExport, downloadCsvExport, escapeCsvField } from './csv.exporter';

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

function makeCard(overrides: Partial<Card> = {}): Card {
  return {
    id: 'card-1',
    deckId: 'deck-1',
    front: 'hola',
    back: 'hello',
    tags: ['greeting', 'starter'],
    createdAt: '2026-08-29T00:00:00.000Z',
    updatedAt: '2026-08-29T00:00:00.000Z',
    srs: {
      algo: 'sm2',
      state: 'review',
      ease: 2.5,
      intervalDays: 6,
      reps: 2,
      lapses: 1,
      box: 0,
      due: '2026-09-04',
      lastReviewed: '2026-08-29T08:00:00.000Z',
    },
    ...overrides,
  };
}

describe('escapeCsvField', () => {
  it('leaves plain fields untouched', () => {
    expect(escapeCsvField('hola')).toBe('hola');
  });

  it('quotes fields containing commas, quotes, or newlines', () => {
    expect(escapeCsvField('a,b')).toBe('"a,b"');
    expect(escapeCsvField('say "hi"')).toBe('"say ""hi"""');
    expect(escapeCsvField('line1\nline2')).toBe('"line1\nline2"');
  });
});

describe('buildCsvExport', () => {
  it('emits a header plus one row per card', () => {
    const csv = buildCsvExport([makeDeck()], [makeCard()]);
    const lines = csv.split('\n');
    expect(lines[0]).toBe(
      'deckId,deckName,front,back,tags,state,ease,intervalDays,reps,lapses,due,lastReviewed',
    );
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain('deck-1');
    expect(lines[1]).toContain('Spanish Basics');
    expect(lines[1]).toContain('greeting|starter');
    expect(lines[1]).toContain('review');
  });

  it('escapes markdown and quoted content per RFC 4180', () => {
    const card = makeCard({ front: 'What is a "closure"?', back: 'A function, bundled.' });
    const csv = buildCsvExport([makeDeck()], [card]);
    expect(csv).toContain('"What is a ""closure""?"');
    expect(csv).toContain('"A function, bundled."');
  });

  it('resolves deck names through the decks list', () => {
    const deck = makeDeck();
    deck.name = 'JS & TS Trivia';
    const csv = buildCsvExport([deck], [makeCard()]);
    expect(csv).toContain('JS & TS Trivia');
  });

  it('renders empty lastReviewed as an empty field', () => {
    const card = makeCard();
    card.srs.lastReviewed = null;
    const csv = buildCsvExport([makeDeck()], [card]);
    const row = csv.split('\n')[1];
    const columns = row.split(',');
    expect(columns).toHaveLength(12);
    expect(columns.at(-1)).toBe('');
  });

  it('triggers a CSV file download', () => {
    vi.stubGlobal('URL', {
      createObjectURL: vi.fn(() => 'blob:fake'),
      revokeObjectURL: vi.fn(),
    });
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    downloadCsvExport([makeDeck()], [makeCard()]);
    expect(click).toHaveBeenCalledTimes(1);
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:fake');
  });
});

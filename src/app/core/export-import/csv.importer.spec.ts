import { describe, expect, it } from 'vitest';
import type { Deck } from '../models/deck.model';
import { buildCsvExport } from './csv.exporter';
import { importCsv, parseCsv } from './csv.importer';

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

describe('parseCsv', () => {
  it('splits simple rows', () => {
    expect(parseCsv('a,b,c\n1,2,3')).toEqual([
      ['a', 'b', 'c'],
      ['1', '2', '3'],
    ]);
  });

  it('handles quoted fields with commas and escaped quotes', () => {
    const rows = parseCsv('front,back\n"a, b","say ""hi"""');
    expect(rows).toEqual([
      ['front', 'back'],
      ['a, b', 'say "hi"'],
    ]);
  });

  it('handles quoted fields spanning newlines', () => {
    const rows = parseCsv('front,back\n"line1\nline2",x');
    expect(rows).toEqual([
      ['front', 'back'],
      ['line1\nline2', 'x'],
    ]);
  });

  it('tolerates CRLF line endings', () => {
    expect(parseCsv('a,b\r\n1,2\r\n')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });

  it('preserves trailing empty fields', () => {
    expect(parseCsv('a,b\n1,')).toEqual([
      ['a', 'b'],
      ['1', ''],
    ]);
  });
});

describe('importCsv', () => {
  const decks = [makeDeck()];
  const opts = { defaultDeckId: null, algo: 'sm2' as const };

  it('imports rows into the default deck', () => {
    const result = importCsv('front,back\nhola,hello\ngracias,"thank you"', decks, {
      ...opts,
      defaultDeckId: 'deck-1',
    });
    expect(result.errors).toEqual([]);
    expect(result.cards).toHaveLength(2);
    expect(result.cards[0].deckId).toBe('deck-1');
    expect(result.cards[0].front).toBe('hola');
    expect(result.cards[0].back).toBe('hello');
    expect(result.cards[1].back).toBe('thank you');
    expect(result.cards[0].srs.state).toBe('new');
  });

  it('requires front and back columns', () => {
    const result = importCsv('front\nhola', decks, { ...opts, defaultDeckId: 'deck-1' });
    expect(result.errors).toEqual(['CSV requires "front" and "back" columns.']);
    expect(result.cards).toEqual([]);
  });

  it('reports an empty file', () => {
    const result = importCsv('', decks, { ...opts, defaultDeckId: 'deck-1' });
    expect(result.errors).toEqual(['File is empty.']);
  });

  it('records row-level validation errors and skips bad rows', () => {
    const result = importCsv('front,back\nhola,hello\n,bad', decks, {
      ...opts,
      defaultDeckId: 'deck-1',
    });
    expect(result.cards).toHaveLength(1);
    expect(result.errors[0]).toContain('Row 3');
  });

  it('skips blank rows', () => {
    const result = importCsv('front,back\nhola,hello\n\n,', decks, {
      ...opts,
      defaultDeckId: 'deck-1',
    });
    expect(result.cards).toHaveLength(1);
    expect(result.errors).toEqual([]);
  });

  it('resolves decks by deckId column', () => {
    const result = importCsv('deckId,front,back\ndeck-1,hola,hello', decks, {
      ...opts,
      defaultDeckId: null,
    });
    expect(result.errors).toEqual([]);
    expect(result.cards[0].deckId).toBe('deck-1');
  });

  it('rejects unknown deckIds', () => {
    const result = importCsv('deckId,front,back\nnope,hola,hello', decks, opts);
    expect(result.errors[0]).toContain('unknown deckId');
    expect(result.cards).toEqual([]);
  });

  it('resolves decks by deckName column', () => {
    const result = importCsv('deckName,front,back\nspanish basics,hola,hello', decks, opts);
    expect(result.errors).toEqual([]);
    expect(result.cards[0].deckId).toBe('deck-1');
  });

  it('rejects unknown deck names', () => {
    const result = importCsv('deckName,front,back\nnope,hola,hello', decks, opts);
    expect(result.errors[0]).toContain('unknown deckName');
  });

  it('errors when no target deck can be resolved', () => {
    const result = importCsv('front,back\nhola,hello', decks, { ...opts, defaultDeckId: null });
    expect(result.errors[0]).toContain('no target deck');
  });

  it('parses pipe-joined tags', () => {
    const result = importCsv('front,back,tags\nhola,hello,greeting| politeness', decks, {
      ...opts,
      defaultDeckId: 'deck-1',
    });
    expect(result.cards[0].tags).toEqual(['greeting', 'politeness']);
  });

  it('round-trips a CSV export back into cards', () => {
    const exported = buildCsvExport(decks, [
      {
        id: 'card-1',
        deckId: 'deck-1',
        front: 'What is a "closure"?',
        back: 'A function, bundled with scope.',
        tags: ['functions', 'js'],
        createdAt: 'x',
        updatedAt: 'x',
        srs: {
          algo: 'sm2',
          state: 'review',
          ease: 2.5,
          intervalDays: 6,
          reps: 2,
          lapses: 0,
          box: 0,
          due: '2026-09-04',
          lastReviewed: '2026-08-29T08:00:00.000Z',
        },
      },
    ]);
    const result = importCsv(exported, decks, { ...opts, defaultDeckId: 'deck-1' });
    expect(result.errors).toEqual([]);
    expect(result.cards).toHaveLength(1);
    expect(result.cards[0].front).toBe('What is a "closure"?');
    expect(result.cards[0].back).toBe('A function, bundled with scope.');
    expect(result.cards[0].tags).toEqual(['functions', 'js']);
  });
});

import { describe, expect, it } from 'vitest';
import { SeedLoader } from './seed.loader';

describe('SeedLoader', () => {
  it('loads the four starter decks', () => {
    const { decks } = new SeedLoader().load();
    expect(decks.map((d) => d.name)).toEqual([
      'Spanish Basics',
      'JS & TS Trivia',
      'World Capitals',
      'CLI Commands',
    ]);
  });

  it('generates unique deck and card ids', () => {
    const { decks, cards } = new SeedLoader().load();
    expect(new Set(decks.map((d) => d.id)).size).toBe(decks.length);
    expect(new Set(cards.map((c) => c.id)).size).toBe(cards.length);
  });

  it('links every card to its deck', () => {
    const { decks, cards } = new SeedLoader().load();
    const deckIds = new Set(decks.map((d) => d.id));
    expect(cards.every((c) => deckIds.has(c.deckId))).toBe(true);
    expect(cards).toHaveLength(64); // 16 + 16 + 16 + 16
  });

  it('assigns valid deck colors and default SRS state to new cards', () => {
    const { decks, cards } = new SeedLoader().load();
    for (const deck of decks) {
      expect([
        'pastel-rose',
        'pastel-amber',
        'pastel-sky',
        'pastel-mint',
        'pastel-lavender',
      ]).toContain(deck.color);
    }
    for (const card of cards) {
      expect(card.srs.state).toBe('new');
      expect(card.srs.ease).toBe(2.5);
      expect(card.srs.intervalDays).toBe(0);
      expect(card.srs.reps).toBe(0);
      expect(card.srs.lapses).toBe(0);
      expect(card.srs.box).toBe(1);
      expect(card.srs.lastReviewed).toBeNull();
    }
  });

  it('preserves seed card content and tags', () => {
    const { cards } = new SeedLoader().load();
    const ordering = cards.find((c) => c.front.includes('politely order food'));
    expect(ordering).toBeTruthy();
    expect(ordering!.back).toContain('Quisiera');
    expect(ordering!.tags).toContain('ordering');
    // Sanity: a JS card carries a fenced code block in its back.
    const equality = cards.find((c) => c.front.includes('`==` and `===`'));
    expect(equality?.back).toContain('```javascript');
  });
});

import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Card } from '../models/card.model';
import { addDays, toIsoDate } from '../util/date.util';
import { CardStore } from './card.store';

const TODAY = new Date(2026, 7, 29);

function makeCard(id: string, overrides: Partial<Card> = {}): Card {
  return {
    id,
    deckId: 'deck-1',
    front: `front-${id}`,
    back: `back-${id}`,
    tags: [],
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
      due: toIsoDate(new Date()),
      lastReviewed: null,
    },
    ...overrides,
  };
}

describe('CardStore', () => {
  beforeEach(() => {
    window.localStorage.clear();
    TestBed.configureTestingModule({});
  });

  it('adds a card with a default new SRS state', () => {
    const store = TestBed.inject(CardStore);
    const card = store.add({ deckId: 'deck-1', front: 'hola', back: 'hello', tags: ['greeting'] });
    expect(card.id).toBeTruthy();
    expect(card.srs.state).toBe('new');
    expect(card.srs.ease).toBe(2.5);
    expect(card.srs.due).toBe(toIsoDate(new Date()));
    expect(card.tags).toEqual(['greeting']);
    expect(store.cards()).toHaveLength(1);
  });

  it('updates and removes cards', () => {
    const store = TestBed.inject(CardStore);
    const card = store.add({ deckId: 'deck-1', front: 'a', back: 'b', tags: [] });
    store.update(card.id, { front: 'updated', tags: ['t'] });
    expect(store.cards()[0].front).toBe('updated');
    expect(store.cards()[0].tags).toEqual(['t']);
    store.remove(card.id);
    expect(store.cards()).toHaveLength(0);
  });

  it('cascades removal by deck', () => {
    const store = TestBed.inject(CardStore);
    store.add({ deckId: 'deck-1', front: 'a', back: 'b', tags: [] });
    store.add({ deckId: 'deck-1', front: 'c', back: 'd', tags: [] });
    store.add({ deckId: 'deck-2', front: 'e', back: 'f', tags: [] });
    store.removeByDeck('deck-1');
    expect(store.cards()).toHaveLength(1);
    expect(store.cards()[0].deckId).toBe('deck-2');
  });

  it('computes per-deck, due, and tag selectors', () => {
    const store = TestBed.inject(CardStore);
    const past = toIsoDate(addDays(new Date(), -1));
    const future = toIsoDate(addDays(new Date(), 7));
    store.hydrate([
      makeCard('c1', { deckId: 'deck-1', tags: ['alpha'] }),
      makeCard('c2', {
        deckId: 'deck-1',
        srs: { ...makeCard('x').srs, state: 'review', due: past },
      }),
      makeCard('c3', {
        deckId: 'deck-2',
        srs: { ...makeCard('x').srs, due: future },
        tags: ['beta', 'alpha'],
      }),
    ]);
    expect(store.getCardsByDeck('deck-1')).toHaveLength(2);
    expect(store.dueCount()).toBe(2);
    expect(store.getDueCardsForDeck('deck-2')).toHaveLength(0);
    expect(store.getDueCountForDeck('deck-2')).toBe(0);
    expect(store.allTags()).toEqual(['alpha', 'beta']);
  });

  it('exposes dueCards and per-deck due counts', () => {
    const store = TestBed.inject(CardStore);
    const past = toIsoDate(addDays(new Date(), -1));
    const future = toIsoDate(addDays(new Date(), 7));
    store.hydrate([
      makeCard('a', { deckId: 'd1' }),
      makeCard('b', { deckId: 'd1', srs: { ...makeCard('x').srs, due: past } }),
      makeCard('c', { deckId: 'd2', srs: { ...makeCard('x').srs, due: future } }),
    ]);
    expect(
      store
        .dueCards()
        .map((c) => c.id)
        .sort(),
    ).toEqual(['a', 'b']);
    expect(store.dueCountByDeck().get('d1')).toBe(2);
    expect(store.getDueCountForDeck('d2')).toBe(0);
  });

  it('restoreSrs resets a card SRS state and bumps updatedAt', () => {
    const store = TestBed.inject(CardStore);
    const card = store.add({ deckId: 'd1', front: 'q', back: 'a', tags: [] });
    const fresh = { ...card.srs };
    store.applyReview(card, 'good', new Date());
    expect(store.cards()[0].srs.reps).toBe(1);
    store.restoreSrs(card.id, fresh);
    const restored = store.cards().find((c) => c.id === card.id)!;
    expect(restored.srs).toEqual(fresh);
    expect(restored.srs.reps).toBe(0);
    expect(new Date(restored.updatedAt).getTime()).toBeGreaterThanOrEqual(
      new Date(card.updatedAt).getTime(),
    );
  });

  it('getCardsByDeck / getDueCountForDeck / getDueCardsForDeck return empty/zero for unknown decks', () => {
    const store = TestBed.inject(CardStore);
    store.hydrate([makeCard('a', { deckId: 'd1' })]);
    expect(store.getCardsByDeck('nope')).toEqual([]);
    expect(store.getDueCountForDeck('nope')).toBe(0);
    expect(store.getDueCardsForDeck('nope')).toEqual([]);
  });

  it('applies a real SM-2 review end-to-end', () => {
    const store = TestBed.inject(CardStore);
    const card = store.add({ deckId: 'deck-1', front: 'q', back: 'a', tags: [] });
    const updated = store.applyReview(card, 'good', TODAY);
    expect(updated.srs.state).toBe('learning');
    expect(updated.srs.intervalDays).toBe(1);
    expect(updated.srs.reps).toBe(1);
    expect(updated.srs.due).toBe(toIsoDate(new Date(2026, 7, 30)));
    expect(store.cards()[0].srs.intervalDays).toBe(1);
  });

  it('applies a Leitner review when the card uses leitner', () => {
    const store = TestBed.inject(CardStore);
    store.hydrate([
      makeCard('l1', { srs: { ...makeCard('x').srs, algo: 'leitner', box: 2, intervalDays: 2 } }),
    ]);
    const updated = store.applyReview(store.cards()[0], 'good', TODAY);
    expect(updated.srs.box).toBe(3);
    expect(updated.srs.intervalDays).toBe(4);
  });

  it('persists cards through the storage effect', async () => {
    const store = TestBed.inject(CardStore);
    store.add({ deckId: 'deck-1', front: 'q', back: 'a', tags: [] });
    await TestBed.flushEffects();
    expect(window.localStorage.getItem('flashcard-srs.cards')).not.toBeNull();
  });
});

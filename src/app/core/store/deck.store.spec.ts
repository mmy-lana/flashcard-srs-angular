import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { STORAGE_KEYS } from '../storage/storage.keys';
import { DeckStore } from './deck.store';

describe('DeckStore', () => {
  beforeEach(() => {
    window.localStorage.clear();
    TestBed.configureTestingModule({});
  });

  it('starts empty', () => {
    const store = TestBed.inject(DeckStore);
    expect(store.deckCount()).toBe(0);
    expect(store.decks()).toEqual([]);
  });

  it('adds a deck with generated id and timestamps', () => {
    const store = TestBed.inject(DeckStore);
    const deck = store.add({
      name: 'My Deck',
      description: 'A test deck.',
      color: 'pastel-sky',
      tags: ['tag-a'],
    });
    expect(deck.id).toBeTruthy();
    expect(deck.createdAt).toBeTruthy();
    expect(deck.updatedAt).toBeTruthy();
    expect(deck.tags).toEqual(['tag-a']);
    expect(store.deckCount()).toBe(1);
    expect(store.deckById(deck.id)()).toEqual(deck);
  });

  it('updates an existing deck', () => {
    const store = TestBed.inject(DeckStore);
    const deck = store.add({ name: 'Old', description: '', color: 'pastel-rose', tags: [] });
    store.update(deck.id, { name: 'New', tags: ['x'] });
    const updated = store.deckById(deck.id)();
    expect(updated?.name).toBe('New');
    expect(updated?.tags).toEqual(['x']);
    expect(updated?.description).toBe('');
  });

  it('removes a deck', () => {
    const store = TestBed.inject(DeckStore);
    const deck = store.add({ name: 'Doomed', description: '', color: 'pastel-amber', tags: [] });
    store.remove(deck.id);
    expect(store.deckById(deck.id)()).toBeUndefined();
    expect(store.deckCount()).toBe(0);
  });

  it('hydrates from a deck list', () => {
    const store = TestBed.inject(DeckStore);
    const deck = {
      id: 'd1',
      name: 'A',
      description: '',
      color: 'pastel-mint' as const,
      tags: [],
      createdAt: 'x',
      updatedAt: 'x',
    };
    store.hydrate([deck]);
    expect(store.deckCount()).toBe(1);
    expect(store.deckById('d1')()?.name).toBe('A');
  });

  it('persists decks through the storage effect', async () => {
    const store = TestBed.inject(DeckStore);
    store.add({ name: 'Persisted', description: '', color: 'pastel-lavender', tags: [] });
    await TestBed.flushEffects();
    const raw = window.localStorage.getItem(STORAGE_KEYS.decks);
    expect(raw).not.toBeNull();
    expect(JSON.parse(raw ?? '[]')).toHaveLength(1);
  });

  it('rehydrates from storage on construction', async () => {
    window.localStorage.setItem(
      STORAGE_KEYS.decks,
      JSON.stringify([
        {
          id: 'stored',
          name: 'Stored',
          description: '',
          color: 'pastel-sky',
          tags: [],
          createdAt: 'x',
          updatedAt: 'x',
        },
      ]),
    );
    const store = TestBed.inject(DeckStore);
    expect(store.deckById('stored')()?.name).toBe('Stored');
  });
});

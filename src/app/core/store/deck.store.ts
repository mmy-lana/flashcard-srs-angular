import { Injectable, computed, effect, inject, signal } from '@angular/core';
import type { Deck, DeckInput } from '../models/deck.model';
import { LocalStorageService } from '../storage/storage.service';
import { STORAGE_KEYS } from '../storage/storage.keys';
import { createId } from '../util/id.util';

@Injectable({ providedIn: 'root' })
export class DeckStore {
  private readonly storage = inject(LocalStorageService);
  private readonly _decks = signal<Deck[]>([]);
  readonly decks = this._decks.asReadonly();
  readonly deckCount = computed(() => this._decks().length);
  readonly deckById = (id: string) => computed(() => this._decks().find((d) => d.id === id));

  constructor() {
    this._decks.set(this.storage.get<Deck[]>(STORAGE_KEYS.decks, []));
    effect(() => {
      this.storage.set(STORAGE_KEYS.decks, this._decks());
    });
  }

  add(input: DeckInput): Deck {
    const now = new Date().toISOString();
    const deck: Deck = {
      id: createId(),
      name: input.name,
      description: input.description,
      color: input.color,
      tags: [...input.tags],
      createdAt: now,
      updatedAt: now,
    };
    this._decks.update((list) => [...list, deck]);
    return deck;
  }

  update(id: string, patch: Partial<DeckInput>): void {
    this._decks.update((list) =>
      list.map((deck) =>
        deck.id === id
          ? {
              ...deck,
              ...patch,
              tags: patch.tags ? [...patch.tags] : deck.tags,
              updatedAt: new Date().toISOString(),
            }
          : deck,
      ),
    );
  }

  remove(id: string): void {
    this._decks.update((list) => list.filter((deck) => deck.id !== id));
  }

  hydrate(decks: Deck[]): void {
    this._decks.set([...decks]);
  }
}

import { Injectable, computed, effect, inject, signal } from '@angular/core';
import type { Card, CardInput } from '../models/card.model';
import type { Grade, SrsState } from '../models/srs.model';
import { isDue } from '../srs/due-queue';
import { createNewSrsState, createScheduler } from '../srs/scheduler.factory';
import { LocalStorageService } from '../storage/storage.service';
import { STORAGE_KEYS } from '../storage/storage.keys';
import { createId } from '../util/id.util';
import { SettingsStore } from './settings.store';

@Injectable({ providedIn: 'root' })
export class CardStore {
  private readonly storage = inject(LocalStorageService);
  private readonly settingsStore = inject(SettingsStore);
  private readonly _cards = signal<Card[]>([]);
  readonly cards = this._cards.asReadonly();
  readonly allTags = computed(() => [...new Set(this._cards().flatMap((c) => c.tags))].sort());

  /** Every card due on or before today (real clock). */
  readonly dueCards = computed(() => {
    const today = new Date();
    return this._cards().filter((c) => isDue(c.srs.due, today));
  });

  /** Total due count across all decks. */
  readonly dueCount = computed(() => this.dueCards().length);

  /** deckId → all cards in that deck. */
  readonly byDeckMap = computed(() => {
    const map = new Map<string, Card[]>();
    for (const c of this._cards()) {
      const list = map.get(c.deckId);
      if (list) list.push(c);
      else map.set(c.deckId, [c]);
    }
    return map;
  });

  /** deckId → due cards in that deck. */
  readonly dueByDeckMap = computed(() => {
    const map = new Map<string, Card[]>();
    for (const c of this.dueCards()) {
      const list = map.get(c.deckId);
      if (list) list.push(c);
      else map.set(c.deckId, [c]);
    }
    return map;
  });

  /** deckId → due count in that deck. */
  readonly dueCountByDeck = computed(() => {
    const map = new Map<string, number>();
    for (const c of this.dueCards()) {
      map.set(c.deckId, (map.get(c.deckId) ?? 0) + 1);
    }
    return map;
  });

  // --- Plain helper methods (read from memoized maps; NOT new computeds) ---

  getCardsByDeck(deckId: string): Card[] {
    return this.byDeckMap().get(deckId) ?? [];
  }

  getDueCardsForDeck(deckId: string): Card[] {
    return this.dueByDeckMap().get(deckId) ?? [];
  }

  getDueCountForDeck(deckId: string): number {
    return this.dueCountByDeck().get(deckId) ?? 0;
  }

  constructor() {
    this._cards.set(this.storage.get<Card[]>(STORAGE_KEYS.cards, []));
    effect(() => {
      this.storage.set(STORAGE_KEYS.cards, this._cards());
    });
  }

  add(input: CardInput): Card {
    const now = new Date().toISOString();
    const card: Card = {
      id: createId(),
      deckId: input.deckId,
      front: input.front,
      back: input.back,
      tags: [...input.tags],
      srs: createNewSrsState(this.settingsStore.settings().defaultAlgo, new Date()),
      createdAt: now,
      updatedAt: now,
    };
    this._cards.update((list) => [...list, card]);
    return card;
  }

  update(id: string, patch: Partial<CardInput>): void {
    this._cards.update((list) =>
      list.map((card) =>
        card.id === id
          ? {
              ...card,
              ...patch,
              tags: patch.tags ? [...patch.tags] : card.tags,
              updatedAt: new Date().toISOString(),
            }
          : card,
      ),
    );
  }

  remove(id: string): void {
    this._cards.update((list) => list.filter((card) => card.id !== id));
  }

  /** Cascade delete of every card that belongs to a deck. */
  removeByDeck(deckId: string): void {
    this._cards.update((list) => list.filter((card) => card.deckId !== deckId));
  }

  /** Applies the card's algorithm (SM-2/Leitner) and persists the updated state. */
  applyReview(card: Card, grade: Grade, today: Date): Card {
    const scheduler = createScheduler(card.srs.algo);
    const updated: Card = {
      ...card,
      srs: scheduler.schedule(card.srs, grade, today),
      updatedAt: new Date().toISOString(),
    };
    this._cards.update((list) => list.map((c) => (c.id === card.id ? updated : c)));
    return updated;
  }

  /** Restores a card's SRS state (used by session Undo). Bumps updatedAt. */
  restoreSrs(cardId: string, srs: SrsState): void {
    this._cards.update((list) =>
      list.map((c) =>
        c.id === cardId ? { ...c, srs: { ...srs }, updatedAt: new Date().toISOString() } : c,
      ),
    );
  }

  hydrate(cards: Card[]): void {
    this._cards.set([...cards]);
  }
}

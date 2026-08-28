import { Injectable, inject } from '@angular/core';
import { LocalStorageService } from '../storage/storage.service';
import { STORAGE_KEYS } from '../storage/storage.keys';
import { SeedLoader } from '../storage/seed.loader';
import { CardStore } from './card.store';
import { DeckStore } from './deck.store';

/**
 * One-time bootstrap: hydrates stores from storage and, on the very first
 * run, injects the four seed decks and marks the app as seeded.
 */
@Injectable({ providedIn: 'root' })
export class BootstrapService {
  private readonly storage = inject(LocalStorageService);
  private readonly seedLoader = inject(SeedLoader);
  private readonly deckStore = inject(DeckStore);
  private readonly cardStore = inject(CardStore);

  initialize(): void {
    if (this.storage.has(STORAGE_KEYS.seeded)) {
      return;
    }
    const { decks, cards } = this.seedLoader.load();
    this.deckStore.hydrate(decks);
    this.cardStore.hydrate(cards);
    this.storage.set(STORAGE_KEYS.seeded, true);
  }
}

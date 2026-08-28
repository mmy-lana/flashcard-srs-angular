import { Injectable } from '@angular/core';
import cliCommands from '../../../assets/seed/cli-commands.json';
import jsTrivia from '../../../assets/seed/js-trivia.json';
import spanishBasics from '../../../assets/seed/spanish-basics.json';
import worldCapitals from '../../../assets/seed/world-capitals.json';
import type { Card } from '../models/card.model';
import type { Deck, DeckColor } from '../models/deck.model';
import { DECK_COLORS } from '../models/deck.model';
import { createNewSrsState } from '../srs/scheduler.factory';
import { createId } from '../util/id.util';

export interface SeedCardPayload {
  front: string;
  back: string;
  tags: string[];
}

export interface SeedDeckPayload {
  deck: {
    name: string;
    description: string;
    color: DeckColor;
  };
  cards: SeedCardPayload[];
}

export interface LoadedSeed {
  decks: Deck[];
  cards: Card[];
}

function toDeckColor(value: string): DeckColor {
  return (DECK_COLORS as readonly string[]).includes(value) ? (value as DeckColor) : 'pastel-sky';
}

@Injectable({ providedIn: 'root' })
export class SeedLoader {
  /** Maps the bundled starter decks to fully-formed Deck/Card entities. */
  load(): LoadedSeed {
    const seeds: SeedDeckPayload[] = [
      spanishBasics as SeedDeckPayload,
      jsTrivia as SeedDeckPayload,
      worldCapitals as SeedDeckPayload,
      cliCommands as SeedDeckPayload,
    ];
    const now = new Date().toISOString();
    const today = new Date();

    const decks: Deck[] = [];
    const cards: Card[] = [];

    for (const seed of seeds) {
      const deck: Deck = {
        id: createId(),
        name: seed.deck.name,
        description: seed.deck.description,
        color: toDeckColor(seed.deck.color),
        tags: [],
        createdAt: now,
        updatedAt: now,
      };
      decks.push(deck);

      for (const seedCard of seed.cards) {
        cards.push({
          id: createId(),
          deckId: deck.id,
          front: seedCard.front,
          back: seedCard.back,
          tags: [...seedCard.tags],
          srs: createNewSrsState('sm2', today),
          createdAt: now,
          updatedAt: now,
        });
      }
    }

    return { decks, cards };
  }
}

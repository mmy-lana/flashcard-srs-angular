import type { Card } from '../models/card.model';
import type { Deck } from '../models/deck.model';
import { createId } from '../util/id.util';
import type { ExportPayload } from './json.exporter';
import { validateExportPayload } from './schema.validator';

export type MergeStrategy = 'replace' | 'merge' | 'new';

export interface JsonImportResult {
  decks: Deck[];
  cards: Card[];
  errors: string[];
}

export interface JsonImportContext {
  decks: Deck[];
  cards: Card[];
}

function mergeById<T extends { id: string }>(existing: T[], incoming: T[]): T[] {
  const byId = new Map<string, T>();
  for (const item of existing) {
    byId.set(item.id, item);
  }
  for (const item of incoming) {
    byId.set(item.id, item);
  }
  return [...byId.values()];
}

/** Adds imported decks/cards as brand-new entities with fresh ids. */
function addAsNew(payload: ExportPayload): { decks: Deck[]; cards: Card[] } {
  const deckIdMap = new Map<string, string>();
  const decks = payload.decks.map((deck) => {
    const freshId = createId();
    deckIdMap.set(deck.id, freshId);
    return { ...deck, id: freshId };
  });
  const cards = payload.cards.map((card) => {
    const mappedDeckId = deckIdMap.get(card.deckId) ?? card.deckId;
    return { ...card, id: createId(), deckId: mappedDeckId };
  });
  return { decks, cards };
}

/**
 * Parses and validates a JSON export string, then applies the requested
 * merge strategy against the current store contents.
 */
export function importJsonExport(
  raw: string,
  strategy: MergeStrategy,
  existing: JsonImportContext,
): JsonImportResult {
  if (raw.trim().length === 0) {
    return { decks: [], cards: [], errors: ['File is empty.'] };
  }

  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return { decks: [], cards: [], errors: ['File is not valid JSON.'] };
  }

  const validation = validateExportPayload(payload);
  if (!validation.valid) {
    return { decks: [], cards: [], errors: validation.errors };
  }

  const parsed = payload as ExportPayload;

  if (strategy === 'replace') {
    return { decks: parsed.decks, cards: parsed.cards, errors: [] };
  }
  if (strategy === 'merge') {
    return {
      decks: mergeById(existing.decks, parsed.decks),
      cards: mergeById(existing.cards, parsed.cards),
      errors: [],
    };
  }
  // strategy === 'new'
  const fresh = addAsNew(parsed);
  return {
    decks: [...existing.decks, ...fresh.decks],
    cards: [...existing.cards, ...fresh.cards],
    errors: [],
  };
}

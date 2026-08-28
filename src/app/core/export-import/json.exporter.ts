import type { Card } from '../models/card.model';
import type { Deck } from '../models/deck.model';
import { toIsoDate } from '../util/date.util';

export interface ExportPayload {
  version: 1;
  exportedAt: string;
  decks: Deck[];
  cards: Card[];
}

export function buildJsonExport(decks: Deck[], cards: Card[]): ExportPayload {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    decks,
    cards,
  };
}

export function exportFileName(): string {
  return `flashcard-srs-export-${toIsoDate(new Date())}.json`;
}

export function downloadJsonExport(decks: Deck[], cards: Card[]): void {
  const payload = buildJsonExport(decks, cards);
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = exportFileName();
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

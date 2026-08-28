import type { Card } from '../models/card.model';
import type { Deck } from '../models/deck.model';
import { toIsoDate } from '../util/date.util';

export const CSV_COLUMNS = [
  'deckId',
  'deckName',
  'front',
  'back',
  'tags',
  'state',
  'ease',
  'intervalDays',
  'reps',
  'lapses',
  'due',
  'lastReviewed',
] as const;

/** Escapes a single CSV field per RFC 4180 (quote when it contains specials). */
export function escapeCsvField(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function toCsvRow(values: readonly string[]): string {
  return values.map((value) => escapeCsvField(value)).join(',');
}

/** Builds a CSV document with one row per card. */
export function buildCsvExport(decks: Deck[], cards: Card[]): string {
  const deckNameById = new Map(decks.map((deck) => [deck.id, deck.name]));
  const header = toCsvRow(CSV_COLUMNS);
  const rows = cards.map((card) =>
    toCsvRow([
      card.deckId,
      deckNameById.get(card.deckId) ?? '',
      card.front,
      card.back,
      card.tags.join('|'),
      card.srs.state,
      String(card.srs.ease),
      String(card.srs.intervalDays),
      String(card.srs.reps),
      String(card.srs.lapses),
      card.srs.due,
      card.srs.lastReviewed ?? '',
    ]),
  );
  return [header, ...rows].join('\n');
}

export function csvExportFileName(): string {
  return `flashcard-srs-export-${toIsoDate(new Date())}.csv`;
}

export function downloadCsvExport(decks: Deck[], cards: Card[]): void {
  const csv = buildCsvExport(decks, cards);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = csvExportFileName();
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

import type { Card } from '../models/card.model';
import type { Deck } from '../models/deck.model';
import type { SrsAlgo } from '../models/srs.model';
import { createNewSrsState } from '../srs/scheduler.factory';
import { createId } from '../util/id.util';
import { validateCsvRow } from './schema.validator';

export interface CsvImportOptions {
  defaultDeckId: string | null;
  algo: SrsAlgo;
}

export interface CsvImportResult {
  cards: Card[];
  errors: string[];
}

/** RFC 4180 CSV parser: handles quoted fields, embedded delimiters, and "" escapes. */
export function parseCsv(raw: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  let i = 0;

  while (i < raw.length) {
    const ch = raw[i];
    if (inQuotes) {
      if (ch === '"') {
        if (raw[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i += 1;
        continue;
      }
      field += ch;
      i += 1;
      continue;
    }
    if (ch === '"' && field.length === 0) {
      inQuotes = true;
      i += 1;
      continue;
    }
    if (ch === ',') {
      row.push(field);
      field = '';
      i += 1;
      continue;
    }
    if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      i += 1;
      continue;
    }
    if (ch === '\r') {
      i += 1;
      continue;
    }
    field += ch;
    i += 1;
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

function findColumn(header: string[], name: string): number {
  return header.indexOf(name);
}

/**
 * Parses a CSV card list. Requires `front` and `back` columns; a target deck
 * is resolved from a `deckId`/`deckName` column or the caller-supplied default.
 */
export function importCsv(
  raw: string,
  existingDecks: Deck[],
  opts: CsvImportOptions,
): CsvImportResult {
  const rows = parseCsv(raw);
  if (rows.length === 0) {
    return { cards: [], errors: ['File is empty.'] };
  }

  const header = rows[0].map((cell) => cell.trim().toLowerCase());
  const frontIdx = findColumn(header, 'front');
  const backIdx = findColumn(header, 'back');
  if (frontIdx === -1 || backIdx === -1) {
    return { cards: [], errors: ['CSV requires "front" and "back" columns.'] };
  }

  const deckIdIdx = findColumn(header, 'deckid');
  const deckNameIdx = findColumn(header, 'deckname');
  const tagsIdx = findColumn(header, 'tags');

  const errors: string[] = [];
  const cards: Card[] = [];
  const now = new Date().toISOString();
  const today = new Date();

  rows.slice(1).forEach((row, index) => {
    const lineNumber = index + 2; // 1-based, accounting for the header row
    if (row.every((cell) => cell.trim() === '')) {
      return; // skip blank rows
    }

    const front = (row[frontIdx] ?? '').trim();
    const back = (row[backIdx] ?? '').trim();
    const fieldErrors = validateCsvRow(front, back);
    if (fieldErrors.length > 0) {
      errors.push(`Row ${lineNumber}: ${fieldErrors.join('; ')}`);
      return;
    }

    let deckId: string | null = opts.defaultDeckId;
    if (deckIdIdx !== -1) {
      const rawDeckId = (row[deckIdIdx] ?? '').trim();
      if (existingDecks.some((deck) => deck.id === rawDeckId)) {
        deckId = rawDeckId;
      } else {
        errors.push(`Row ${lineNumber}: unknown deckId "${rawDeckId}"`);
        return;
      }
    } else if (deckNameIdx !== -1) {
      const rawDeckName = (row[deckNameIdx] ?? '').trim();
      const match = existingDecks.find(
        (deck) => deck.name.toLowerCase() === rawDeckName.toLowerCase(),
      );
      if (match) {
        deckId = match.id;
      } else {
        errors.push(`Row ${lineNumber}: unknown deckName "${rawDeckName}"`);
        return;
      }
    }

    if (!deckId) {
      errors.push(
        `Row ${lineNumber}: no target deck (add a deckId/deckName column or import from a deck page)`,
      );
      return;
    }

    const rawTags = tagsIdx !== -1 ? (row[tagsIdx] ?? '') : '';
    const tags = rawTags
      .split('|')
      .map((tag) => tag.trim())
      .filter(Boolean);

    cards.push({
      id: createId(),
      deckId,
      front,
      back,
      tags,
      srs: createNewSrsState(opts.algo, today),
      createdAt: now,
      updatedAt: now,
    });
  });

  return { cards, errors };
}

import type { DeckColor } from '../models/deck.model';
import { DECK_COLORS } from '../models/deck.model';
import { CARD_STATES, SRS_ALGOS } from '../models/srs.model';
import type { SrsAlgo } from '../models/srs.model';

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === 'string';
}

function isNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isValidColor(value: unknown): value is DeckColor {
  return isString(value) && (DECK_COLORS as readonly string[]).includes(value);
}

function isValidAlgo(value: unknown): value is SrsAlgo {
  return isString(value) && (SRS_ALGOS as readonly string[]).includes(value);
}

function isValidSrsState(value: unknown, path: string): string[] {
  if (!isRecord(value)) {
    return [`${path}: expected an object`];
  }
  const errors: string[] = [];
  if (!isValidAlgo(value['algo'])) errors.push(`${path}.algo: invalid algorithm`);
  if (
    !isString(value['state']) ||
    !CARD_STATES.includes(value['state'] as (typeof CARD_STATES)[number])
  ) {
    errors.push(`${path}.state: invalid card state`);
  }
  if (!isNumber(value['ease'])) errors.push(`${path}.ease: expected a number`);
  if (!isNumber(value['intervalDays'])) errors.push(`${path}.intervalDays: expected a number`);
  if (!isNumber(value['reps'])) errors.push(`${path}.reps: expected a number`);
  if (!isNumber(value['lapses'])) errors.push(`${path}.lapses: expected a number`);
  if (!isNumber(value['box'])) errors.push(`${path}.box: expected a number`);
  if (!isString(value['due'])) errors.push(`${path}.due: expected a string`);
  if (!isNullableString(value['lastReviewed'])) {
    errors.push(`${path}.lastReviewed: expected a string or null`);
  }
  return errors;
}

function validateDeck(value: unknown, path: string): string[] {
  if (!isRecord(value)) {
    return [`${path}: expected an object`];
  }
  const errors: string[] = [];
  if (!isNonEmptyString(value['id'])) errors.push(`${path}.id: expected a non-empty string`);
  if (!isNonEmptyString(value['name'])) errors.push(`${path}.name: expected a non-empty string`);
  if (!isString(value['description'])) errors.push(`${path}.description: expected a string`);
  if (!isValidColor(value['color'])) errors.push(`${path}.color: invalid deck color`);
  if (!isStringArray(value['tags'])) errors.push(`${path}.tags: expected an array of strings`);
  if (!isString(value['createdAt'])) errors.push(`${path}.createdAt: expected a string`);
  if (!isString(value['updatedAt'])) errors.push(`${path}.updatedAt: expected a string`);
  return errors;
}

function validateCard(value: unknown, path: string): string[] {
  if (!isRecord(value)) {
    return [`${path}: expected an object`];
  }
  const errors: string[] = [];
  if (!isNonEmptyString(value['id'])) errors.push(`${path}.id: expected a non-empty string`);
  if (!isNonEmptyString(value['deckId']))
    errors.push(`${path}.deckId: expected a non-empty string`);
  if (!isNonEmptyString(value['front'])) errors.push(`${path}.front: expected a non-empty string`);
  if (!isNonEmptyString(value['back'])) errors.push(`${path}.back: expected a non-empty string`);
  if (!isStringArray(value['tags'])) errors.push(`${path}.tags: expected an array of strings`);
  if (!isString(value['createdAt'])) errors.push(`${path}.createdAt: expected a string`);
  if (!isString(value['updatedAt'])) errors.push(`${path}.updatedAt: expected a string`);
  errors.push(...isValidSrsState(value['srs'], `${path}.srs`));
  return errors;
}

/** Structural + type validation of an imported JSON export payload. */
export function validateExportPayload(value: unknown): ValidationResult {
  if (!isRecord(value)) {
    return { valid: false, errors: ['payload: expected an object'] };
  }
  const errors: string[] = [];
  if (value['version'] !== 1) {
    errors.push('version: expected 1');
  }
  if (!isString(value['exportedAt'])) {
    errors.push('exportedAt: expected a string');
  }
  if (!Array.isArray(value['decks'])) {
    errors.push('decks: expected an array');
  } else {
    value['decks'].forEach((deck, index) => {
      errors.push(...validateDeck(deck, `decks[${index}]`));
    });
  }
  if (!Array.isArray(value['cards'])) {
    errors.push('cards: expected an array');
  } else {
    value['cards'].forEach((card, index) => {
      errors.push(...validateCard(card, `cards[${index}]`));
    });
  }
  return { valid: errors.length === 0, errors };
}

/** Minimal validation for a single CSV card row. */
export function validateCsvRow(front: unknown, back: unknown): string[] {
  const errors: string[] = [];
  if (!isNonEmptyString(front)) errors.push('front: expected a non-empty string');
  if (!isNonEmptyString(back)) errors.push('back: expected a non-empty string');
  return errors;
}

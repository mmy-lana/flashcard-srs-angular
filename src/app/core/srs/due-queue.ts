import type { Card } from '../models/card.model';
import { isDueDate } from '../util/date.util';

export interface DueQueueOptions {
  newPerDay: number;
}

const DEFAULT_NEW_PER_DAY = 20;

/** A card is due when its start-of-day due date is on or before today. */
export function isDue(due: string, today: Date): boolean {
  return isDueDate(due, today);
}

function byDueAscending(a: Card, b: Card): number {
  const dueCompare = a.srs.due.localeCompare(b.srs.due);
  if (dueCompare !== 0) {
    return dueCompare;
  }
  return b.srs.lapses - a.srs.lapses;
}

/**
 * Builds the "due today" queue.
 * Order: `new` cards first (capped at `newPerDay`), then `relearning`,
 * then `review`, each ordered by due date ascending (oldest first) with
 * lapsing cards (more lapses) first as the tie-breaker.
 */
export function buildDueQueue(
  cards: Card[],
  today: Date,
  opts: DueQueueOptions = { newPerDay: DEFAULT_NEW_PER_DAY },
): Card[] {
  const newPerDay = opts.newPerDay > 0 ? opts.newPerDay : DEFAULT_NEW_PER_DAY;
  const dueCards = cards.filter((c) => isDue(c.srs.due, today));

  const fresh = dueCards
    .filter((c) => c.srs.state === 'new')
    .sort(byDueAscending)
    .slice(0, newPerDay);
  const relearning = dueCards.filter((c) => c.srs.state === 'relearning').sort(byDueAscending);
  const review = dueCards.filter((c) => c.srs.state === 'review').sort(byDueAscending);

  return [...fresh, ...relearning, ...review];
}

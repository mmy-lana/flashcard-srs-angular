import { describe, expect, it } from 'vitest';
import type { Card } from '../models/card.model';
import { buildDueQueue, isDue } from './due-queue';
import { Sm2Scheduler } from './sm2.scheduler';

const TODAY = new Date(2026, 7, 29); // 2026-08-29 local

function makeCard(id: string, overrides: Partial<Card['srs']> = {}): Card {
  return {
    id,
    deckId: 'deck-1',
    front: `front-${id}`,
    back: `back-${id}`,
    tags: [],
    createdAt: '2026-08-29T08:00:00.000Z',
    updatedAt: '2026-08-29T08:00:00.000Z',
    srs: {
      algo: 'sm2',
      state: 'new',
      ease: 2.5,
      intervalDays: 0,
      reps: 0,
      lapses: 0,
      box: 1,
      due: '2026-08-29',
      lastReviewed: null,
      ...overrides,
    },
  };
}

describe('isDue', () => {
  it('returns true when due is today or earlier', () => {
    expect(isDue('2026-08-29', TODAY)).toBe(true);
    expect(isDue('2026-08-28', TODAY)).toBe(true);
  });

  it('returns false when due is in the future', () => {
    expect(isDue('2026-08-30', TODAY)).toBe(false);
  });
});

describe('buildDueQueue', () => {
  it('orders new cards first, then relearning, then review', () => {
    const review = makeCard('review-1', { state: 'review', due: '2026-08-20' });
    const relearning = makeCard('relearning-1', { state: 'relearning', due: '2026-08-25' });
    const fresh = makeCard('new-1', { state: 'new', due: '2026-08-29' });

    const queue = buildDueQueue([review, relearning, fresh], TODAY, { newPerDay: 20 });
    expect(queue.map((c) => c.id)).toEqual(['new-1', 'relearning-1', 'review-1']);
  });

  it('excludes cards that are not due yet', () => {
    const due = makeCard('due-1', { state: 'review', due: '2026-08-29' });
    const future = makeCard('future-1', { state: 'review', due: '2026-09-01' });
    const queue = buildDueQueue([due, future], TODAY, { newPerDay: 20 });
    expect(queue.map((c) => c.id)).toEqual(['due-1']);
  });

  it('caps new cards at the new-per-day limit', () => {
    const fresh = [
      makeCard('new-a', { state: 'new', due: '2026-08-29' }),
      makeCard('new-b', { state: 'new', due: '2026-08-29' }),
      makeCard('new-c', { state: 'new', due: '2026-08-29' }),
    ];
    const queue = buildDueQueue(fresh, TODAY, { newPerDay: 2 });
    expect(queue).toHaveLength(2);
  });

  it('orders review cards by due date ascending (oldest first)', () => {
    const late = makeCard('late', { state: 'review', due: '2026-08-25' });
    const early = makeCard('early', { state: 'review', due: '2026-08-10' });
    const queue = buildDueQueue([late, early], TODAY, { newPerDay: 20 });
    expect(queue.map((c) => c.id)).toEqual(['early', 'late']);
  });

  it('tie-breaks review cards with more lapses first', () => {
    const few = makeCard('few', { state: 'review', due: '2026-08-10', lapses: 1 });
    const many = makeCard('many', { state: 'review', due: '2026-08-10', lapses: 4 });
    const queue = buildDueQueue([few, many], TODAY, { newPerDay: 20 });
    expect(queue.map((c) => c.id)).toEqual(['many', 'few']);
  });

  it('defaults newPerDay to 20 when omitted', () => {
    const fresh = Array.from({ length: 25 }, (_, i) =>
      makeCard(`new-${i}`, { state: 'new', due: '2026-08-29' }),
    );
    const queue = buildDueQueue(fresh, TODAY);
    expect(queue).toHaveLength(20);
  });

  it('includes a due card that is in the learning state', () => {
    // Regression: SM-2 moves a card to `learning` after the first passing
    // grade, and Leitner does the same. A due card in that state was dropped
    // from the queue, so it was never shown again. See due-queue.ts docblock.
    const learning = makeCard('learning-1', { state: 'learning', due: '2026-08-29', reps: 1 });
    const queue = buildDueQueue([learning], TODAY, { newPerDay: 20 });
    expect(queue.map((c) => c.id)).toEqual(['learning-1']);
  });

  it('keeps a card in rotation across the first two reviews (sm2)', () => {
    // Day 1: a brand-new card is reviewed with "good" -> state `learning`,
    // due tomorrow. Day 2: the card must be due again rather than lost.
    const scheduler = new Sm2Scheduler();
    const card = makeCard('card-1');
    const day1 = new Date(2026, 7, 29);
    const day2 = new Date(2026, 7, 30);

    const afterFirst = scheduler.schedule(card.srs, 'good', day1);
    expect(afterFirst.state).toBe('learning');
    expect(afterFirst.due).toBe('2026-08-30');

    const dueOnDay2 = buildDueQueue([{ ...card, srs: afterFirst }], day2, { newPerDay: 20 });
    expect(dueOnDay2.map((c) => c.id)).toEqual(['card-1']);
  });

  it('orders new cards first, then relearning, then learning, then review', () => {
    const review = makeCard('review-1', { state: 'review', due: '2026-08-20' });
    const learning = makeCard('learning-1', { state: 'learning', due: '2026-08-26' });
    const relearning = makeCard('relearning-1', { state: 'relearning', due: '2026-08-25' });
    const fresh = makeCard('new-1', { state: 'new', due: '2026-08-29' });

    const queue = buildDueQueue([review, learning, relearning, fresh], TODAY, { newPerDay: 20 });
    expect(queue.map((c) => c.id)).toEqual(['new-1', 'relearning-1', 'learning-1', 'review-1']);
  });
});

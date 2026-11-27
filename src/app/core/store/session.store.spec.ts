import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Card } from '../models/card.model';
import type { SrsState } from '../models/srs.model';
import { toIsoDate } from '../util/date.util';
import { CardStore } from './card.store';
import { SESSION_CLOCK, SessionStore } from './session.store';
import { SettingsStore } from './settings.store';
import { StreakStore } from './streak.store';

const TODAY = new Date(2026, 7, 29);

function makeCard(
  id: string,
  srsOverrides: Partial<SrsState> = {},
  cardOverrides: Partial<Card> = {},
): Card {
  return {
    id,
    deckId: 'deck-1',
    front: `front-${id}`,
    back: `back-${id}`,
    tags: [],
    createdAt: '2026-08-29T00:00:00.000Z',
    updatedAt: '2026-08-29T00:00:00.000Z',
    srs: {
      algo: 'sm2',
      state: 'new',
      ease: 2.5,
      intervalDays: 0,
      reps: 0,
      lapses: 0,
      box: 1,
      due: toIsoDate(TODAY),
      lastReviewed: null,
      ...srsOverrides,
    },
    ...cardOverrides,
  };
}

describe('SessionStore', () => {
  let cardStore: CardStore;

  beforeEach(() => {
    window.localStorage.clear();
    TestBed.configureTestingModule({
      providers: [{ provide: SESSION_CLOCK, useValue: () => new Date(TODAY) }],
    });
    cardStore = TestBed.inject(CardStore);
  });

  it('starts as idle', () => {
    const store = TestBed.inject(SessionStore);
    expect(store.state().status).toBe('idle');
    expect(store.progress()).toBe(0);
    expect(store.isFlipped()).toBe(false);
  });

  it('enters done immediately when nothing is due', () => {
    const store = TestBed.inject(SessionStore);
    cardStore.hydrate([makeCard('c1', { due: toIsoDate(new Date(2026, 8, 5)) })]);
    store.start(null, TODAY);
    expect(store.state().status).toBe('done');
  });

  it('builds the due queue on start and exposes the current card', () => {
    const store = TestBed.inject(SessionStore);
    cardStore.hydrate([
      makeCard('new-1'),
      makeCard('review-1', { state: 'review', due: toIsoDate(new Date(2026, 7, 28)) }),
    ]);
    store.start('deck-1', TODAY);
    expect(store.state().status).toBe('active');
    expect(store.state().cardsDue).toBe(2);
    expect(store.current()?.id).toBe('new-1'); // new cards first
    expect(store.progress()).toBe(0);
  });

  it('reveals the answer', () => {
    const store = TestBed.inject(SessionStore);
    cardStore.hydrate([makeCard('c1')]);
    store.start(null, TODAY);
    expect(store.isFlipped()).toBe(false);
    store.reveal();
    expect(store.isFlipped()).toBe(true);
    expect(store.state().revealed).toBe(true);
  });

  it('advances on a passing grade and records the review', () => {
    const store = TestBed.inject(SessionStore);
    cardStore.hydrate([makeCard('c1'), makeCard('c2')]);
    store.start(null, TODAY);
    store.reveal();
    store.rate('good', TODAY);
    expect(store.state().reviews).toHaveLength(1);
    expect(store.state().reviews[0].grade).toBe('good');
    expect(store.state().currentId).toBe('c2');
    expect(store.current()?.id).toBe('c2');
    expect(store.progress()).toBeGreaterThan(0);
  });

  it('re-queues "again" cards to the back of the session', () => {
    const store = TestBed.inject(SessionStore);
    cardStore.hydrate([makeCard('a'), makeCard('b')]);
    store.start(null, TODAY);
    store.rate('again', TODAY);
    // b comes next; a is back in the queue
    expect(store.state().currentId).toBe('b');
    expect(store.state().queue).toEqual(['a']);
    store.rate('good', TODAY);
    expect(store.state().currentId).toBe('a');
  });

  it('finishes the session when the queue empties', () => {
    const store = TestBed.inject(SessionStore);
    cardStore.hydrate([makeCard('a'), makeCard('b')]);
    store.start(null, TODAY);
    store.rate('good', TODAY);
    store.rate('hard', TODAY);
    expect(store.state().status).toBe('done');
    expect(store.current()).toBeNull();
  });

  it('skips the current card without rating it', () => {
    const store = TestBed.inject(SessionStore);
    cardStore.hydrate([makeCard('a'), makeCard('b')]);
    store.start(null, TODAY);
    store.next();
    expect(store.state().currentId).toBe('b');
    expect(store.state().reviews).toHaveLength(0);
    store.next();
    expect(store.state().status).toBe('done');
  });

  it('finish() writes a session log and records the streak day', async () => {
    const store = TestBed.inject(SessionStore);
    const streakStore = TestBed.inject(StreakStore);
    cardStore.hydrate([makeCard('a')]);
    store.start(null, TODAY);
    store.rate('good', TODAY);
    const log = store.finish();
    expect(log.id).toBeTruthy();
    expect(log.reviews).toHaveLength(1);
    expect(log.cardsDue).toBe(1);
    expect(log.cardsDone).toBe(1);
    expect(store.sessions()).toHaveLength(1);
    expect(streakStore.streak().lastStudyDate).toBe(toIsoDate(TODAY));
    expect(streakStore.streak().current).toBe(1);
    expect(store.state().status).toBe('idle');
    await TestBed.flushEffects();
    expect(window.localStorage.getItem('flashcard-srs.sessions')).not.toBeNull();
  });

  it('abort() discards the in-flight session', () => {
    const store = TestBed.inject(SessionStore);
    cardStore.hydrate([makeCard('a')]);
    store.start(null, TODAY);
    store.reveal();
    store.abort();
    expect(store.state().status).toBe('idle');
    expect(store.state().reviews).toHaveLength(0);
    expect(store.sessions()).toHaveLength(0);
  });

  it('does not rate when idle', () => {
    const store = TestBed.inject(SessionStore);
    store.rate('good', TODAY);
    expect(store.state().reviews).toHaveLength(0);
  });

  it('undo restores SRS and re-queues the card after "good"', () => {
    const store = TestBed.inject(SessionStore);
    cardStore.hydrate([makeCard('a'), makeCard('b')]);
    store.start(null, TODAY);
    store.rate('good', TODAY);
    expect(store.state().currentId).toBe('b');
    expect(store.undo()).toBe(true);
    expect(store.state().currentId).toBe('a');
    expect(store.state().queue).toEqual(['b']);
    expect(store.state().reviews).toHaveLength(0);
    expect(store.state().status).toBe('active');
    const restored = cardStore.cards().find((c) => c.id === 'a')!;
    expect(restored.srs.reps).toBe(0);
    expect(restored.srs.state).toBe('new');
  });

  it('undo after "again" restores the queue without the re-queued duplicate', () => {
    const store = TestBed.inject(SessionStore);
    cardStore.hydrate([makeCard('a'), makeCard('b')]);
    store.start(null, TODAY);
    store.rate('again', TODAY);
    expect(store.state().currentId).toBe('b');
    expect(store.state().queue).toEqual(['a']);
    expect(store.undo()).toBe(true);
    expect(store.state().currentId).toBe('a');
    expect(store.state().queue).toEqual(['b']);
    expect(store.state().reviews).toHaveLength(0);
    expect(store.state().status).toBe('active');
  });

  it('undo from "done" returns to active with the card restored', () => {
    const store = TestBed.inject(SessionStore);
    cardStore.hydrate([makeCard('a')]);
    store.start(null, TODAY);
    store.rate('good', TODAY);
    expect(store.state().status).toBe('done');
    expect(store.state().currentId).toBeNull();
    expect(store.undo()).toBe(true);
    expect(store.state().status).toBe('active');
    expect(store.state().currentId).toBe('a');
    expect(store.state().reviews).toHaveLength(0);
    expect(cardStore.cards().find((c) => c.id === 'a')!.srs.reps).toBe(0);
  });

  it('undo returns false when there is nothing to undo, and after finish or abort', () => {
    const store = TestBed.inject(SessionStore);
    cardStore.hydrate([makeCard('a'), makeCard('b')]);
    store.start(null, TODAY);
    expect(store.undo()).toBe(false);
    store.rate('good', TODAY);
    store.finish();
    expect(store.state().status).toBe('idle');
    expect(store.undo()).toBe(false);
    store.start(null, TODAY);
    store.rate('good', TODAY);
    store.abort();
    expect(store.undo()).toBe(false);
  });

  it('canUndo is reactive to rate and undo', () => {
    const store = TestBed.inject(SessionStore);
    cardStore.hydrate([makeCard('a'), makeCard('b')]);
    store.start(null, TODAY);
    expect(store.canUndo()).toBe(false);
    store.rate('good', TODAY);
    expect(store.canUndo()).toBe(true);
    store.undo();
    expect(store.canUndo()).toBe(false);
  });

  it('forceAllCards builds the queue from every card, ignoring due dates and newPerDay', () => {
    const store = TestBed.inject(SessionStore);
    // Make newPerDay tiny so a due-only queue would be capped to 1.
    TestBed.inject(SettingsStore).update({ newPerDay: 1 });
    cardStore.hydrate([
      makeCard('future-a', { due: toIsoDate(new Date(2026, 8, 5)) }),
      makeCard('future-b', { due: toIsoDate(new Date(2026, 8, 6)) }),
      makeCard('due-now', { due: toIsoDate(TODAY) }),
    ]);
    store.start('deck-1', TODAY, true);
    expect(store.state().status).toBe('active');
    expect(store.state().cardsDue).toBe(3);
    // due ascending: 'due-now' (today) before the two future cards.
    expect(store.current()?.id).toBe('due-now');
  });

  it('forceAllCards with deckId null includes every card across all decks', () => {
    const store = TestBed.inject(SessionStore);
    cardStore.hydrate([
      makeCard('a', { due: toIsoDate(new Date(2026, 9, 1)) }),
      makeCard('b', { due: toIsoDate(new Date(2026, 9, 2)) }, { deckId: 'deck-2' }),
    ]);
    store.start(null, TODAY, true);
    expect(store.state().cardsDue).toBe(2);
  });
});

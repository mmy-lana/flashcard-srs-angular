import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { toIsoDate } from '../util/date.util';
import { StreakStore } from './streak.store';

function dateOf(year: number, month: number, day: number): Date {
  return new Date(year, month, day);
}

describe('StreakStore', () => {
  beforeEach(() => {
    window.localStorage.clear();
    TestBed.configureTestingModule({});
  });

  it('starts with an empty streak', () => {
    const store = TestBed.inject(StreakStore);
    expect(store.streak().current).toBe(0);
    expect(store.streak().longest).toBe(0);
    expect(store.streak().history).toEqual([]);
    expect(store.dueTodayBadge()).toBe(0);
  });

  it('accumulates consecutive days', () => {
    const store = TestBed.inject(StreakStore);
    store.recordReviewDay(dateOf(2026, 7, 29));
    store.recordReviewDay(dateOf(2026, 7, 30));
    store.recordReviewDay(dateOf(2026, 7, 31));
    expect(store.streak().current).toBe(3);
    expect(store.streak().longest).toBe(3);
    expect(store.streak().lastStudyDate).toBe('2026-08-31');
  });

  it('resets the current streak after a missed day but keeps the longest', () => {
    const store = TestBed.inject(StreakStore);
    store.recordReviewDay(dateOf(2026, 7, 29));
    store.recordReviewDay(dateOf(2026, 7, 30));
    // skip Aug 31, study Sep 1
    store.recordReviewDay(dateOf(2026, 8, 1));
    expect(store.streak().current).toBe(1);
    expect(store.streak().longest).toBe(2);
  });

  it('keeps the streak alive when studying on the day after the last study day', () => {
    const store = TestBed.inject(StreakStore);
    store.recordReviewDay(dateOf(2026, 7, 29));
    // next day: consecutive
    store.recordReviewDay(dateOf(2026, 7, 30));
    expect(store.streak().current).toBe(2);
  });

  it('increments the reviewed count for the same day', () => {
    const store = TestBed.inject(StreakStore);
    store.recordReviewDay(dateOf(2026, 7, 29));
    store.recordReviewDay(dateOf(2026, 7, 29));
    const todayEntry = store
      .streak()
      .history.find((h) => h.date === toIsoDate(dateOf(2026, 7, 29)));
    expect(todayEntry?.reviewed).toBe(2);
  });

  it('computes the longest across multiple runs', () => {
    const store = TestBed.inject(StreakStore);
    // run of 3
    store.recordReviewDay(dateOf(2026, 0, 1));
    store.recordReviewDay(dateOf(2026, 0, 2));
    store.recordReviewDay(dateOf(2026, 0, 3));
    // gap, then run of 2
    store.recordReviewDay(dateOf(2026, 0, 10));
    store.recordReviewDay(dateOf(2026, 0, 11));
    expect(store.streak().longest).toBe(3);
    expect(store.streak().current).toBe(2);
  });

  it('hydrates an existing streak', () => {
    const store = TestBed.inject(StreakStore);
    store.hydrate({
      current: 5,
      longest: 7,
      lastStudyDate: '2026-08-28',
      history: [{ date: '2026-08-28', reviewed: 4 }],
    });
    expect(store.streak().current).toBe(5);
    expect(store.streak().history).toHaveLength(1);
  });

  it('persists through the storage effect', async () => {
    const store = TestBed.inject(StreakStore);
    store.recordReviewDay(dateOf(2026, 7, 29));
    await TestBed.flushEffects();
    expect(window.localStorage.getItem('flashcard-srs.streak')).not.toBeNull();
  });
});

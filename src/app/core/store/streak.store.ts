import { Injectable, computed, effect, inject, signal } from '@angular/core';
import type { Streak, StreakHistory } from '../models/streak.model';
import { EMPTY_STREAK } from '../models/streak.model';
import { LocalStorageService } from '../storage/storage.service';
import { STORAGE_KEYS } from '../storage/storage.keys';
import { addDays, isSameDay, parseIsoDate, toIsoDate } from '../util/date.util';

const HISTORY_WINDOW_DAYS = 365;

function longestRun(history: StreakHistory[]): number {
  if (history.length === 0) {
    return 0;
  }
  let longest = 1;
  let run = 1;
  for (let i = 1; i < history.length; i++) {
    const prev = parseIsoDate(history[i - 1].date);
    const current = parseIsoDate(history[i].date);
    if (isSameDay(addDays(prev, 1), current)) {
      run += 1;
    } else {
      run = 1;
    }
    longest = Math.max(longest, run);
  }
  return longest;
}

@Injectable({ providedIn: 'root' })
export class StreakStore {
  private readonly _streak = signal<Streak>(EMPTY_STREAK);
  readonly streak = this._streak.asReadonly();

  /** Number of reviews recorded today, from the history entry for today. */
  readonly dueTodayBadge = computed(() => {
    const todayIso = toIsoDate(new Date());
    return this._streak().history.find((h) => h.date === todayIso)?.reviewed ?? 0;
  });

  private readonly storage = inject(LocalStorageService);

  constructor() {
    this._streak.set(this.storage.get<Streak>(STORAGE_KEYS.streak, { ...EMPTY_STREAK }));
    effect(() => {
      this.storage.set(STORAGE_KEYS.streak, this._streak());
    });
  }

  /** Records one review day; updates current/longest and the rolling history. */
  recordReviewDay(today: Date): void {
    const iso = toIsoDate(today);
    this._streak.update((streak) => {
      const history = [...streak.history];
      const existingIndex = history.findIndex((h) => h.date === iso);
      if (existingIndex >= 0) {
        history[existingIndex] = {
          ...history[existingIndex],
          reviewed: history[existingIndex].reviewed + 1,
        };
      } else {
        history.push({ date: iso, reviewed: 1 });
      }
      const sorted = history
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(-HISTORY_WINDOW_DAYS);
      const byDate = new Map(sorted.map((h) => [h.date, h.reviewed]));

      let current = 0;
      let cursor = today;
      if (!byDate.has(iso)) {
        cursor = addDays(today, -1); // streak is still alive through yesterday
      }
      while (byDate.has(toIsoDate(cursor))) {
        current += 1;
        cursor = addDays(cursor, -1);
      }

      return {
        current,
        longest: longestRun(sorted),
        lastStudyDate: iso,
        history: sorted,
      };
    });
  }

  hydrate(streak: Streak): void {
    this._streak.set({ ...streak, history: [...streak.history] });
  }
}

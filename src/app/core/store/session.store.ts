import { Injectable, InjectionToken, computed, effect, inject, signal } from '@angular/core';
import type { Card } from '../models/card.model';
import type { SessionLog, SessionReview } from '../models/session.model';
import type { Grade, SrsState } from '../models/srs.model';
import { buildDueQueue } from '../srs/due-queue';
import { LocalStorageService } from '../storage/storage.service';
import { STORAGE_KEYS } from '../storage/storage.keys';
import { createId } from '../util/id.util';
import { CardStore } from './card.store';
import { SettingsStore } from './settings.store';
import { StreakStore } from './streak.store';

export interface SessionState {
  status: 'idle' | 'active' | 'done';
  deckId: string | null;
  queue: string[]; // card ids remaining
  currentId: string | null;
  revealed: boolean; // answer shown
  reviews: SessionReview[];
  startedAt: string | null;
  cardsDue: number; // initial due-queue size for this session
}

export interface UndoEntry {
  card: Card;
  previousSrs: SrsState;
  previousQueue: string[];
}

/** Injectable clock so date-stamping in the store is deterministic under test. */
export const SESSION_CLOCK = new InjectionToken<() => Date>('SESSION_CLOCK', {
  providedIn: 'root',
  factory: () => () => new Date(),
});

export const INITIAL_SESSION_STATE: SessionState = {
  status: 'idle',
  deckId: null,
  queue: [],
  currentId: null,
  revealed: false,
  reviews: [],
  startedAt: null,
  cardsDue: 0,
};

/** Deterministic ordering for practice mode: due date ascending, then createdAt ascending. */
function byPracticeOrder(a: Card, b: Card): number {
  const dueCompare = a.srs.due.localeCompare(b.srs.due);
  if (dueCompare !== 0) {
    return dueCompare;
  }
  return a.createdAt.localeCompare(b.createdAt);
}

@Injectable({ providedIn: 'root' })
export class SessionStore {
  private readonly _state = signal<SessionState>(INITIAL_SESSION_STATE);
  readonly state = this._state.asReadonly();

  private readonly _history = signal<UndoEntry[]>([]);
  readonly canUndo = computed(() => this._history().length > 0);

  private readonly _sessions = signal<SessionLog[]>([]);
  readonly sessions = this._sessions.asReadonly();

  readonly current = computed(() => {
    const state = this._state();
    if (state.currentId === null) {
      return null;
    }
    return this.cardStore.cards().find((c) => c.id === state.currentId) ?? null;
  });

  /** Fraction of the session completed (0..1), monotonic. */
  readonly progress = computed(() => {
    const state = this._state();
    if (state.status === 'idle' || state.cardsDue === 0) {
      return 0;
    }
    const remaining = state.queue.length + (state.currentId !== null ? 1 : 0);
    return Math.min(1, Math.max(0, (state.cardsDue - remaining) / state.cardsDue));
  });

  readonly isFlipped = computed(() => this._state().revealed);

  private readonly cardStore = inject(CardStore);
  private readonly settingsStore = inject(SettingsStore);
  private readonly streakStore = inject(StreakStore);
  private readonly storage = inject(LocalStorageService);
  private readonly now = inject(SESSION_CLOCK);

  constructor() {
    this._sessions.set(this.storage.get<SessionLog[]>(STORAGE_KEYS.sessions, []));
    effect(() => {
      this.storage.set(STORAGE_KEYS.sessions, this._sessions());
    });
  }

  /** Builds the due queue and begins an active session. */
  start(deckId: string | null, today: Date, forceAllCards = false): void {
    this._history.set([]);
    const cards = deckId === null ? this.cardStore.cards() : this.cardStore.getCardsByDeck(deckId);
    const queue = forceAllCards
      ? [...cards].sort(byPracticeOrder)
      : buildDueQueue(cards, today, {
          newPerDay: this.settingsStore.settings().newPerDay,
        });
    const ids = queue.map((c) => c.id);
    const [currentId, ...rest] = ids;
    this._state.set({
      status: ids.length === 0 ? 'done' : 'active',
      deckId,
      queue: rest,
      currentId: currentId ?? null,
      revealed: false,
      reviews: [],
      startedAt: this.now().toISOString(),
      cardsDue: ids.length,
    });
  }

  /** Reveals the answer (Space / Enter). */
  reveal(): void {
    this._state.update((state) =>
      state.status === 'active' && state.currentId !== null ? { ...state, revealed: true } : state,
    );
  }

  /** Rates the current card; "again" re-queues it to the back of the session. */
  rate(grade: Grade, today: Date): void {
    const state = this._state();
    if (state.status !== 'active' || state.currentId === null) {
      return;
    }
    const card = this.cardStore.cards().find((c) => c.id === state.currentId);
    if (!card) {
      return;
    }

    this._history.update((h) => [
      ...h,
      { card, previousSrs: { ...card.srs }, previousQueue: state.queue },
    ]);
    this.cardStore.applyReview(card, grade, today);
    const review: SessionReview = { cardId: card.id, grade, ts: this.now().toISOString() };

    const nextQueue = grade === 'again' ? [...state.queue, card.id] : state.queue;
    const nextId = nextQueue[0] ?? null;
    this._state.set({
      ...state,
      queue: nextQueue.slice(1),
      currentId: nextId,
      revealed: false,
      reviews: [...state.reviews, review],
      status: nextId === null ? 'done' : 'active',
    });
  }

  /** Skips the current card without rating it (N). */
  next(): void {
    const state = this._state();
    if (state.status !== 'active' || state.currentId === null) {
      return;
    }
    const nextId = state.queue[0] ?? null;
    this._state.set({
      ...state,
      queue: state.queue.slice(1),
      currentId: nextId,
      revealed: false,
      status: nextId === null ? 'done' : 'active',
    });
  }

  /** Reverts the last rating: restores SRS, queue, current card, drops the last review. */
  undo(): boolean {
    const state = this._state();
    if (state.status === 'idle') return false;
    const history = this._history();
    if (history.length === 0) return false;
    const entry = history[history.length - 1];
    this._history.set(history.slice(0, -1));
    this.cardStore.restoreSrs(entry.card.id, entry.previousSrs);
    this._state.set({
      ...state,
      queue: entry.previousQueue,
      currentId: entry.card.id,
      revealed: false,
      reviews: state.reviews.slice(0, -1),
      status: 'active',
    });
    return true;
  }

  /** Persists the session log and updates the streak; returns the log. */
  finish(): SessionLog {
    this._history.set([]);
    const state = this._state();
    const log: SessionLog = {
      id: createId(),
      deckId: state.deckId,
      startedAt: state.startedAt ?? this.now().toISOString(),
      endedAt: this.now().toISOString(),
      reviews: [...state.reviews],
      cardsDue: state.cardsDue,
      cardsDone: state.reviews.length,
    };
    this._sessions.update((list) => [...list, log]);
    this.streakStore.recordReviewDay(this.now());
    this._state.set({ ...INITIAL_SESSION_STATE });
    return log;
  }

  /** Discards the in-flight session without persisting it. */
  abort(): void {
    this._history.set([]);
    this._state.set({ ...INITIAL_SESSION_STATE });
  }
}

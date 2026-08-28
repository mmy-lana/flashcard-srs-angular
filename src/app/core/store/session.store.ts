import { Injectable, computed, effect, inject, signal } from '@angular/core';
import type { SessionLog, SessionReview } from '../models/session.model';
import type { Grade } from '../models/srs.model';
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

@Injectable({ providedIn: 'root' })
export class SessionStore {
  private readonly _state = signal<SessionState>(INITIAL_SESSION_STATE);
  readonly state = this._state.asReadonly();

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

  constructor() {
    this._sessions.set(this.storage.get<SessionLog[]>(STORAGE_KEYS.sessions, []));
    effect(() => {
      this.storage.set(STORAGE_KEYS.sessions, this._sessions());
    });
  }

  /** Builds the due queue and begins an active session. */
  start(deckId: string | null, today: Date): void {
    const cards = deckId === null ? this.cardStore.cards() : this.cardStore.getCardsByDeck(deckId);
    const queue = buildDueQueue(cards, today, {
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
      startedAt: new Date().toISOString(),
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

    this.cardStore.applyReview(card, grade, today);
    const review: SessionReview = { cardId: card.id, grade, ts: new Date().toISOString() };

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

  /** Persists the session log and updates the streak; returns the log. */
  finish(): SessionLog {
    const state = this._state();
    const log: SessionLog = {
      id: createId(),
      deckId: state.deckId,
      startedAt: state.startedAt ?? new Date().toISOString(),
      endedAt: new Date().toISOString(),
      reviews: [...state.reviews],
      cardsDue: state.cardsDue,
      cardsDone: state.reviews.length,
    };
    this._sessions.update((list) => [...list, log]);
    this.streakStore.recordReviewDay(new Date());
    this._state.set({ ...INITIAL_SESSION_STATE });
    return log;
  }

  /** Discards the in-flight session without persisting it. */
  abort(): void {
    this._state.set({ ...INITIAL_SESSION_STATE });
  }
}

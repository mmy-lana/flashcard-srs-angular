import { Component, computed, inject, input, output } from '@angular/core';
import type { Deck } from '../../../core/models/deck.model';
import { CardStore } from '../../../core/store/card.store';
import { toIsoDate } from '../../../core/util/date.util';
import { DeckCard } from '../../molecules/deck-card/deck-card';
import type { DeckAction } from '../../molecules/deck-card/deck-card';
import { EmptyState } from '../../molecules/empty-state/empty-state';

@Component({
  selector: 'app-deck-grid',
  imports: [DeckCard, EmptyState],
  template: `
    @if (decks().length === 0) {
      <app-empty-state
        icon="deck"
        title="No decks yet"
        description="Create your first deck to start learning."
      >
        <ng-content />
      </app-empty-state>
    } @else {
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        @for (deck of decks(); track deck.id) {
          <app-deck-card
            [deck]="deck"
            [dueCount]="dueFor(deck.id)"
            [totalCards]="countFor(deck.id)"
            [lastStudied]="lastStudiedFor(deck.id)"
            (actionTriggered)="onAction(deck, $event)"
            (viewRequested)="viewRequested.emit($event)"
          />
        }
      </div>
    }
  `,
})
export class DeckGrid {
  readonly decks = input<Deck[]>([]);
  readonly studyRequested = output<string>();
  readonly editRequested = output<string>();
  readonly deleteRequested = output<string>();
  readonly viewRequested = output<string>();

  private readonly cardStore = inject(CardStore);

  protected readonly counts = computed(() => {
    const total = new Map<string, number>();
    const due = new Map<string, number>();
    const lastStudied = new Map<string, string | null>();
    const todayIso = toIsoDate(new Date());
    for (const card of this.cardStore.cards()) {
      total.set(card.deckId, (total.get(card.deckId) ?? 0) + 1);
      const dueDate = card.srs.due;
      if (dueDate <= todayIso) {
        due.set(card.deckId, (due.get(card.deckId) ?? 0) + 1);
      }
      if (card.srs.lastReviewed) {
        const prev = lastStudied.get(card.deckId) ?? null;
        if (prev === null || card.srs.lastReviewed > prev) {
          lastStudied.set(card.deckId, card.srs.lastReviewed);
        }
      }
    }
    return { total, due, lastStudied };
  });

  protected dueFor(deckId: string): number {
    return this.counts().due.get(deckId) ?? 0;
  }

  protected countFor(deckId: string): number {
    return this.counts().total.get(deckId) ?? 0;
  }

  protected lastStudiedFor(deckId: string): string | null {
    const iso = this.counts().lastStudied.get(deckId) ?? null;
    if (!iso) {
      return null;
    }
    return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(
      new Date(iso),
    );
  }

  protected onAction(deck: Deck, action: DeckAction): void {
    if (action === 'study') {
      this.studyRequested.emit(deck.id);
    } else if (action === 'edit') {
      this.editRequested.emit(deck.id);
    } else {
      this.deleteRequested.emit(deck.id);
    }
  }
}

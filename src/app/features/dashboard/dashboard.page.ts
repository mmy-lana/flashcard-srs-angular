import { Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Button } from '../../shared/atoms/button/button';
import { EmptyState } from '../../shared/molecules/empty-state/empty-state';
import { StatTile } from '../../shared/molecules/stat-tile/stat-tile';
import { DeckGrid } from '../../shared/organisms/deck-grid/deck-grid';
import { StreakCalendar } from '../../shared/organisms/streak-calendar/streak-calendar';
import { CardStore } from '../../core/store/card.store';
import { DeckStore } from '../../core/store/deck.store';
import { StreakStore } from '../../core/store/streak.store';
import { toIsoDate } from '../../core/util/date.util';

@Component({
  selector: 'app-dashboard-page',
  imports: [StatTile, StreakCalendar, DeckGrid, Button, EmptyState],
  template: `
    <div class="space-y-6">
      <header class="flex flex-wrap items-center justify-between gap-3">
        <div class="min-w-0">
          <h1 class="text-fg text-xl font-bold [text-wrap:balance]">Dashboard</h1>
          <p class="text-fg-muted text-sm">Your daily review overview.</p>
        </div>
        <app-button leadingIcon="play" [disabled]="dueToday() === 0" (clicked)="studyAll()">
          Study due cards
        </app-button>
      </header>

      <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <app-stat-tile icon="deck" label="Decks" [value]="deckCount()" />
        <app-stat-tile icon="tag" label="Cards" [value]="cardCount()" />
        <app-stat-tile icon="calendar" label="Due today" [value]="dueToday()" />
        <app-stat-tile icon="fire" label="Streak" [value]="streakCurrent()" />
      </div>

      <app-streak-calendar />

      <section aria-labelledby="due-heading">
        <h2 id="due-heading" class="text-fg mb-3 text-base font-semibold">Due today</h2>
        @if (dueDecks().length === 0) {
          <app-empty-state
            icon="check"
            title="All caught up!"
            description="No cards are due right now. Add more cards or come back later."
          >
            <app-button leadingIcon="plus" variant="secondary" (clicked)="createDeck()">
              New Deck
            </app-button>
          </app-empty-state>
        } @else {
          <app-deck-grid
            [decks]="dueDecks()"
            (studyRequested)="studyDeck($event)"
            (editRequested)="editDeck($event)"
            (deleteRequested)="deleteDeck($event)"
            (viewRequested)="viewDeck($event)"
          />
        }
      </section>
    </div>
  `,
})
export class DashboardPage {
  private readonly deckStore = inject(DeckStore);
  private readonly cardStore = inject(CardStore);
  private readonly streakStore = inject(StreakStore);
  private readonly router = inject(Router);
  private readonly today = new Date();

  protected readonly deckCount = this.deckStore.deckCount;
  protected readonly cardCount = computed(() => this.cardStore.cards().length);
  protected readonly dueToday = this.cardStore.dueCount;
  protected readonly streakCurrent = computed(() => this.streakStore.streak().current);

  /** Decks that have at least one card due today. */
  protected readonly dueDecks = computed(() => {
    const todayIso = toIsoDate(this.today);
    const dueDeckIds = new Set(
      this.cardStore
        .cards()
        .filter((c) => c.srs.due <= todayIso)
        .map((c) => c.deckId),
    );
    return this.deckStore.decks().filter((d) => dueDeckIds.has(d.id));
  });

  protected studyAll(): void {
    this.router.navigate(['/study']);
  }

  protected studyDeck(deckId: string): void {
    this.router.navigate([`/decks/${deckId}/study`]);
  }

  protected viewDeck(deckId: string): void {
    this.router.navigate(['/decks', deckId]);
  }

  protected editDeck(deckId: string): void {
    this.router.navigate(['/decks'], { queryParams: { edit: deckId } });
  }

  protected deleteDeck(deckId: string): void {
    this.router.navigate(['/decks'], { queryParams: { delete: deckId } });
  }

  protected createDeck(): void {
    this.router.navigate(['/decks'], { queryParams: { new: '1' } });
  }
}

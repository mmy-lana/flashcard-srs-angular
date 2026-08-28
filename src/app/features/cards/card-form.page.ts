import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Button } from '../../shared/atoms/button/button';
import { Surface } from '../../shared/atoms/surface/surface';
import { EmptyState } from '../../shared/molecules/empty-state/empty-state';
import { CardForm } from '../../shared/organisms/card-form/card-form';
import type { CardFormValue } from '../../shared/organisms/card-form/card-form';
import { CardStore } from '../../core/store/card.store';
import { DeckStore } from '../../core/store/deck.store';

@Component({
  selector: 'app-card-form-page',
  imports: [Button, Surface, EmptyState, CardForm],
  template: `
    <div class="space-y-4">
      <div class="flex flex-wrap items-center gap-2">
        <app-button variant="ghost" leadingIcon="arrow-left" (clicked)="goBack()">Back</app-button>
      </div>

      @if (deck(); as deck) {
        <app-surface [padding]="'lg'">
          <h1 class="text-fg mb-4 text-lg font-bold [text-wrap:balance]">
            {{ isEdit() ? 'Edit card' : 'New card' }}
            <span class="text-fg-muted font-normal">in {{ deck.name }}</span>
          </h1>
          <app-card-form
            [submitLabel]="isEdit() ? 'Save changes' : 'Save Card'"
            [initialFront]="initialFront()"
            [initialBack]="initialBack()"
            [initialTags]="initialTags()"
            (saved)="save($event)"
            (cancelled)="goBack()"
          />
        </app-surface>
      } @else {
        <app-empty-state
          icon="alert"
          title="Deck not found"
          description="This deck may have been deleted."
        >
          <app-button leadingIcon="arrow-left" variant="secondary" (clicked)="goDecks()"
            >All decks</app-button
          >
        </app-empty-state>
      }
    </div>
  `,
})
export class CardFormPage {
  private readonly deckStore = inject(DeckStore);
  private readonly cardStore = inject(CardStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly deckId = signal<string | null>(null);
  protected readonly cardId = signal<string | null>(null);

  protected readonly deck = computed(() => {
    const id = this.deckId();
    return id === null ? undefined : this.deckStore.deckById(id)();
  });

  protected readonly editingCard = computed(() => {
    const id = this.cardId();
    if (id === null) {
      return undefined;
    }
    return this.cardStore.cards().find((c) => c.id === id);
  });

  protected readonly isEdit = computed(() => this.cardId() !== null);
  protected readonly initialFront = computed(() => this.editingCard()?.front ?? '');
  protected readonly initialBack = computed(() => this.editingCard()?.back ?? '');
  protected readonly initialTags = computed(() => this.editingCard()?.tags ?? []);

  constructor() {
    this.route.paramMap.subscribe((params) => {
      this.deckId.set(params.get('id'));
      this.cardId.set(params.get('cardId'));
    });
  }

  protected save(value: CardFormValue): void {
    const deckId = this.deckId();
    if (!deckId) {
      return;
    }
    const editing = this.editingCard();
    if (editing) {
      this.cardStore.update(editing.id, value);
    } else {
      this.cardStore.add({ deckId, ...value });
    }
    this.router.navigate([`/decks/${deckId}`]);
  }

  protected goBack(): void {
    const deckId = this.deckId();
    if (deckId) {
      this.router.navigate([`/decks/${deckId}`]);
    }
  }

  protected goDecks(): void {
    this.router.navigate(['/decks']);
  }
}

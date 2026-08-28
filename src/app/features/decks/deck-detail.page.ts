import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Badge } from '../../shared/atoms/badge/badge';
import { Button } from '../../shared/atoms/button/button';
import { Icon } from '../../shared/atoms/icon/icon';
import { IconButton } from '../../shared/atoms/icon-button/icon-button';
import { Surface } from '../../shared/atoms/surface/surface';
import { ConfirmDialog } from '../../shared/molecules/confirm-dialog/confirm-dialog';
import { EmptyState } from '../../shared/molecules/empty-state/empty-state';
import { SearchBar } from '../../shared/molecules/search-bar/search-bar';
import { CardList } from '../../shared/organisms/card-list/card-list';
import type { CardSort } from '../../shared/organisms/card-list/card-list';
import { CardStore } from '../../core/store/card.store';
import { DeckStore } from '../../core/store/deck.store';

@Component({
  selector: 'app-deck-detail-page',
  imports: [
    Surface,
    Badge,
    Button,
    IconButton,
    Icon,
    SearchBar,
    CardList,
    EmptyState,
    ConfirmDialog,
  ],
  template: `
    @if (deck(); as deck) {
      <div class="space-y-4">
        <div class="flex flex-wrap items-center gap-2">
          <app-button variant="ghost" leadingIcon="arrow-left" (clicked)="goBack()"
            >Back</app-button
          >
        </div>

        <app-surface [padding]="'lg'">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="flex min-w-0 items-start gap-3">
              <span
                [class]="accentClass(deck.color)"
                class="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg"
              >
                <app-icon name="deck" [size]="22" />
              </span>
              <div class="min-w-0">
                <h1 class="text-fg truncate text-lg font-bold" [title]="deck.name">
                  {{ deck.name }}
                </h1>
                @if (deck.description) {
                  <p class="text-fg-muted mt-0.5 line-clamp-2 text-sm">{{ deck.description }}</p>
                }
                <div class="text-fg-muted mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                  <app-badge tone="accent" [ariaLabel]="dueLabel()">
                    <span class="tabular-nums">{{ dueCount() }}</span> due
                  </app-badge>
                  <span class="tabular-nums">{{ cardCount() }} cards</span>
                </div>
              </div>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <app-button leadingIcon="play" [disabled]="cardCount() === 0" (clicked)="goStudy()">
                {{ dueCount() === 0 ? 'Practice All Cards (' + cardCount() + ')' : 'Study' }}
              </app-button>
              <app-button variant="secondary" leadingIcon="plus" (clicked)="addCard()">
                Add Card
              </app-button>
              <app-icon-button
                icon="edit"
                label="Edit deck"
                variant="secondary"
                (clicked)="editDeck()"
              />
              <app-icon-button
                icon="trash"
                label="Delete Deck"
                variant="danger"
                (clicked)="deleteTarget.set(true)"
              />
            </div>
          </div>
        </app-surface>

        <div class="flex flex-wrap items-center gap-2">
          <div class="w-full sm:w-72">
            <app-search-bar
              [query]="query()"
              (queryChange)="onQueryChange($event)"
              placeholder="Search cards…"
              ariaLabel="Search cards in this deck"
            />
          </div>
        </div>

        @if (visibleCards().length > 0) {
          <app-card-list
            [cards]="visibleCards()"
            [sortBy]="sort()"
            [selectedTag]="tag()"
            (sortChange)="onSortChange($event)"
            (tagChange)="onTagChange($event)"
            (editRequested)="editCard($event)"
            (deleteRequested)="requestDeleteCard($event)"
          />
        } @else {
          <app-empty-state
            icon="search"
            title="No matching cards"
            description="Adjust your search or filters, or add a new card."
          >
            <app-button leadingIcon="plus" (clicked)="addCard()">Add Card</app-button>
          </app-empty-state>
        }

        <app-confirm-dialog
          [open]="deleteTarget()"
          title="Delete Deck?"
          [message]="deckDeleteMessage()"
          confirmLabel="Delete Deck"
          cancelLabel="Keep Deck"
          [danger]="true"
          (confirmed)="confirmDelete(deck.id)"
          (cancelled)="deleteTarget.set(false)"
        />

        <app-confirm-dialog
          [open]="cardToDelete() !== null"
          title="Delete Card?"
          [message]="'This will permanently delete this card. This cannot be undone.'"
          confirmLabel="Delete Card"
          cancelLabel="Keep Card"
          [danger]="true"
          (confirmed)="confirmDeleteCard()"
          (cancelled)="cardToDelete.set(null)"
        />
      </div>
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
  `,
})
export class DeckDetailPage {
  private readonly deckStore = inject(DeckStore);
  private readonly cardStore = inject(CardStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly query = signal('');
  protected readonly tag = signal<string | null>(null);
  protected readonly sort = signal<CardSort>('due');
  protected readonly deleteTarget = signal(false);
  protected readonly cardToDelete = signal<string | null>(null);

  protected readonly deckId = signal<string | null>(null);
  protected readonly deck = computed(() => {
    const id = this.deckId();
    return id === null ? undefined : this.deckStore.deckById(id)();
  });

  protected readonly cards = computed(() => {
    const id = this.deckId();
    return id === null ? [] : this.cardStore.getCardsByDeck(id);
  });
  protected readonly dueCount = computed(() => {
    const id = this.deckId();
    return id === null ? 0 : this.cardStore.getDueCountForDeck(id);
  });
  protected readonly cardCount = computed(() => this.cards().length);

  protected readonly visibleCards = computed(() => {
    const term = this.query().trim().toLowerCase();
    let cards = this.cards();
    if (term) {
      cards = cards.filter(
        (c) => c.front.toLowerCase().includes(term) || c.back.toLowerCase().includes(term),
      );
    }
    const selectedTag = this.tag();
    if (selectedTag) {
      cards = cards.filter((c) => c.tags.includes(selectedTag));
    }
    const sorted = [...cards];
    switch (this.sort()) {
      case 'ease':
        sorted.sort((a, b) => b.srs.ease - a.srs.ease);
        break;
      case 'created':
        sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        break;
      case 'state': {
        const order = { new: 0, learning: 1, relearning: 2, review: 3 } as const;
        sorted.sort((a, b) => order[a.srs.state] - order[b.srs.state]);
        break;
      }
      case 'due':
      default:
        sorted.sort((a, b) => a.srs.due.localeCompare(b.srs.due));
    }
    return sorted;
  });

  protected readonly dueLabel = () => `${this.dueCount()} card(s) due today`;

  protected readonly deckDeleteMessage = computed(() => {
    const deck = this.deck();
    return deck
      ? `This will permanently delete "${deck.name}" and all of its cards. This cannot be undone.`
      : '';
  });

  constructor() {
    this.route.paramMap.subscribe((params) => {
      this.deckId.set(params.get('id'));
    });
    this.route.queryParamMap.subscribe((params) => {
      const q = params.get('q');
      if (q !== null) {
        this.query.set(q);
      }
      const tag = params.get('tag');
      this.tag.set(tag);
      const sortParam = params.get('sort');
      if (
        sortParam === 'due' ||
        sortParam === 'ease' ||
        sortParam === 'created' ||
        sortParam === 'state'
      ) {
        this.sort.set(sortParam);
      }
    });
  }

  protected accentClass(color: string): string {
    const colors: Record<string, string> = {
      'pastel-rose': 'bg-pastel-rose text-fg',
      'pastel-amber': 'bg-pastel-amber text-fg',
      'pastel-sky': 'bg-pastel-sky text-fg',
      'pastel-mint': 'bg-pastel-mint text-fg',
      'pastel-lavender': 'bg-pastel-lavender text-fg',
    };
    return colors[color] ?? 'bg-accent-muted text-fg';
  }

  protected onQueryChange(value: string): void {
    this.query.set(value);
    this.syncUrl({ q: value || null });
  }

  protected onTagChange(tag: string | null): void {
    this.tag.set(tag);
    this.syncUrl({ tag });
  }

  protected onSortChange(sort: CardSort): void {
    this.sort.set(sort);
    this.syncUrl({ sort });
  }

  private syncUrl(patch: Record<string, string | null>): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: patch,
      queryParamsHandling: 'merge',
    });
  }

  protected goBack(): void {
    this.router.navigate(['/decks']);
  }

  protected goDecks(): void {
    this.router.navigate(['/decks']);
  }

  protected goStudy(): void {
    const id = this.deckId();
    if (id) {
      this.router.navigate([`/decks/${id}/study`]);
    }
  }

  protected addCard(): void {
    const id = this.deckId();
    if (id) {
      this.router.navigate([`/decks/${id}/cards/new`]);
    }
  }

  protected editDeck(): void {
    const id = this.deckId();
    if (id) {
      this.router.navigate(['/decks'], { queryParams: { edit: id } });
    }
  }

  protected editCard(cardId: string): void {
    const id = this.deckId();
    if (id) {
      this.router.navigate([`/decks/${id}/cards/${cardId}`]);
    }
  }

  protected requestDeleteCard(cardId: string): void {
    this.cardToDelete.set(cardId);
  }

  protected confirmDeleteCard(): void {
    const cardId = this.cardToDelete();
    if (cardId) {
      this.cardStore.remove(cardId);
    }
    this.cardToDelete.set(null);
  }

  protected confirmDelete(deckId: string): void {
    this.cardStore.removeByDeck(deckId);
    this.deckStore.remove(deckId);
    this.deleteTarget.set(false);
    this.router.navigate(['/decks']);
  }
}

import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Button } from '../../shared/atoms/button/button';
import { IconButton } from '../../shared/atoms/icon-button/icon-button';
import { Modal } from '../../shared/atoms/modal/modal';
import { ConfirmDialog } from '../../shared/molecules/confirm-dialog/confirm-dialog';
import { SearchBar } from '../../shared/molecules/search-bar/search-bar';
import { DeckForm } from '../../shared/organisms/deck-form/deck-form';
import { DeckGrid } from '../../shared/organisms/deck-grid/deck-grid';
import { CardStore } from '../../core/store/card.store';
import { DeckStore } from '../../core/store/deck.store';
import type { Deck, DeckInput } from '../../core/models/deck.model';
import { toIsoDate } from '../../core/util/date.util';

export type DeckSort = 'name' | 'recent' | 'due';

@Component({
  selector: 'app-decks-list-page',
  imports: [SearchBar, DeckGrid, Button, IconButton, Modal, DeckForm, ConfirmDialog],
  template: `
    <div class="space-y-4">
      <header class="flex flex-wrap items-center justify-between gap-3">
        <div class="min-w-0">
          <h1 class="text-fg text-xl font-bold [text-wrap:balance]">Decks</h1>
          <p class="text-fg-muted text-sm">{{ visibleDecks().length }} deck(s)</p>
        </div>
        <app-button leadingIcon="plus" (clicked)="openCreate()">New deck</app-button>
      </header>

      <div class="flex flex-wrap items-center gap-2">
        <div class="w-full sm:w-72">
          <app-search-bar
            [query]="query()"
            (queryChange)="onQueryChange($event)"
            placeholder="Search decks…"
            ariaLabel="Search decks"
          />
        </div>
        <label class="sr-only" for="deck-sort">Sort decks</label>
        <select
          id="deck-sort"
          [value]="sort()"
          (change)="onSortChange($event)"
          class="border-border bg-surface text-fg focus-visible:ring-accent h-11 touch-manipulation rounded-lg border px-3 text-sm focus-visible:ring-2 focus-visible:outline-none"
        >
          <option value="recent">Most recent</option>
          <option value="name">Name</option>
          <option value="due">Due count</option>
        </select>
      </div>

      <app-deck-grid
        [decks]="visibleDecks()"
        (studyRequested)="goStudy($event)"
        (editRequested)="openEdit($event)"
        (deleteRequested)="requestDelete($event)"
      />

      <app-modal [open]="editorOpen()" [label]="editingDeck() ? 'Edit deck' : 'New deck'">
        <app-deck-form
          [submitLabel]="editingDeck() ? 'Save changes' : 'Create deck'"
          [initial]="editingDeck()"
          (saved)="saveDeck($event)"
          (cancelled)="editorOpen.set(false)"
        />
      </app-modal>

      <app-confirm-dialog
        [open]="deleteTarget() !== null"
        title="Delete deck?"
        [message]="deleteMessage()"
        confirmLabel="Delete deck"
        cancelLabel="Keep deck"
        [danger]="true"
        (confirmed)="confirmDelete()"
        (cancelled)="deleteTarget.set(null)"
      />
    </div>
  `,
})
export class DecksListPage {
  private readonly deckStore = inject(DeckStore);
  private readonly cardStore = inject(CardStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly query = signal('');
  protected readonly sort = signal<DeckSort>('recent');
  protected readonly editorOpen = signal(false);
  protected readonly editingDeck = signal<Deck | null>(null);
  protected readonly deleteTarget = signal<Deck | null>(null);

  constructor() {
    this.route.queryParamMap.subscribe((params) => {
      const q = params.get('q');
      if (q !== null) {
        this.query.set(q);
      }
      const sortParam = params.get('sort');
      if (sortParam === 'name' || sortParam === 'due' || sortParam === 'recent') {
        this.sort.set(sortParam);
      }
      if (params.get('new') === '1') {
        this.openCreate();
      }
      const editId = params.get('edit');
      if (editId) {
        this.openEditById(editId);
      }
      const deleteId = params.get('delete');
      if (deleteId) {
        this.requestDeleteById(deleteId);
      }
    });
  }

  protected readonly visibleDecks = computed(() => {
    const term = this.query().trim().toLowerCase();
    let decks = this.deckStore.decks();
    if (term) {
      decks = decks.filter(
        (d) =>
          d.name.toLowerCase().includes(term) ||
          d.description.toLowerCase().includes(term) ||
          d.tags.some((t) => t.toLowerCase().includes(term)),
      );
    }
    const sorted = [...decks];
    if (this.sort() === 'name') {
      sorted.sort((a, b) => a.name.localeCompare(b.name));
    } else if (this.sort() === 'due') {
      const todayIso = toIsoDate(new Date());
      const dueCount = (deckId: string) =>
        this.cardStore.cards().filter((c) => c.deckId === deckId && c.srs.due <= todayIso).length;
      sorted.sort((a, b) => dueCount(b.id) - dueCount(a.id));
    } else {
      sorted.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    }
    return sorted;
  });

  protected readonly deleteMessage = computed(() => {
    const deck = this.deleteTarget();
    if (!deck) {
      return '';
    }
    const count = this.cardStore.cards().filter((c) => c.deckId === deck.id).length;
    return `This will permanently delete "${deck.name}" and its ${count} card(s). This cannot be undone.`;
  });

  protected onQueryChange(value: string): void {
    this.query.set(value);
    this.syncUrl({ q: value || null });
  }

  protected onSortChange(event: Event): void {
    const target = event.target as HTMLSelectElement | null;
    if (target) {
      this.sort.set(target.value as DeckSort);
      this.syncUrl({ sort: target.value || null });
    }
  }

  private syncUrl(patch: Record<string, string | null>): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: patch,
      queryParamsHandling: 'merge',
    });
  }

  protected openCreate(): void {
    this.editingDeck.set(null);
    this.editorOpen.set(true);
  }

  protected openEdit(deckId: string): void {
    this.openEditById(deckId);
  }

  private openEditById(deckId: string): void {
    const deck = this.deckStore.deckById(deckId)();
    if (deck) {
      this.editingDeck.set(deck);
      this.editorOpen.set(true);
      this.syncUrl({ edit: null, new: null });
    }
  }

  protected saveDeck(input: DeckInput): void {
    const editing = this.editingDeck();
    if (editing) {
      this.deckStore.update(editing.id, input);
    } else {
      this.deckStore.add(input);
    }
    this.editorOpen.set(false);
    this.editingDeck.set(null);
    this.syncUrl({ new: null });
  }

  protected requestDelete(deckId: string): void {
    this.requestDeleteById(deckId);
  }

  private requestDeleteById(deckId: string): void {
    const deck = this.deckStore.deckById(deckId)();
    if (deck) {
      this.deleteTarget.set(deck);
      this.syncUrl({ delete: null });
    }
  }

  protected confirmDelete(): void {
    const deck = this.deleteTarget();
    if (deck) {
      this.cardStore.removeByDeck(deck.id);
      this.deckStore.remove(deck.id);
    }
    this.deleteTarget.set(null);
  }

  protected goStudy(deckId: string): void {
    this.router.navigate([`/decks/${deckId}/study`]);
  }
}

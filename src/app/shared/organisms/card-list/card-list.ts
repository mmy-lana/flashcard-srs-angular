import { Component, computed, input, output } from '@angular/core';
import type { Card } from '../../../core/models/card.model';
import { EmptyState } from '../../molecules/empty-state/empty-state';
import { CardRow } from '../../molecules/card-row/card-row';
import { Tag } from '../../atoms/tag/tag';
import type { TagColor } from '../../atoms/tag/tag';
import { Surface } from '../../atoms/surface/surface';
import { IconButton } from '../../atoms/icon-button/icon-button';

export type CardSort = 'due' | 'ease' | 'created' | 'state';

@Component({
  selector: 'app-card-list',
  imports: [EmptyState, CardRow, Tag, Surface, IconButton],
  template: `
    <div>
      <!-- Sort / filter bar (wraps on mobile) -->
      <div class="mb-3 flex flex-wrap items-center gap-2">
        <label class="sr-only" for="card-sort">Sort cards</label>
        <select
          id="card-sort"
          [value]="sortBy()"
          (change)="onSortChange($event)"
          class="border-border bg-surface text-fg focus-visible:ring-accent h-11 touch-manipulation rounded-lg border px-3 text-sm focus-visible:ring-2 focus-visible:outline-none"
        >
          <option value="due">Sort by due date</option>
          <option value="ease">Sort by ease</option>
          <option value="created">Sort by created</option>
          <option value="state">Sort by state</option>
        </select>

        <div class="flex flex-wrap gap-1.5">
          <button
            type="button"
            class="focus-visible:ring-accent inline-flex min-h-[44px] touch-manipulation items-center rounded-full px-3 text-xs font-medium focus-visible:ring-2 focus-visible:outline-none"
            [class.bg-accent]="selectedTag() === null"
            [class.text-accent-fg]="selectedTag() === null"
            [class.bg-surface-muted]="selectedTag() !== null"
            [class.text-fg-muted]="selectedTag() !== null"
            (click)="tagChange.emit(null)"
          >
            All
          </button>
          @for (tag of availableTags(); track tag) {
            <button
              type="button"
              class="focus-visible:ring-accent inline-flex min-h-[44px] touch-manipulation items-center rounded-full px-3 text-xs font-medium focus-visible:ring-2 focus-visible:outline-none"
              [class.bg-accent]="selectedTag() === tag"
              [class.text-accent-fg]="selectedTag() === tag"
              [class.bg-surface-muted]="selectedTag() !== tag"
              [class.text-fg-muted]="selectedTag() !== tag"
              (click)="tagChange.emit(tag)"
            >
              {{ tag }}
            </button>
          }
        </div>
        <span class="text-fg-muted ml-auto text-xs tabular-nums">{{ cards().length }} card(s)</span>
      </div>

      @if (cards().length === 0) {
        <app-empty-state
          icon="deck"
          title="No cards found"
          description="Try a different filter, or add a new card to this deck."
        />
      } @else {
        <!-- Mobile: stacked cards -->
        <div class="flex flex-col gap-2 lg:hidden">
          @for (card of cards(); track card.id) {
            <app-surface [padding]="'none'" class="virtualized-row block">
              <app-card-row
                [card]="card"
                (editRequested)="editRequested.emit($event)"
                (deleteRequested)="deleteRequested.emit($event)"
              />
            </app-surface>
          }
        </div>

        <!-- Desktop: real table -->
        <div class="hidden overflow-x-auto overscroll-x-contain lg:block">
          <table class="w-full border-collapse text-left text-sm">
            <caption class="sr-only">
              Cards in this deck
            </caption>
            <thead>
              <tr class="border-border text-fg-muted border-b text-xs tracking-wide uppercase">
                <th scope="col" class="py-2.5 pr-4 font-medium">Front</th>
                <th scope="col" class="py-2.5 pr-4 font-medium">Tags</th>
                <th scope="col" class="py-2.5 pr-4 font-medium">Due</th>
                <th scope="col" class="py-2.5 pr-4 font-medium">Ease</th>
                <th scope="col" class="py-2.5 pr-4 font-medium">State</th>
                <th scope="col" class="py-2.5 font-medium"><span class="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              @for (card of cards(); track card.id) {
                <tr class="border-border border-b last:border-0">
                  <td class="max-w-[24rem] py-3 pr-4 align-top">
                    <p class="text-fg line-clamp-2 [overflow-wrap:anywhere] break-words">
                      {{ card.front }}
                    </p>
                  </td>
                  <td class="py-3 pr-4 align-top">
                    <div class="flex max-w-[14rem] flex-wrap gap-1">
                      @for (tag of card.tags.slice(0, 4); track tag) {
                        <app-tag [color]="'sky'">{{ tag }}</app-tag>
                      }
                      @if (card.tags.length > 4) {
                        <app-tag [color]="'sky'">+{{ card.tags.length - 4 }}</app-tag>
                      }
                    </div>
                  </td>
                  <td class="text-fg-muted py-3 pr-4 align-top tabular-nums">{{ card.srs.due }}</td>
                  <td class="text-fg-muted py-3 pr-4 align-top tabular-nums">
                    {{ card.srs.ease.toFixed(2) }}
                  </td>
                  <td class="py-3 pr-4 align-top">
                    <app-tag [color]="stateColor(card)">{{ stateLabel(card) }}</app-tag>
                  </td>
                  <td class="py-3 align-top">
                    <div class="flex justify-end gap-1">
                      <app-icon-button
                        icon="edit"
                        label="Edit card"
                        variant="ghost"
                        (clicked)="editRequested.emit(card.id)"
                      />
                      <app-icon-button
                        icon="trash"
                        label="Delete card"
                        variant="danger"
                        (clicked)="deleteRequested.emit(card.id)"
                      />
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>
  `,
})
export class CardList {
  readonly cards = input<Card[]>([]);
  readonly sortBy = input<CardSort>('due');
  readonly selectedTag = input<string | null>(null);
  readonly sortChange = output<CardSort>();
  readonly tagChange = output<string | null>();
  readonly editRequested = output<string>();
  readonly deleteRequested = output<string>();

  protected readonly availableTags = computed(() =>
    [...new Set(this.cards().flatMap((c) => c.tags))].sort(),
  );

  protected onSortChange(event: Event): void {
    const target = event.target as HTMLSelectElement | null;
    if (target) {
      this.sortChange.emit(target.value as CardSort);
    }
  }

  protected stateLabel(card: Card): string {
    const labels: Record<Card['srs']['state'], string> = {
      new: 'New',
      learning: 'Learning',
      review: 'Review',
      relearning: 'Relearning',
    };
    return labels[card.srs.state];
  }

  protected stateColor(card: Card): TagColor {
    const colors: Record<Card['srs']['state'], TagColor> = {
      new: 'sky',
      learning: 'amber',
      review: 'mint',
      relearning: 'rose',
    };
    return colors[card.srs.state];
  }
}

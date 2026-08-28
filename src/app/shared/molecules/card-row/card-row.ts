import { Component, computed, input, output } from '@angular/core';
import type { Card } from '../../../core/models/card.model';
import type { CardState } from '../../../core/models/srs.model';
import { IconButton } from '../../atoms/icon-button/icon-button';
import { Tag } from '../../atoms/tag/tag';
import type { TagColor } from '../../atoms/tag/tag';

const STATE_TAG_COLOR: Record<CardState, TagColor> = {
  new: 'sky',
  learning: 'amber',
  review: 'mint',
  relearning: 'rose',
};

@Component({
  selector: 'app-card-row',
  imports: [Tag, IconButton],
  template: `
    <div class="flex items-start gap-3 p-3 sm:p-4">
      <div class="min-w-0 flex-1">
        <p class="text-fg line-clamp-2 text-sm [overflow-wrap:anywhere] break-words">
          {{ card().front }}
        </p>
        <div class="mt-1.5 flex flex-wrap items-center gap-1.5">
          @for (tag of card().tags; track tag) {
            <app-tag [color]="'sky'">{{ tag }}</app-tag>
          }
          @if (card().tags.length === 0) {
            <span class="text-fg-muted text-xs">No tags</span>
          }
        </div>
        <div class="text-fg-muted mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
          <span class="flex items-center gap-1">
            <span class="text-fg font-medium">Due</span>
            <time [attr.datetime]="card().srs.due" class="tabular-nums">{{ dueLabel() }}</time>
          </span>
          <span class="flex items-center gap-1">
            <span class="text-fg font-medium">Ease</span>
            <span class="tabular-nums">{{ card().srs.ease.toFixed(2) }}</span>
          </span>
          <span class="flex items-center gap-1">
            <span class="text-fg font-medium">Reviews</span>
            <span class="tabular-nums">{{ card().srs.reps }}</span>
          </span>
        </div>
      </div>
      <div class="flex shrink-0 flex-col items-end gap-2">
        <app-tag [color]="stateColor()">{{ stateLabel() }}</app-tag>
        <div class="flex gap-1">
          <app-icon-button
            icon="edit"
            label="Edit card"
            variant="secondary"
            (clicked)="editRequested.emit(card().id)"
          />
          <app-icon-button
            icon="trash"
            label="Delete card"
            variant="danger"
            (clicked)="deleteRequested.emit(card().id)"
          />
        </div>
      </div>
    </div>
  `,
})
export class CardRow {
  readonly card = input.required<Card>();
  readonly editRequested = output<string>();
  readonly deleteRequested = output<string>();

  protected readonly dueLabel = computed(() => {
    const due = this.card().srs.due;
    if (!due) {
      return '—';
    }
    const [year, month, day] = due.split('-').map(Number);
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(year, month - 1, day));
  });

  protected readonly stateLabel = computed(() => {
    const labels: Record<CardState, string> = {
      new: 'New',
      learning: 'Learning',
      review: 'Review',
      relearning: 'Relearning',
    };
    return labels[this.card().srs.state];
  });

  protected readonly stateColor = computed(() => STATE_TAG_COLOR[this.card().srs.state]);
}

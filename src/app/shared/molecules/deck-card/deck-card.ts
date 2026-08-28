import { Component, computed, input, output, signal } from '@angular/core';
import type { Deck } from '../../../core/models/deck.model';
import { Button } from '../../atoms/button/button';
import { Icon } from '../../atoms/icon/icon';
import { IconButton } from '../../atoms/icon-button/icon-button';
import { ProgressBar } from '../../atoms/progress-bar/progress-bar';
import { Surface } from '../../atoms/surface/surface';

export type DeckAction = 'study' | 'edit' | 'delete';

@Component({
  selector: 'app-deck-card',
  imports: [Surface, ProgressBar, Button, IconButton, Icon],
  template: `
    <app-surface [padding]="'md'" [interactive]="true" class="flex h-full flex-col">
      <div class="flex items-start gap-3">
        <button
          type="button"
          class="focus-visible:ring-accent -m-1 flex min-h-[44px] flex-1 items-start gap-3 rounded-lg p-1 text-left focus-visible:ring-2 focus-visible:outline-none"
          [attr.aria-label]="'View ' + deck().name"
          (click)="viewDeck()"
        >
          <span
            [class]="accentClass()"
            class="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg"
          >
            <app-icon name="deck" [size]="20" />
          </span>
          <span class="min-w-0 flex-1">
            <span class="text-fg block truncate text-sm font-semibold" [title]="deck().name">
              {{ deck().name }}
            </span>
            @if (deck().description) {
              <span class="text-fg-muted mt-0.5 line-clamp-2 block text-xs">
                {{ deck().description }}
              </span>
            }
          </span>
        </button>
        <app-icon-button
          icon="more"
          [label]="'Actions for ' + deck().name"
          (clicked)="menuOpen.set(!menuOpen())"
        />
      </div>

      @if (menuOpen()) {
        <div class="border-border mt-2 flex flex-wrap gap-2 border-t pt-2">
          <app-button size="sm" variant="secondary" leadingIcon="edit" (clicked)="action('edit')">
            Edit
          </app-button>
          <app-button size="sm" variant="danger" leadingIcon="trash" (clicked)="action('delete')">
            Delete
          </app-button>
        </div>
      }

      <div class="mt-auto pt-3">
        <div class="text-fg-muted mb-1.5 flex items-center justify-between gap-2 text-xs">
          <span class="flex items-center gap-1">
            <app-icon name="calendar" [size]="14" />
            <span class="tabular-nums">{{ dueCount() }} due</span>
          </span>
          <span class="tabular-nums">{{ totalCards() }} cards</span>
        </div>
        <app-progress-bar
          [value]="totalCards() === 0 ? 0 : dueCount()"
          [max]="totalCards()"
          [label]="'Due progress for ' + deck().name"
        />
        @if (lastStudied()) {
          <p class="text-fg-muted mt-1.5 text-xs">Last studied {{ lastStudied() }}</p>
        }
        <div class="mt-3">
          <app-button size="sm" leadingIcon="play" class="w-full" (clicked)="action('study')">
            Study Now
          </app-button>
        </div>
      </div>
    </app-surface>
  `,
})
export class DeckCard {
  readonly deck = input.required<Deck>();
  readonly dueCount = input(0);
  readonly totalCards = input(0);
  readonly lastStudied = input<string | null>(null);
  readonly actionTriggered = output<DeckAction>();
  readonly viewRequested = output<string>();

  protected readonly menuOpen = signal(false);

  protected readonly accentClass = computed(() => {
    const colors: Record<Deck['color'], string> = {
      'pastel-rose': 'bg-pastel-rose text-fg',
      'pastel-amber': 'bg-pastel-amber text-fg',
      'pastel-sky': 'bg-pastel-sky text-fg',
      'pastel-mint': 'bg-pastel-mint text-fg',
      'pastel-lavender': 'bg-pastel-lavender text-fg',
    };
    return colors[this.deck().color];
  });

  protected action(action: DeckAction): void {
    this.menuOpen.set(false);
    this.actionTriggered.emit(action);
  }

  protected viewDeck(): void {
    this.menuOpen.set(false);
    this.viewRequested.emit(this.deck().id);
  }
}

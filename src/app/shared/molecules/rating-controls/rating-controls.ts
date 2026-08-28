import { Component, ElementRef, effect, inject, input, output } from '@angular/core';
import type { Grade } from '../../../core/models/srs.model';
import { Button } from '../../atoms/button/button';
import type { ButtonVariant } from '../../atoms/button/button';

const RATING_ORDER: readonly Grade[] = ['again', 'hard', 'good', 'easy'];

const RATING_LABELS: Record<Grade, string> = {
  again: 'Again',
  hard: 'Hard',
  good: 'Good',
  easy: 'Easy',
};

const RATING_SHORTCUTS: Record<Grade, string> = { again: '1', hard: '2', good: '3', easy: '4' };

const RATING_VARIANTS: Record<Grade, ButtonVariant> = {
  again: 'danger',
  hard: 'secondary',
  good: 'primary',
  easy: 'secondary',
};

@Component({
  selector: 'app-rating-controls',
  imports: [Button],
  template: `
    <div role="group" aria-label="Rate your answer" class="grid grid-cols-2 gap-2 lg:grid-cols-4">
      @for (grade of RATING_ORDER; track grade) {
        <app-button
          [variant]="RATING_VARIANTS[grade]"
          size="lg"
          [disabled]="disabled()"
          [attr.data-rating]="grade"
          [id]="grade === 'good' ? 'rating-good' : null"
          [attr.aria-label]="RATING_LABELS[grade] + ' — shortcut key ' + RATING_SHORTCUTS[grade]"
          (clicked)="rated.emit(grade)"
        >
          {{ RATING_LABELS[grade] }}
          <span class="ml-1 hidden text-xs opacity-70 lg:inline" aria-hidden="true">
            {{ RATING_SHORTCUTS[grade] }}
          </span>
        </app-button>
      }
    </div>
  `,
})
export class RatingControls {
  readonly disabled = input(false);
  /**
   * Bumping this signal asks the component to focus the "Good" button
   * (the most common rating) — used for post-flip focus management.
   */
  readonly goodFocusTrigger = input(0);
  readonly rated = output<Grade>();

  private readonly host = inject(ElementRef<HTMLElement>);

  protected readonly RATING_ORDER = RATING_ORDER;
  protected readonly RATING_LABELS = RATING_LABELS;
  protected readonly RATING_SHORTCUTS = RATING_SHORTCUTS;
  protected readonly RATING_VARIANTS = RATING_VARIANTS;

  constructor() {
    effect(() => {
      if (this.goodFocusTrigger() > 0) {
        const goodButton = this.host.nativeElement.querySelector(
          'app-button[data-rating="good"] button',
        ) as HTMLButtonElement | null;
        goodButton?.focus();
      }
    });
  }
}

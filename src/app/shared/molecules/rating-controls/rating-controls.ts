import { Component, input, output } from '@angular/core';
import type { Grade } from '../../../core/models/srs.model';
import { Button } from '../../atoms/button/button';
import type { ButtonVariant } from '../../atoms/button/button';

const RATING_ORDER: readonly Grade[] = ['again', 'hard', 'good', 'easy'];

@Component({
  selector: 'app-rating-controls',
  imports: [Button],
  template: `
    <div role="group" aria-label="Rate your answer" class="grid grid-cols-2 gap-2 lg:grid-cols-4">
      @for (grade of RATING_ORDER; track grade) {
        <app-button
          [variant]="variantFor(grade)"
          size="lg"
          [disabled]="disabled()"
          [attr.aria-label]="labelFor(grade)"
          (clicked)="rated.emit(grade)"
        >
          {{ labelFor(grade) }}
          <span class="ml-1 hidden text-xs opacity-70 lg:inline" aria-hidden="true">
            {{ shortcutFor(grade) }}
          </span>
        </app-button>
      }
    </div>
  `,
})
export class RatingControls {
  readonly disabled = input(false);
  readonly rated = output<Grade>();

  protected readonly RATING_ORDER = RATING_ORDER;

  protected labelFor(grade: Grade): string {
    const labels: Record<Grade, string> = {
      again: 'Again',
      hard: 'Hard',
      good: 'Good',
      easy: 'Easy',
    };
    return labels[grade];
  }

  protected shortcutFor(grade: Grade): string {
    const shortcuts: Record<Grade, string> = { again: '1', hard: '2', good: '3', easy: '4' };
    return shortcuts[grade];
  }

  protected variantFor(grade: Grade): ButtonVariant {
    const variants: Record<Grade, ButtonVariant> = {
      again: 'danger',
      hard: 'secondary',
      good: 'primary',
      easy: 'secondary',
    };
    return variants[grade];
  }
}

import { Component, computed, input } from '@angular/core';

export type BadgeTone = 'neutral' | 'accent' | 'danger';

/** Compact count/label chip used in the top bar and dashboards. */
@Component({
  selector: 'app-badge',
  template: `
    <span [class]="classes()" [attr.aria-label]="ariaLabel()">
      <ng-content />
    </span>
  `,
})
export class Badge {
  readonly tone = input<BadgeTone>('neutral');
  readonly ariaLabel = input<string | null>(null);

  protected readonly classes = computed(() => {
    const base =
      'inline-flex min-h-[24px] items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums';
    const tones: Record<BadgeTone, string> = {
      neutral: 'bg-surface-muted text-fg-muted border border-border',
      accent: 'bg-accent text-accent-fg',
      danger: 'bg-rate-again text-white',
    };
    return [base, tones[this.tone()]].join(' ');
  });
}

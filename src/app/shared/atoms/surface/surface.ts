import { Component, computed, input } from '@angular/core';

export type SurfacePadding = 'none' | 'sm' | 'md' | 'lg';

/** Flat card shell using the semantic surface tokens. */
@Component({
  selector: 'app-surface',
  template: `
    <div
      [class]="classes()"
      [class.hover:border-accent/40]="interactive()"
      [class.hover:shadow-sm]="interactive()"
      [class.transition-colors]="interactive()"
    >
      <ng-content />
    </div>
  `,
})
export class Surface {
  readonly padding = input<SurfacePadding>('md');
  readonly interactive = input(false);

  protected readonly classes = computed(() => {
    const base = 'rounded-xl border border-border bg-surface';
    const paddings: Record<SurfacePadding, string> = {
      none: '',
      sm: 'p-3',
      md: 'p-4',
      lg: 'p-5',
    };
    return [base, paddings[this.padding()]].join(' ');
  });
}

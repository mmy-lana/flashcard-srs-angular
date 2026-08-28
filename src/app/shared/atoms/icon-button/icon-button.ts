import { Component, computed, input, output } from '@angular/core';
import { Icon } from '../icon/icon';
import type { IconName } from '../icon/icon';

export type IconButtonVariant = 'ghost' | 'secondary' | 'danger';

/**
 * Icon-only button. The accessible name is a REQUIRED input — an icon-only
 * control without an aria-label is an accessibility failure.
 */
@Component({
  selector: 'app-icon-button',
  imports: [Icon],
  template: `
    <button
      type="button"
      [attr.aria-label]="label()"
      [attr.aria-disabled]="disabled() ? 'true' : null"
      [disabled]="disabled()"
      (click)="clicked.emit($event)"
      [class]="classes()"
    >
      <app-icon [name]="icon()" [size]="iconSize()" />
    </button>
  `,
})
export class IconButton {
  readonly icon = input.required<IconName>();
  readonly label = input.required<string>();
  readonly variant = input<IconButtonVariant>('ghost');
  readonly disabled = input(false);
  readonly size = input<'sm' | 'md'>('md');
  readonly clicked = output<MouseEvent>();

  protected readonly classes = computed(() => {
    const base =
      'inline-flex shrink-0 touch-manipulation items-center justify-center rounded-lg transition-colors focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50';
    const variants: Record<IconButtonVariant, string> = {
      ghost: 'text-fg-muted hover:bg-surface-muted hover:text-fg',
      secondary: 'border border-border bg-surface-muted text-fg hover:bg-surface',
      danger: 'text-rate-again hover:bg-rate-again/10',
    };
    const sizes = {
      sm: 'h-11 w-11',
      md: 'min-h-[44px] min-w-[44px] p-2.5',
    };
    return [base, variants[this.variant()], sizes[this.size()]].join(' ');
  });

  protected readonly iconSize = computed(() => (this.size() === 'sm' ? 18 : 20));
}

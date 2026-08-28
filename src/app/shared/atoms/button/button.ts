import { Component, computed, input, output } from '@angular/core';
import { Icon } from '../icon/icon';
import type { IconName } from '../icon/icon';
import { Spinner } from '../spinner/spinner';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

@Component({
  selector: 'app-button',
  imports: [Icon, Spinner],
  template: `
    <button
      type="button"
      [attr.type]="type()"
      [disabled]="disabled() || loading()"
      [attr.aria-busy]="loading() ? 'true' : null"
      [attr.aria-label]="ariaLabel()"
      (click)="clicked.emit($event)"
      [class]="classes()"
    >
      @if (loading()) {
        <app-spinner [size]="spinnerSize()" />
      } @else if (leadingIcon()) {
        <app-icon [name]="leadingIcon()!" [size]="iconSize()" />
      }
      <ng-content />
    </button>
  `,
})
export class Button {
  readonly type = input<'button' | 'submit' | 'reset'>('button');
  readonly variant = input<ButtonVariant>('primary');
  readonly size = input<ButtonSize>('md');
  readonly disabled = input(false);
  readonly loading = input(false);
  readonly leadingIcon = input<IconName | null>(null);
  readonly ariaLabel = input<string | null>(null);
  readonly clicked = output<MouseEvent>();

  protected readonly classes = computed(() => {
    const base =
      'inline-flex select-none items-center justify-center gap-2 rounded-lg font-medium transition-colors touch-manipulation focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50';
    const variants: Record<ButtonVariant, string> = {
      primary: 'bg-accent text-accent-fg hover:bg-accent/90 active:bg-accent/80',
      secondary:
        'border border-border bg-surface-muted text-fg hover:bg-surface hover:border-fg-muted/40',
      ghost: 'text-fg-muted hover:bg-surface-muted hover:text-fg',
      danger: 'bg-rate-again text-white hover:bg-rate-again/90 active:bg-rate-again/80',
    };
    const sizes: Record<ButtonSize, string> = {
      sm: 'min-h-[44px] px-3 text-sm',
      md: 'min-h-[44px] px-4 text-sm',
      lg: 'min-h-[44px] px-5 text-base',
    };
    return [base, variants[this.variant()], sizes[this.size()]].join(' ');
  });

  protected readonly iconSize = computed(() => (this.size() === 'sm' ? 16 : 18));
  protected readonly spinnerSize = computed(() => (this.size() === 'sm' ? 16 : 20));
}

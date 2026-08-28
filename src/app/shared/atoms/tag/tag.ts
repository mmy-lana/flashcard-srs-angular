import { Component, computed, input, output } from '@angular/core';
import { Icon } from '../icon/icon';

export type TagColor = 'rose' | 'amber' | 'sky' | 'mint' | 'lavender';

/** Pastel category chip. The color set mirrors the deck pastels. */
@Component({
  selector: 'app-tag',
  imports: [Icon],
  template: `
    <span [class]="classes()">
      <ng-content />
      @if (removable()) {
        <button
          type="button"
          class="focus-visible:ring-accent relative -m-1 ml-0.5 inline-flex h-8 w-8 touch-manipulation items-center justify-center rounded-full focus-visible:ring-2 focus-visible:outline-none"
          [attr.aria-label]="removeLabel()"
          (click)="removed.emit()"
        >
          <app-icon name="close" [size]="14" />
        </button>
      }
    </span>
  `,
})
export class Tag {
  readonly color = input<TagColor>('sky');
  readonly removable = input(false);
  readonly removeLabel = input('Remove tag');
  readonly removed = output<void>();

  protected readonly classes = computed(() => {
    const base =
      'inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium text-fg border border-transparent';
    const colors: Record<TagColor, string> = {
      rose: 'bg-pastel-rose',
      amber: 'bg-pastel-amber',
      sky: 'bg-pastel-sky',
      mint: 'bg-pastel-mint',
      lavender: 'bg-pastel-lavender',
    };
    return [base, colors[this.color()]].join(' ');
  });
}

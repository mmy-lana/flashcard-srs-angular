import { Component, input } from '@angular/core';
import { Icon } from '../../atoms/icon/icon';
import type { IconName } from '../../atoms/icon/icon';

@Component({
  selector: 'app-empty-state',
  imports: [Icon],
  template: `
    <div class="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
      <span
        class="bg-surface-muted text-fg-muted flex h-12 w-12 items-center justify-center rounded-full"
      >
        <app-icon [name]="icon()" [size]="24" />
      </span>
      @switch (headingLevel()) {
        @case (1) {
          <h1 class="text-fg text-base font-semibold [text-wrap:balance]">{{ title() }}</h1>
        }
        @case (2) {
          <h2 class="text-fg text-base font-semibold [text-wrap:balance]">{{ title() }}</h2>
        }
        @default {
          <h3 class="text-fg text-base font-semibold [text-wrap:balance]">{{ title() }}</h3>
        }
      }
      @if (description()) {
        <p class="text-fg-muted max-w-sm text-sm">{{ description() }}</p>
      }
      <div class="mt-2">
        <ng-content />
      </div>
    </div>
  `,
})
export class EmptyState {
  readonly icon = input<IconName>('info');
  readonly title = input.required<string>();
  readonly description = input<string | null>(null);
  /** Heading level for the title so pages can fit it into their outline (h1–h3). */
  readonly headingLevel = input<1 | 2 | 3>(3);
}

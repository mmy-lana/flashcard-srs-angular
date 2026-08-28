import { Component, input } from '@angular/core';

/**
 * CSS-only tooltip shown on hover and keyboard focus of the trigger slot.
 */
@Component({
  selector: 'app-tooltip',
  template: `
    <span
      class="group relative inline-flex focus-visible:outline-none"
      tabindex="0"
      [attr.aria-describedby]="tipId()"
    >
      <ng-content />
      <span
        [id]="tipId()"
        role="tooltip"
        class="border-border bg-surface text-fg pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 w-max max-w-56 -translate-x-1/2 rounded-lg border px-2.5 py-1.5 text-xs opacity-0 shadow-sm transition-opacity duration-150 group-hover:opacity-100 group-focus:opacity-100 motion-reduce:transition-none"
      >
        {{ content() }}
      </span>
    </span>
  `,
})
export class Tooltip {
  readonly content = input.required<string>();
  protected readonly tipId = () => `tooltip-${Math.random().toString(36).slice(2, 9)}`;
}

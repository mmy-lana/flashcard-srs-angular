import { Component, input } from '@angular/core';

@Component({
  selector: 'app-spinner',
  template: `
    <svg
      [attr.width]="size()"
      [attr.height]="size()"
      viewBox="0 0 24 24"
      fill="none"
      class="animate-spin motion-reduce:animate-none"
      role="status"
      aria-live="polite"
    >
      <circle
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        stroke-opacity="0.25"
        stroke-width="4"
      ></circle>
      <path
        d="M22 12a10 10 0 0 0-10-10"
        stroke="currentColor"
        stroke-width="4"
        stroke-linecap="round"
      ></path>
    </svg>
    <span class="sr-only">Loading…</span>
  `,
  styles: `
    :host {
      display: inline-flex;
      color: currentColor;
      align-items: center;
    }
  `,
})
export class Spinner {
  readonly size = input(20);
}

import { Component, input } from '@angular/core';

@Component({
  selector: 'app-divider',
  template: `
    @if (orientation() === 'horizontal') {
      <hr class="border-border" />
    } @else {
      <div
        role="separator"
        aria-orientation="vertical"
        class="bg-border mx-2 h-auto w-px self-stretch"
      ></div>
    }
  `,
  styles: `
    :host {
      display: block;
    }
  `,
})
export class Divider {
  readonly orientation = input<'horizontal' | 'vertical'>('horizontal');
}

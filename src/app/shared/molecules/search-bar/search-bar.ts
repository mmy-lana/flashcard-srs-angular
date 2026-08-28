import { Component, input, model } from '@angular/core';
import { Icon } from '../../atoms/icon/icon';

/**
 * Search input. Sticky below the top bar on mobile, inline in the top bar
 * on desktop (max-width 320px via the consumer).
 */
@Component({
  selector: 'app-search-bar',
  imports: [Icon],
  template: `
    <div class="relative w-full">
      <span class="text-fg-muted pointer-events-none absolute inset-y-0 left-3 flex items-center">
        <app-icon name="search" [size]="18" />
      </span>
      <input
        type="search"
        name="search"
        [value]="query()"
        [placeholder]="placeholder()"
        [attr.aria-label]="ariaLabel()"
        autocomplete="off"
        spellcheck="false"
        enterkeyhint="search"
        (input)="onInput($event)"
        class="border-border bg-surface text-fg placeholder:text-fg-muted/60 focus:border-accent focus-visible:ring-accent h-11 w-full touch-manipulation rounded-lg border py-2 pr-3 pl-10 text-sm focus-visible:ring-2 focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden"
      />
    </div>
  `,
})
export class SearchBar {
  readonly query = model<string>('');
  readonly placeholder = input('Search…');
  readonly ariaLabel = input('Search');
  readonly id = input('search');

  protected onInput(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }
}

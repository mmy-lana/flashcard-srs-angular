import { Component, effect, input, model, output } from '@angular/core';
import { FocusTrapDirective } from '../focus-trap/focus-trap.directive';
import { IconButton } from '../icon-button/icon-button';

/**
 * Slide-in panel (left side by default) used for the mobile navigation.
 * Backdrop click and Esc close it; focus is trapped; body scroll is locked.
 */
@Component({
  selector: 'app-drawer',
  imports: [FocusTrapDirective, IconButton],
  template: `
    @if (open()) {
      <div class="fixed inset-0 z-50">
        <div
          class="absolute inset-0 bg-black/40"
          tabindex="-1"
          (click)="close()"
          (keydown.escape)="close()"
          data-testid="drawer-backdrop"
        ></div>
        <div
          role="dialog"
          aria-modal="true"
          [attr.aria-label]="label()"
          appFocusTrap
          (keydown)="onKeydown($event)"
          [class]="panelClasses()"
          class="border-border bg-surface absolute top-0 flex h-full w-64 max-w-[85vw] flex-col overscroll-contain shadow-lg focus-visible:outline-none"
        >
          <header class="border-border flex items-center justify-between gap-2 border-b px-4 py-3">
            <h2 id="drawer-title" class="text-fg text-base font-semibold">{{ label() }}</h2>
            <app-icon-button icon="close" label="Close menu" variant="ghost" (clicked)="close()" />
          </header>
          <nav class="flex-1 overflow-y-auto overscroll-contain p-2">
            <ng-content />
          </nav>
        </div>
      </div>
    }
  `,
})
export class Drawer {
  readonly open = model(false);
  readonly label = input.required<string>();
  readonly side = input<'left' | 'right'>('left');
  readonly dismissed = output<void>();

  protected readonly panelClasses = () =>
    this.side() === 'left' ? 'left-0 border-r' : 'right-0 border-l';

  constructor() {
    effect(() => {
      if (this.open()) {
        document.body.style.overflow = 'hidden';
      } else {
        document.body.style.overflow = '';
      }
    });
  }

  protected close(): void {
    this.open.set(false);
    this.dismissed.emit();
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.stopPropagation();
      this.close();
    }
  }
}

import { Component, effect, input, model, output } from '@angular/core';
import { IconButton } from '../icon-button/icon-button';
import { FocusTrapDirective } from '../focus-trap/focus-trap.directive';

/**
 * Dialog overlay. On mobile (<640px) it becomes a bottom sheet; from `sm`
 * upward it is a centered dialog (max-width 480px). Focus is trapped, the
 * body scroll is locked, Esc closes it, and focus returns to the trigger.
 */
@Component({
  selector: 'app-modal',
  imports: [IconButton, FocusTrapDirective],
  template: `
    @if (open()) {
      <div class="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
        <div
          class="absolute inset-0 bg-black/40"
          tabindex="-1"
          (click)="close()"
          (keydown.escape)="close()"
          data-testid="modal-backdrop"
        ></div>
        <div
          role="dialog"
          aria-modal="true"
          [attr.aria-label]="label()"
          appFocusTrap
          (keydown)="onKeydown($event)"
          class="border-border bg-surface relative flex max-h-[92dvh] w-full flex-col overflow-y-auto overscroll-contain rounded-t-2xl border shadow-lg focus-visible:outline-none sm:max-w-md sm:rounded-xl"
        >
          <header class="border-border flex items-center justify-between gap-2 border-b px-4 py-3">
            <h2 id="modal-title" class="text-fg text-base font-semibold">{{ label() }}</h2>
            <app-icon-button
              icon="close"
              label="Close dialog"
              variant="ghost"
              (clicked)="close()"
            />
          </header>
          <div class="p-4">
            <ng-content />
          </div>
        </div>
      </div>
    }
  `,
})
export class Modal {
  readonly open = model(false);
  readonly label = input.required<string>();
  readonly dismissed = output<void>();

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

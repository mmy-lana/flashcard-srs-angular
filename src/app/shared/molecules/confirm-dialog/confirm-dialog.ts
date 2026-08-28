import { Component, input, model, output } from '@angular/core';
import { Button } from '../../atoms/button/button';
import { Modal } from '../../atoms/modal/modal';

@Component({
  selector: 'app-confirm-dialog',
  imports: [Modal, Button],
  template: `
    <app-modal [(open)]="open" [label]="title()" (dismissed)="open.set(false)">
      <p class="text-fg-muted text-sm [text-wrap:balance]">{{ message() }}</p>
      <div class="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <app-button variant="secondary" (clicked)="cancel()">
          {{ cancelLabel() }}
        </app-button>
        <app-button [variant]="danger() ? 'danger' : 'primary'" (clicked)="confirm()">
          {{ confirmLabel() }}
        </app-button>
      </div>
    </app-modal>
  `,
})
export class ConfirmDialog {
  readonly open = model(false);
  readonly title = input.required<string>();
  readonly message = input.required<string>();
  readonly confirmLabel = input('Confirm');
  readonly cancelLabel = input('Cancel');
  readonly danger = input(false);
  readonly confirmed = output<void>();
  readonly cancelled = output<void>();

  protected confirm(): void {
    this.open.set(false);
    this.confirmed.emit();
  }

  protected cancel(): void {
    this.open.set(false);
    this.cancelled.emit();
  }
}

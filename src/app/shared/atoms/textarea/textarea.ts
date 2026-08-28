import { Component, computed, input, model } from '@angular/core';

@Component({
  selector: 'app-textarea',
  template: `
    <div class="w-full">
      @if (label()) {
        <label [for]="resolvedId()" class="text-fg mb-1 block text-sm font-medium">{{
          label()
        }}</label>
      }
      <textarea
        [id]="resolvedId()"
        [name]="name() || null"
        [value]="value()"
        [placeholder]="placeholder()"
        [disabled]="disabled()"
        [required]="required()"
        [rows]="rows()"
        [attr.aria-label]="ariaLabel()"
        [attr.aria-invalid]="invalid() ? 'true' : null"
        [attr.aria-describedby]="describedBy()"
        (input)="onInput($event)"
        class="border-border bg-surface text-fg placeholder:text-fg-muted/60 focus:border-accent focus-visible:ring-accent w-full touch-manipulation rounded-lg border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
        [class.border-rate-again]="invalid()"
      ></textarea>
      @if (hint()) {
        <p [id]="hintId()" class="text-fg-muted mt-1 text-xs">{{ hint() }}</p>
      }
      @if (invalid() && error()) {
        <p [id]="errorId()" class="text-rate-again mt-1 text-xs">{{ error() }}</p>
      }
    </div>
  `,
})
export class Textarea {
  readonly id = input<string>('');
  readonly name = input<string>('');
  readonly label = input<string | null>(null);
  readonly ariaLabel = input<string | null>(null);
  readonly value = model<string>('');
  readonly placeholder = input<string>('');
  readonly hint = input<string | null>(null);
  readonly error = input<string | null>(null);
  readonly invalid = input(false);
  readonly disabled = input(false);
  readonly required = input(false);
  readonly rows = input(6);

  protected readonly resolvedId = computed(
    () => this.id() || `textarea-${Math.random().toString(36).slice(2, 9)}`,
  );
  protected readonly hintId = computed(() => (this.hint() ? `${this.resolvedId()}-hint` : null));
  protected readonly errorId = computed(() =>
    this.invalid() && this.error() ? `${this.resolvedId()}-error` : null,
  );
  protected readonly describedBy = computed(
    () => [this.hintId(), this.errorId()].filter(Boolean).join(' ') || null,
  );

  protected onInput(event: Event): void {
    this.value.set((event.target as HTMLTextAreaElement).value);
  }
}

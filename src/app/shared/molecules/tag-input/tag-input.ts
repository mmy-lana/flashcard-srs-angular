import { Component, computed, input, model, output, signal } from '@angular/core';
import { Tag } from '../../atoms/tag/tag';
import type { TagColor } from '../../atoms/tag/tag';

/**
 * Chip-style tag input. Enter or comma adds a tag; Backspace on an empty
 * input removes the last tag. The list is exposed as a two-way model.
 */
@Component({
  selector: 'app-tag-input',
  imports: [Tag],
  template: `
    <div>
      @if (label()) {
        <span [id]="labelId()" class="text-fg mb-1 block text-sm font-medium">{{ label() }}</span>
      }
      <div
        class="border-border bg-surface focus-within:border-accent focus-within:ring-accent flex min-h-11 flex-wrap items-center gap-1.5 rounded-lg border p-2 focus-within:ring-2"
        [class.border-rate-again]="invalid()"
      >
        @for (tag of tags(); track tag) {
          <app-tag
            [color]="tagColor()"
            [removable]="true"
            [removeLabel]="'Remove tag ' + tag"
            (removed)="remove(tag)"
          >
            {{ tag }}
          </app-tag>
        }
        <input
          type="text"
          [value]="draft()"
          [attr.aria-label]="ariaLabel()"
          [attr.aria-describedby]="label() ? labelId() : null"
          autocomplete="off"
          (input)="onDraftInput($event)"
          (keydown)="onKeydown($event)"
          class="text-fg placeholder:text-fg-muted/60 h-7 min-w-24 flex-1 touch-manipulation bg-transparent text-sm focus:outline-none"
          [placeholder]="placeholder()"
        />
      </div>
      @if (hint()) {
        <p class="text-fg-muted mt-1 text-xs">{{ hint() }}</p>
      }
    </div>
  `,
})
export class TagInput {
  readonly tags = model<string[]>([]);
  readonly label = input<string | null>(null);
  readonly ariaLabel = input('Add a tag');
  readonly placeholder = input('Type and press Enter…');
  readonly hint = input<string | null>(null);
  readonly invalid = input(false);
  readonly tagColor = input<TagColor>('lavender');
  readonly tagAdded = output<string>();

  protected readonly draft = signal('');
  protected readonly labelId = computed(
    () => `tag-input-${Math.random().toString(36).slice(2, 9)}`,
  );

  protected onDraftInput(event: Event): void {
    this.draft.set((event.target as HTMLInputElement).value);
  }

  protected onKeydown(event: KeyboardEvent): void {
    const input = event.target as HTMLInputElement;
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      this.commitDraft();
    } else if (event.key === 'Backspace' && input.value === '') {
      const current = this.tags();
      if (current.length > 0) {
        this.tags.set(current.slice(0, -1));
      }
    }
  }

  private commitDraft(): void {
    const value = this.draft().trim().replace(/,+$/, '');
    if (value.length === 0) {
      return;
    }
    if (!this.tags().includes(value)) {
      this.tags.set([...this.tags(), value]);
      this.tagAdded.emit(value);
    }
    this.draft.set('');
  }

  protected remove(tag: string): void {
    this.tags.set(this.tags().filter((t) => t !== tag));
  }
}

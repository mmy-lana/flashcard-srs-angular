import { Component, effect, input, output, signal } from '@angular/core';
import type { DeckColor, DeckInput } from '../../../core/models/deck.model';
import { DECK_COLORS } from '../../../core/models/deck.model';
import { Button } from '../../atoms/button/button';
import { Input } from '../../atoms/input/input';
import { Textarea } from '../../atoms/textarea/textarea';
import { TagInput } from '../../molecules/tag-input/tag-input';

@Component({
  selector: 'app-deck-form',
  imports: [Button, Input, Textarea, TagInput],
  template: `
    <form (ngSubmit)="submit()" novalidate>
      <div class="flex flex-col gap-4">
        <app-input
          label="Deck name"
          [value]="name()"
          (valueChange)="name.set($event)"
          placeholder="e.g. Spanish Basics…"
          [invalid]="submitted() && name().trim().length === 0"
          [error]="'The deck name is required.'"
        />
        <app-textarea
          label="Description"
          [value]="description()"
          (valueChange)="description.set($event)"
          placeholder="What is this deck about? (optional)"
          [rows]="3"
        />
        <app-tag-input label="Tags" [tags]="tags()" (tagsChange)="tags.set($event)" />

        <fieldset>
          <legend class="text-fg mb-1 block text-sm font-medium">Color</legend>
          <div class="flex flex-wrap gap-2" role="radiogroup" aria-label="Deck color">
            @for (swatch of DECK_COLORS; track swatch) {
              <button
                type="button"
                role="radio"
                [attr.aria-checked]="color() === swatch"
                [attr.aria-label]="'Use ' + colorLabel(swatch)"
                (click)="color.set(swatch)"
                [class]="swatchClass(swatch)"
              ></button>
            }
          </div>
        </fieldset>

        <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <app-button variant="secondary" (clicked)="cancelled.emit()">Cancel</app-button>
          <app-button type="submit" leadingIcon="check">{{ submitLabel() }}</app-button>
        </div>
      </div>
    </form>
  `,
})
export class DeckForm {
  readonly submitLabel = input('Save Deck');
  readonly initial = input<DeckInput | null>(null);
  readonly saved = output<DeckInput>();
  readonly cancelled = output<void>();

  protected readonly name = signal('');
  protected readonly description = signal('');
  protected readonly tags = signal<string[]>([]);
  protected readonly color = signal<DeckColor>('pastel-sky');
  protected readonly submitted = signal(false);
  protected readonly DECK_COLORS = DECK_COLORS;

  constructor() {
    effect(() => {
      const initial = this.initial();
      this.name.set(initial?.name ?? '');
      this.description.set(initial?.description ?? '');
      this.tags.set(initial ? [...initial.tags] : []);
      this.color.set(initial?.color ?? 'pastel-sky');
    });
  }

  protected colorLabel(color: DeckColor): string {
    const labels: Record<DeckColor, string> = {
      'pastel-rose': 'rose',
      'pastel-amber': 'amber',
      'pastel-sky': 'sky',
      'pastel-mint': 'mint',
      'pastel-lavender': 'lavender',
    };
    return labels[color];
  }

  protected swatchClass(color: DeckColor): string {
    const base =
      'h-11 w-11 touch-manipulation rounded-lg border-2 focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none';
    const active = this.color() === color ? 'border-accent' : 'border-transparent';
    const colors: Record<DeckColor, string> = {
      'pastel-rose': 'bg-pastel-rose',
      'pastel-amber': 'bg-pastel-amber',
      'pastel-sky': 'bg-pastel-sky',
      'pastel-mint': 'bg-pastel-mint',
      'pastel-lavender': 'bg-pastel-lavender',
    };
    return `${base} ${active} ${colors[color]}`;
  }

  protected submit(): void {
    this.submitted.set(true);
    if (this.name().trim().length === 0) {
      return;
    }
    this.saved.emit({
      name: this.name().trim(),
      description: this.description().trim(),
      color: this.color(),
      tags: this.tags(),
    });
  }
}

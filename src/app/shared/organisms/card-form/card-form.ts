import { Component, effect, input, output, signal } from '@angular/core';
import { Button } from '../../atoms/button/button';
import { Textarea } from '../../atoms/textarea/textarea';
import { MarkdownRenderer } from '../../molecules/markdown-renderer/markdown-renderer';
import { TagInput } from '../../molecules/tag-input/tag-input';

export interface CardFormValue {
  front: string;
  back: string;
  tags: string[];
}

@Component({
  selector: 'app-card-form',
  imports: [Button, Textarea, MarkdownRenderer, TagInput],
  template: `
    <form (ngSubmit)="submit()" novalidate>
      <div class="flex flex-col gap-4">
        <div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div>
            <app-textarea
              label="Question (front)"
              [value]="front()"
              (valueChange)="front.set($event)"
              placeholder="Type the question or prompt…"
              [rows]="8"
              [invalid]="submitted() && front().trim().length === 0"
              [error]="'The question is required.'"
            />
          </div>
          <div>
            <span class="text-fg mb-1 block text-sm font-medium">Preview</span>
            <div class="border-border bg-surface-muted min-h-[176px] rounded-lg border p-3">
              <app-markdown-renderer [content]="front()" />
            </div>
          </div>
        </div>

        <div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div>
            <app-textarea
              label="Answer (back)"
              [value]="back()"
              (valueChange)="back.set($event)"
              placeholder="Type the answer…"
              [rows]="8"
              [invalid]="submitted() && back().trim().length === 0"
              [error]="'The answer is required.'"
            />
          </div>
          <div>
            <span class="text-fg mb-1 block text-sm font-medium">Preview</span>
            <div class="border-border bg-surface-muted min-h-[176px] rounded-lg border p-3">
              <app-markdown-renderer [content]="back()" />
            </div>
          </div>
        </div>

        <app-tag-input
          label="Tags"
          [tags]="tags()"
          (tagsChange)="tags.set($event)"
          hint="Markdown is supported on both sides. Code blocks are highlighted."
        />

        <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <app-button variant="secondary" (clicked)="cancelled.emit()">Cancel</app-button>
          <app-button type="submit" leadingIcon="check">{{ submitLabel() }}</app-button>
        </div>
      </div>
    </form>
  `,
})
export class CardForm {
  readonly submitLabel = input('Save Card');
  readonly initialFront = input('');
  readonly initialBack = input('');
  readonly initialTags = input<string[]>([]);
  readonly saved = output<CardFormValue>();
  readonly cancelled = output<void>();

  protected readonly front = signal('');
  protected readonly back = signal('');
  protected readonly tags = signal<string[]>([]);
  protected readonly submitted = signal(false);

  constructor() {
    // Sync from inputs when the form opens in a different mode (new vs edit).
    effect(() => {
      this.front.set(this.initialFront());
      this.back.set(this.initialBack());
      this.tags.set([...this.initialTags()]);
    });
  }

  protected submit(): void {
    this.submitted.set(true);
    if (this.front().trim().length === 0 || this.back().trim().length === 0) {
      return;
    }
    this.saved.emit({ front: this.front().trim(), back: this.back().trim(), tags: this.tags() });
  }
}

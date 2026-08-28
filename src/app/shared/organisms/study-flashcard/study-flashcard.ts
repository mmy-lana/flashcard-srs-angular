import { Component, input, output } from '@angular/core';
import { MarkdownRenderer } from '../../molecules/markdown-renderer/markdown-renderer';

/**
 * 3D flip flashcard (PLAN.md §11). Only `transform` is animated; the
 * reduced-motion path collapses the rotation to an instant content swap via
 * the global stylesheet. The card is keyboard-operable and announces the
 * current side through aria-live.
 */
@Component({
  selector: 'app-study-flashcard',
  imports: [MarkdownRenderer],
  template: `
    <div class="flip-scene relative h-full w-full" [class.is-flipped]="revealed()">
      <div
        class="flip-card h-full w-full"
        [class.is-flipped]="revealed()"
        role="button"
        tabindex="0"
        [attr.aria-label]="
          revealed()
            ? 'Answer revealed — use 1/2/3/4 to rate'
            : 'Flashcard — press Space to reveal the answer'
        "
        (click)="revealRequested.emit()"
        (keydown.enter)="revealRequested.emit()"
        (keydown.space)="onSpace($event)"
      >
        <div
          class="flip-face flip-front border-border bg-surface overflow-y-auto overscroll-contain rounded-xl border p-5 sm:p-8"
          [attr.aria-hidden]="revealed() ? 'true' : null"
        >
          <span class="text-fg-muted text-xs font-medium tracking-wide uppercase">Question</span>
          <div class="mt-3 flex-1">
            <app-markdown-renderer [content]="front()" />
          </div>
        </div>
        <div
          class="flip-face flip-back border-border bg-surface overflow-y-auto overscroll-contain rounded-xl border p-5 sm:p-8"
          [attr.aria-hidden]="revealed() ? null : 'true'"
        >
          <span class="text-accent text-xs font-medium tracking-wide uppercase">Answer</span>
          <div class="mt-3 flex-1">
            <app-markdown-renderer [content]="back()" />
          </div>
        </div>
      </div>
    </div>
    <p class="sr-only" aria-live="polite">{{ revealed() ? 'Answer' : 'Question' }}</p>
  `,
  styles: `
    :host {
      display: block;
      height: 100%;
    }
    .flip-scene {
      perspective: 1200px;
    }
    .flip-card {
      position: relative;
      width: 100%;
      height: 100%;
      transform-style: preserve-3d;
      transform-origin: center;
      transition: transform 600ms cubic-bezier(0.4, 0, 0.2, 1);
    }
    .flip-card.is-flipped {
      transform: rotateY(180deg);
    }
    .flip-face {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      backface-visibility: hidden;
      -webkit-backface-visibility: hidden;
    }
    .flip-back {
      transform: rotateY(180deg);
    }
  `,
})
export class StudyFlashcard {
  readonly front = input.required<string>();
  readonly back = input.required<string>();
  readonly revealed = input(false);
  readonly revealRequested = output<void>();

  protected onSpace(event: Event): void {
    event.preventDefault();
    this.revealRequested.emit();
  }
}

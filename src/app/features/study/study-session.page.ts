import { Component, HostListener, computed, effect, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Button } from '../../shared/atoms/button/button';
import { IconButton } from '../../shared/atoms/icon-button/icon-button';
import { ProgressBar } from '../../shared/atoms/progress-bar/progress-bar';
import { ConfirmDialog } from '../../shared/molecules/confirm-dialog/confirm-dialog';
import { EmptyState } from '../../shared/molecules/empty-state/empty-state';
import { RatingControls } from '../../shared/molecules/rating-controls/rating-controls';
import { ShortcutHelp } from '../../shared/molecules/shortcut-help/shortcut-help';
import { SessionSummary } from '../../shared/organisms/session-summary/session-summary';
import { StudyFlashcard } from '../../shared/organisms/study-flashcard/study-flashcard';
import type { SessionLog } from '../../core/models/session.model';
import type { Grade } from '../../core/models/srs.model';
import { CardStore } from '../../core/store/card.store';
import { SessionStore } from '../../core/store/session.store';
import { SettingsStore } from '../../core/store/settings.store';

const GRADE_BY_KEY: Record<string, Grade> = {
  '1': 'again',
  '2': 'hard',
  '3': 'good',
  '4': 'easy',
};

/**
 * Full-bleed study session (renders outside the app shell). Owns the
 * keyboard map, focus management, and the exit-with-confirm flow.
 */
@Component({
  selector: 'app-study-session-page',
  imports: [
    StudyFlashcard,
    RatingControls,
    ProgressBar,
    SessionSummary,
    Button,
    IconButton,
    ConfirmDialog,
    ShortcutHelp,
    EmptyState,
  ],
  template: `
    <h1 class="sr-only">Study session</h1>
    @if (sessionStore.state().status === 'done') {
      <div class="bg-surface flex min-h-dvh items-center justify-center p-4">
        <app-session-summary
          [log]="pendingLog()"
          (studyAgain)="startSession()"
          (backToDeck)="goBack()"
        />
      </div>
    } @else if (sessionStore.state().status === 'active') {
      <div class="bg-surface flex min-h-dvh flex-col">
        <header class="border-border bg-surface sticky top-0 z-30 border-b px-4 py-2">
          <div class="mx-auto flex w-full max-w-3xl items-center gap-3">
            <app-icon-button icon="close" label="Exit study session" (clicked)="requestExit()" />
            <div class="min-w-0 flex-1">
              <app-progress-bar
                [value]="sessionStore.progress()"
                [max]="1"
                [label]="progressLabel()"
              />
            </div>
            <span class="text-fg-muted text-xs tabular-nums">{{ progressPercent() }}%</span>
            <app-icon-button
              icon="undo"
              label="Undo last rating"
              [disabled]="!sessionStore.canUndo()"
              (clicked)="undo()"
            />
            <app-icon-button
              icon="help"
              label="Keyboard shortcuts"
              (clicked)="helpOpen.set(true)"
            />
          </div>
        </header>

        <main class="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-4 py-4">
          @if (currentCard(); as card) {
            <div class="h-[52dvh] lg:h-[50vh]">
              <app-study-flashcard
                [front]="card.front"
                [back]="card.back"
                [revealed]="sessionStore.isFlipped()"
                (revealRequested)="reveal()"
              />
            </div>
            <app-rating-controls [disabled]="!sessionStore.isFlipped()" (rated)="rate($event)" />
            <p class="text-fg-muted text-center text-xs">
              Space reveals the answer · 1–4 rate · N skip · Esc exit
            </p>
          }
        </main>
      </div>
    } @else {
      <div class="bg-surface flex min-h-dvh items-center justify-center p-4">
        <app-empty-state
          icon="check"
          title="Nothing due right now"
          description="There are no cards waiting to be reviewed in this deck."
          [headingLevel]="2"
        >
          <app-button leadingIcon="arrow-left" variant="secondary" (clicked)="goBack()">
            Back to Deck
          </app-button>
        </app-empty-state>
      </div>
    }

    <app-confirm-dialog
      [open]="exitConfirm()"
      title="End This Session?"
      message="Reviewed cards are saved, but your place in this session will be lost."
      confirmLabel="End Session"
      cancelLabel="Keep Studying"
      [danger]="true"
      (confirmed)="exitSession()"
      (cancelled)="exitConfirm.set(false)"
    />

    <app-shortcut-help [open]="helpOpen()" (dismissed)="helpOpen.set(false)" />
  `,
  styles: `
    :host {
      display: block;
      min-height: 100dvh;
    }
  `,
})
export class StudySessionPage {
  protected readonly sessionStore = inject(SessionStore);
  private readonly settingsStore = inject(SettingsStore);
  private readonly cardStore = inject(CardStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly deckId = signal<string | null>(null);
  protected readonly exitConfirm = signal(false);
  protected readonly helpOpen = signal(false);

  protected readonly currentCard = this.sessionStore.current;
  protected readonly progressLabel = () =>
    `${Math.round(this.sessionStore.progress() * 100)}% complete`;
  protected readonly progressPercent = () => Math.round(this.sessionStore.progress() * 100);

  protected readonly pendingLog = computed<SessionLog>(() => {
    const state = this.sessionStore.state();
    return {
      id: 'pending',
      deckId: state.deckId,
      startedAt: state.startedAt ?? new Date().toISOString(),
      endedAt: new Date().toISOString(),
      reviews: [...state.reviews],
      cardsDue: state.cardsDue,
      cardsDone: state.reviews.length,
    };
  });

  constructor() {
    this.route.paramMap.subscribe((params) => {
      this.deckId.set(params.get('id'));
      this.startSession();
    });

    // On done: focus the summary's primary action.
    effect(() => {
      if (this.sessionStore.state().status === 'done') {
        document.getElementById('summary-study-again')?.focus();
      }
    });
  }

  protected startSession(): void {
    if (this.sessionStore.state().status === 'done') this.sessionStore.finish();
    const deckId = this.deckId();
    // Practice mode: when a specific deck has nothing due but does have cards,
    // study ALL of its cards (ignoring due dates / newPerDay). This also makes
    // "Study Again" re-run the full deck after a practice session future-dates
    // every card, instead of locking the user out.
    const forceAllCards =
      deckId !== null &&
      this.cardStore.getDueCountForDeck(deckId) === 0 &&
      this.cardStore.getCardsByDeck(deckId).length > 0;
    this.sessionStore.start(deckId, new Date(), forceAllCards);
    if (this.sessionStore.state().status === 'active') {
      // Focus the flashcard when the session begins.
      requestAnimationFrame(() => {
        (document.querySelector('app-study-flashcard .flip-card') as HTMLElement | null)?.focus();
      });
    }
  }

  protected reveal(): void {
    this.sessionStore.reveal();
    // Move focus to the most common rating (Good) once Angular has re-rendered
    // and re-enabled the rating buttons. `#rating-good` is on the <app-button>
    // host; drill into the native <button> it wraps (the host itself is not
    // focusable). rAF runs after the zone microtask flush, so [disabled] has
    // updated to false before we focus.
    requestAnimationFrame(() => {
      document.querySelector<HTMLButtonElement>('#rating-good button')?.focus();
    });
  }

  protected rate(grade: Grade): void {
    this.sessionStore.rate(grade, new Date());
  }

  protected skip(): void {
    this.sessionStore.next();
  }

  protected undo(): void {
    if (this.sessionStore.undo()) {
      requestAnimationFrame(() => {
        (document.querySelector('app-study-flashcard .flip-card') as HTMLElement | null)?.focus();
      });
    }
  }

  protected requestExit(): void {
    if (this.sessionStore.state().status === 'active') {
      this.exitConfirm.set(true);
    }
  }

  protected exitSession(): void {
    this.sessionStore.abort();
    this.exitConfirm.set(false);
    this.goBack();
  }

  protected goBack(): void {
    if (this.sessionStore.state().status === 'done') this.sessionStore.finish();
    const deckId = this.deckId();
    if (deckId) {
      this.router.navigate([`/decks/${deckId}`]);
    } else {
      this.router.navigate(['/decks']);
    }
  }

  protected toggleTheme(): void {
    const next = this.settingsStore.resolvedTheme() === 'dark' ? 'light' : 'dark';
    this.settingsStore.setTheme(next);
  }

  @HostListener('document:keydown', ['$event'])
  onDocumentKeydown(event: KeyboardEvent): void {
    if (!this.settingsStore.settings().keyboardShortcuts) {
      return;
    }
    const target = event.target as HTMLElement | null;
    const inInput = target !== null && target.matches('input, textarea, [contenteditable]');
    const status = this.sessionStore.state().status;

    if (event.key === 'Escape') {
      this.requestExit();
      return;
    }
    if (inInput) {
      return;
    }

    if ((event.key === 'z' || event.key === 'Z') && (status === 'active' || status === 'done')) {
      if (event.ctrlKey || event.metaKey) event.preventDefault();
      this.undo();
      return;
    }

    if ((event.key === ' ' || event.key === 'Enter') && status === 'active') {
      if (!this.sessionStore.isFlipped()) {
        event.preventDefault();
        this.reveal();
      }
      return;
    }

    const grade = GRADE_BY_KEY[event.key];
    if (grade && status === 'active' && this.sessionStore.isFlipped()) {
      this.rate(grade);
      return;
    }

    if ((event.key === 'n' || event.key === 'N') && status === 'active') {
      this.skip();
      return;
    }

    if ((event.key === 'b' || event.key === 'B') && status === 'done') {
      this.goBack();
      return;
    }

    if (event.key === 'd' || event.key === 'D') {
      this.toggleTheme();
      return;
    }

    if (event.key === '?') {
      this.helpOpen.set(!this.helpOpen());
    }
  }
}

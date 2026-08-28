import { Component, computed, input, output } from '@angular/core';
import type { SessionLog } from '../../../core/models/session.model';
import { Button } from '../../atoms/button/button';
import { StatTile } from '../../molecules/stat-tile/stat-tile';
import { Surface } from '../../atoms/surface/surface';

@Component({
  selector: 'app-session-summary',
  imports: [Surface, StatTile, Button],
  template: `
    <app-surface [padding]="'lg'" class="mx-auto w-full max-w-lg">
      <h2 class="text-fg text-lg font-semibold [text-wrap:balance]">Session complete</h2>
      <p class="text-fg-muted mt-1 text-sm">Here is how your study session went.</p>

      <div class="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <app-stat-tile icon="check" label="Reviewed" [value]="reviewed()" />
        <app-stat-tile icon="play" label="Correct" [value]="correct()" />
        <app-stat-tile icon="alert" label="Again" [value]="againCount()" />
        <app-stat-tile icon="clock" label="Time" [value]="durationLabel()" />
      </div>

      <div class="mt-5 flex flex-col gap-2 sm:flex-row">
        <app-button
          id="summary-study-again"
          leadingIcon="play"
          class="flex-1"
          (clicked)="studyAgain.emit()"
          >Study again</app-button
        >
        <app-button
          variant="secondary"
          leadingIcon="arrow-left"
          class="flex-1"
          (clicked)="backToDeck.emit()"
        >
          Back to deck
        </app-button>
      </div>
    </app-surface>
  `,
})
export class SessionSummary {
  readonly log = input.required<SessionLog>();
  readonly studyAgain = output<void>();
  readonly backToDeck = output<void>();

  protected readonly reviewed = computed(() => this.log().cardsDone);
  protected readonly correct = computed(
    () => this.log().reviews.filter((r) => r.grade !== 'again').length,
  );
  protected readonly againCount = computed(
    () => this.log().reviews.filter((r) => r.grade === 'again').length,
  );
  protected readonly durationLabel = computed(() => {
    const log = this.log();
    const start = new Date(log.startedAt).getTime();
    const end = log.endedAt ? new Date(log.endedAt).getTime() : Date.now();
    const minutes = Math.max(1, Math.round((end - start) / 60000));
    return `${minutes} min`;
  });
}

import { Component, inject, input, output } from '@angular/core';
import { IconButton } from '../../atoms/icon-button/icon-button';
import { Badge } from '../../atoms/badge/badge';
import { Icon } from '../../atoms/icon/icon';
import { CardStore } from '../../../core/store/card.store';
import { SettingsStore } from '../../../core/store/settings.store';
import { StreakStore } from '../../../core/store/streak.store';

@Component({
  selector: 'app-top-bar',
  imports: [IconButton, Badge, Icon],
  template: `
    <header
      class="border-border bg-surface sticky top-0 z-30 flex min-h-[56px] items-center gap-2 border-b px-4 py-2 sm:px-6"
    >
      <app-icon-button
        icon="menu"
        label="Open navigation menu"
        (clicked)="menuClick.emit()"
        class="lg:hidden"
      />

      <a
        routerLink="/dashboard"
        class="focus-visible:ring-accent flex min-w-0 items-center gap-2 rounded-lg focus-visible:ring-2 focus-visible:outline-none"
      >
        <span
          class="bg-accent text-accent-fg flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
        >
          <app-icon name="deck" [size]="18" />
        </span>
        <span class="text-fg hidden truncate text-sm font-bold sm:inline">Flashcard SRS</span>
      </a>

      <div class="ml-auto flex items-center gap-1.5 sm:gap-2">
        <app-badge tone="accent" [ariaLabel]="'Streak: ' + streak().current + ' day(s)'">
          <app-icon name="fire" [size]="14" aria-hidden="true" />
          <span class="tabular-nums">{{ streak().current }}</span>
        </app-badge>
        <app-badge tone="neutral" [ariaLabel]="dueLabel()">
          <app-icon name="calendar" [size]="14" />
          <span class="tabular-nums">{{ dueToday() }}</span>
          <span class="hidden sm:inline">due today</span>
        </app-badge>
        <app-icon-button
          [icon]="isDark() ? 'sun' : 'moon'"
          [label]="isDark() ? 'Switch to light theme' : 'Switch to dark theme'"
          (clicked)="toggleTheme()"
        />
        <app-icon-button icon="help" label="Keyboard shortcuts" (clicked)="helpClick.emit()" />
      </div>
    </header>
  `,
})
export class TopBar {
  private readonly streakStore = inject(StreakStore);
  private readonly cardStore = inject(CardStore);
  private readonly settingsStore = inject(SettingsStore);
  readonly menuClick = output<void>();
  readonly helpClick = output<void>();
  readonly title = input<string | null>(null);

  protected readonly streak = this.streakStore.streak;
  protected readonly dueToday = this.cardStore.dueCount(new Date());
  protected readonly isDark = this.settingsStore.resolvedTheme;

  protected readonly dueLabel = () => `${this.cardStore.dueCount(new Date())} cards due today`;

  protected toggleTheme(): void {
    const next = this.isDark() ? 'light' : 'dark';
    this.settingsStore.setTheme(next);
  }
}

import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { Icon } from '../../atoms/icon/icon';
import type { IconName } from '../../atoms/icon/icon';
import { Badge } from '../../atoms/badge/badge';
import { CardStore } from '../../../core/store/card.store';
import { StreakStore } from '../../../core/store/streak.store';

interface NavItem {
  href: string;
  label: string;
  icon: IconName;
}

const NAV_ITEMS: NavItem[] = [
  { href: '/dashboard', label: 'Dashboard', icon: 'home' },
  { href: '/decks', label: 'Decks', icon: 'deck' },
  { href: '/settings', label: 'Settings', icon: 'settings' },
];

@Component({
  selector: 'app-sidebar-nav',
  imports: [RouterLink, RouterLinkActive, Icon, Badge],
  template: `
    <div class="flex h-full flex-col">
      <div class="flex items-center gap-2 px-4 py-4">
        <span
          class="bg-accent text-accent-fg flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
        >
          <app-icon name="deck" [size]="18" />
        </span>
        <span class="text-fg truncate text-sm font-bold">Flashcard SRS</span>
      </div>
      <nav
        aria-label="Main navigation"
        class="flex-1 space-y-1 overflow-y-auto overscroll-contain px-2"
      >
        @for (item of NAV_ITEMS; track item.href) {
          <a
            [routerLink]="item.href"
            routerLinkActive="bg-accent-muted text-fg"
            class="text-fg-muted hover:bg-surface-muted hover:text-fg focus-visible:ring-accent flex min-h-[44px] touch-manipulation items-center gap-3 rounded-lg px-3 text-sm font-medium focus-visible:ring-2 focus-visible:outline-none"
          >
            <app-icon [name]="item.icon" [size]="18" />
            <span class="truncate">{{ item.label }}</span>
          </a>
        }
      </nav>
      <div class="border-border border-t p-3">
        <div class="flex items-center justify-between gap-2">
          <span class="text-fg-muted flex items-center gap-1.5 text-xs">
            <app-icon name="fire" [size]="16" />
            Streak
          </span>
          <app-badge tone="accent" [ariaLabel]="streakLabel()">{{ streak().current }}</app-badge>
        </div>
        <p class="text-fg-muted mt-1 text-xs">{{ dueTodayLabel() }}</p>
      </div>
    </div>
  `,
})
export class SidebarNav {
  private readonly streakStore = inject(StreakStore);
  private readonly cardStore = inject(CardStore);
  protected readonly NAV_ITEMS = NAV_ITEMS;
  protected readonly streak = this.streakStore.streak;

  protected readonly dueToday = this.cardStore.dueCount(new Date());
  protected readonly streakLabel = () =>
    `Current streak: ${this.streakStore.streak().current} day(s)`;
  protected readonly dueTodayLabel = () =>
    `${this.cardStore.dueCount(new Date())()} cards due today`;
}

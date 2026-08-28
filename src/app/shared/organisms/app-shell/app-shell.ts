import { Component, HostListener, inject, signal } from '@angular/core';
import { Drawer } from '../../atoms/drawer/drawer';
import { ShortcutHelp } from '../../molecules/shortcut-help/shortcut-help';
import { SettingsStore } from '../../../core/store/settings.store';
import { SidebarNav } from '../sidebar-nav/sidebar-nav';
import { TopBar } from '../top-bar/top-bar';

/**
 * Application shell: persistent sidebar at `lg:`, slide-in drawer on mobile,
 * sticky top bar, and a centered content column (max-width 1280px).
 */
@Component({
  selector: 'app-shell',
  imports: [TopBar, SidebarNav, Drawer, ShortcutHelp],
  template: `
    <a
      href="#main-content"
      class="focus:bg-accent focus:text-accent-fg sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[60] focus:rounded-lg focus:px-4 focus:py-2 focus:text-sm focus:font-medium"
      >Skip to main content</a
    >
    <div class="flex min-h-dvh">
      <aside
        class="border-border bg-surface fixed inset-y-0 left-0 z-40 hidden w-[248px] border-r lg:block"
      >
        <app-sidebar-nav />
      </aside>
      <div class="flex min-w-0 flex-1 flex-col lg:pl-[248px]">
        <app-top-bar (menuClick)="navOpen.set(true)" (helpClick)="helpOpen.set(true)" />
        <main
          id="main-content"
          tabindex="-1"
          class="mx-auto w-full max-w-[1280px] flex-1 px-4 py-4 outline-none sm:px-6 lg:px-8"
        >
          <ng-content />
        </main>
      </div>
      <app-drawer [open]="navOpen()" label="Navigation" (dismissed)="navOpen.set(false)">
        <app-sidebar-nav />
      </app-drawer>
      <app-shortcut-help [open]="helpOpen()" (dismissed)="helpOpen.set(false)" />
    </div>
  `,
})
export class AppShell {
  private readonly settingsStore = inject(SettingsStore);
  protected readonly navOpen = signal(false);
  protected readonly helpOpen = signal(false);

  @HostListener('document:keydown', ['$event'])
  onDocumentKeydown(event: KeyboardEvent): void {
    if (!this.settingsStore.settings().keyboardShortcuts) {
      return;
    }
    const target = event.target as HTMLElement | null;
    const inInput = target !== null && target.matches('input, textarea, [contenteditable], select');
    if (inInput) {
      return;
    }
    if (event.key === '/') {
      event.preventDefault();
      const search = document.querySelector<HTMLElement>('app-search-bar input[type="search"]');
      search?.focus();
      return;
    }
    if (event.key === 'd' || event.key === 'D') {
      const next = this.settingsStore.resolvedTheme() === 'dark' ? 'light' : 'dark';
      this.settingsStore.setTheme(next);
      return;
    }
    if (event.key === '?') {
      this.helpOpen.set(true);
    }
  }
}

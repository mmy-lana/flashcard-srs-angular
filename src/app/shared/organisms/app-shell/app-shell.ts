import { Component, signal } from '@angular/core';
import { Drawer } from '../../atoms/drawer/drawer';
import { ShortcutHelp } from '../../molecules/shortcut-help/shortcut-help';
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
    <div class="flex min-h-dvh">
      <aside
        class="border-border bg-surface fixed inset-y-0 left-0 z-40 hidden w-[248px] border-r lg:block"
      >
        <app-sidebar-nav />
      </aside>
      <div class="flex min-w-0 flex-1 flex-col lg:pl-[248px]">
        <app-top-bar (menuClick)="navOpen.set(true)" (helpClick)="helpOpen.set(true)" />
        <main class="mx-auto w-full max-w-[1280px] flex-1 px-4 py-4 sm:px-6 lg:px-8">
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
  protected readonly navOpen = signal(false);
  protected readonly helpOpen = signal(false);
}

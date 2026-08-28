import { Component, input, output } from '@angular/core';
import { Modal } from '../../atoms/modal/modal';

interface ShortcutRow {
  keys: string[];
  label: string;
}

const SHORTCUTS: ShortcutRow[] = [
  { keys: ['Space', 'Enter'], label: 'Flip the card (reveal answer)' },
  { keys: ['1'], label: 'Rate Again' },
  { keys: ['2'], label: 'Rate Hard' },
  { keys: ['3'], label: 'Rate Good' },
  { keys: ['4'], label: 'Rate Easy' },
  { keys: ['Z'], label: 'Undo the last rating' },
  { keys: ['N'], label: 'Skip to the next card' },
  { keys: ['Esc'], label: 'Exit the session or close a dialog' },
  { keys: ['/'], label: 'Focus the search box' },
  { keys: ['D'], label: 'Toggle dark / light theme' },
  { keys: ['?'], label: 'Show this help' },
  { keys: ['B'], label: 'Back to deck (after a session)' },
];

@Component({
  selector: 'app-shortcut-help',
  imports: [Modal],
  template: `
    @if (inline()) {
      <div
        class="border-border bg-surface-muted rounded-lg border p-3"
        role="list"
        aria-label="Keyboard shortcuts"
      >
        @for (row of SHORTCUTS; track $index) {
          <div class="flex items-center justify-between gap-3 py-1.5" role="listitem">
            <span class="text-fg text-sm">{{ row.label }}</span>
            <span class="flex shrink-0 items-center gap-1">
              @for (key of row.keys; track key) {
                <kbd
                  class="border-border bg-surface text-fg inline-flex min-h-[28px] min-w-[28px] items-center justify-center rounded-md border px-2 text-xs font-semibold"
                  >{{ key }}</kbd
                >
              }
            </span>
          </div>
        }
      </div>
    } @else {
      <app-modal [open]="open()" label="Keyboard shortcuts" (dismissed)="dismissed.emit()">
        <ul class="divide-border divide-y">
          @for (row of SHORTCUTS; track $index) {
            <li class="flex items-center justify-between gap-3 py-2.5">
              <span class="text-fg text-sm">{{ row.label }}</span>
              <span class="flex shrink-0 items-center gap-1">
                @for (key of row.keys; track key) {
                  <kbd
                    class="border-border bg-surface-muted text-fg inline-flex min-h-[28px] min-w-[28px] items-center justify-center rounded-md border px-2 text-xs font-semibold"
                    >{{ key }}</kbd
                  >
                }
              </span>
            </li>
          }
        </ul>
        <p class="text-fg-muted mt-3 text-xs">
          Shortcuts are ignored while typing in an input, and can be disabled in Settings.
        </p>
      </app-modal>
    }
  `,
})
export class ShortcutHelp {
  readonly open = input(false);
  readonly inline = input(false);
  readonly dismissed = output<void>();
  protected readonly SHORTCUTS = SHORTCUTS;
}

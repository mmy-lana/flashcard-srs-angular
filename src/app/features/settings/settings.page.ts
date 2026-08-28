import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Button } from '../../shared/atoms/button/button';
import { Divider } from '../../shared/atoms/divider/divider';
import { Input } from '../../shared/atoms/input/input';
import { Modal } from '../../shared/atoms/modal/modal';
import { Surface } from '../../shared/atoms/surface/surface';
import { ShortcutHelp } from '../../shared/molecules/shortcut-help/shortcut-help';
import { CardStore } from '../../core/store/card.store';
import { DeckStore } from '../../core/store/deck.store';
import { SettingsStore } from '../../core/store/settings.store';
import { BootstrapService } from '../../core/store/bootstrap.service';
import { LocalStorageService } from '../../core/storage/storage.service';
import type { ThemePreference } from '../../core/models/settings.model';
import type { SrsAlgo } from '../../core/models/srs.model';
import { downloadCsvExport } from '../../core/export-import/csv.exporter';
import { downloadJsonExport } from '../../core/export-import/json.exporter';
import { importJsonExport } from '../../core/export-import/json.importer';
import type { MergeStrategy } from '../../core/export-import/json.importer';
import { importCsv } from '../../core/export-import/csv.importer';

type SettingsTab = 'appearance' | 'data' | 'shortcuts';

interface ImportOutcome {
  message: string;
  isError: boolean;
}

@Component({
  selector: 'app-settings-page',
  imports: [Surface, Button, Input, Divider, Modal, ShortcutHelp],
  template: `
    <div class="space-y-4">
      <header>
        <h1 class="text-fg text-xl font-bold [text-wrap:balance]">Settings</h1>
        <p class="text-fg-muted text-sm">Manage your learning preferences and data.</p>
      </header>

      <div
        role="tablist"
        aria-label="Settings sections"
        class="border-border flex flex-wrap gap-1 border-b pb-2"
      >
        @for (tabItem of TABS; track tabItem.id) {
          <button
            type="button"
            role="tab"
            [attr.aria-selected]="tab() === tabItem.id"
            (click)="setTab(tabItem.id)"
            class="focus-visible:ring-accent min-h-[44px] touch-manipulation rounded-lg px-3 text-sm font-medium focus-visible:ring-2 focus-visible:outline-none"
            [class.bg-accent-muted]="tab() === tabItem.id"
            [class.text-fg]="tab() === tabItem.id"
            [class.text-fg-muted]="tab() !== tabItem.id"
          >
            {{ tabItem.label }}
          </button>
        }
      </div>

      @switch (tab()) {
        @case ('appearance') {
          <app-surface [padding]="'lg'" class="block">
            <h2 class="text-fg mb-3 text-base font-semibold">Appearance</h2>
            <div class="space-y-4">
              <div>
                <span class="text-fg mb-1.5 block text-sm font-medium">Theme</span>
                <div class="flex flex-wrap gap-2" role="radiogroup" aria-label="Theme preference">
                  @for (option of THEME_OPTIONS; track option.value) {
                    <button
                      type="button"
                      role="radio"
                      [attr.aria-checked]="settings().theme === option.value"
                      (click)="settingsStore.setTheme(option.value)"
                      class="focus-visible:ring-accent min-h-[44px] touch-manipulation rounded-lg border px-4 text-sm font-medium focus-visible:ring-2 focus-visible:outline-none"
                      [class.border-accent]="settings().theme === option.value"
                      [class.bg-accent-muted]="settings().theme === option.value"
                      [class.text-fg]="settings().theme === option.value"
                      [class.border-border]="settings().theme !== option.value"
                      [class.text-fg-muted]="settings().theme !== option.value"
                    >
                      {{ option.label }}
                    </button>
                  }
                </div>
              </div>

              <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <app-input
                  label="Daily goal (reviews per day)"
                  name="dailyGoal"
                  type="number"
                  inputmode="numeric"
                  [value]="dailyGoalValue()"
                  (valueChange)="setDailyGoal($event)"
                  hint="Your target number of reviews each day."
                />
                <app-input
                  label="New cards per day"
                  name="newPerDay"
                  type="number"
                  inputmode="numeric"
                  [value]="newPerDayValue()"
                  (valueChange)="setNewPerDay($event)"
                  hint="How many new cards each session introduces."
                />
              </div>

              <div>
                <label for="algo" class="text-fg mb-1 block text-sm font-medium"
                  >Scheduling algorithm</label
                >
                <select
                  id="algo"
                  [value]="settings().defaultAlgo"
                  (change)="setAlgo($event)"
                  class="border-border bg-surface text-fg focus-visible:ring-accent h-11 w-full touch-manipulation rounded-lg border px-3 text-sm focus-visible:ring-2 focus-visible:outline-none sm:w-64"
                >
                  <option value="sm2">SM-2 (spaced repetition)</option>
                  <option value="leitner">Leitner (5 boxes)</option>
                </select>
                <p class="text-fg-muted mt-1 text-xs">
                  Used for new cards. Existing cards keep their own algorithm.
                </p>
              </div>
            </div>
          </app-surface>
        }

        @case ('data') {
          <app-surface [padding]="'lg'" class="block">
            <h2 class="text-fg mb-3 text-base font-semibold">Data & tools</h2>
            <p class="text-fg-muted mb-4 text-sm">
              Export your decks and cards as a backup, or import an existing backup file (JSON or
              CSV).
            </p>

            <div class="flex flex-col gap-2 sm:flex-row">
              <app-button leadingIcon="download" variant="secondary" (clicked)="exportJson()">
                Export JSON
              </app-button>
              <app-button leadingIcon="download" variant="secondary" (clicked)="exportCsv()">
                Export CSV
              </app-button>
            </div>

            <app-divider class="my-4" />

            <div>
              <span class="text-fg mb-1.5 block text-sm font-medium">Starter decks</span>
              <p class="text-fg-muted mb-3 text-sm">
                Clear all your decks, cards, sessions, and settings, then reload the four built-in
                starter decks. This cannot be undone.
              </p>
              <app-button
                variant="danger"
                leadingIcon="trash"
                (clicked)="resetAndLoadStarterDecks()"
              >
                Reset &amp; Load Starter Decks
              </app-button>
            </div>

            <app-divider class="my-4" />

            <div>
              <span class="text-fg mb-1.5 block text-sm font-medium">Import data</span>
              <label class="sr-only" for="import-file">Choose a file to import</label>
              <input
                id="import-file"
                type="file"
                accept=".json,.csv,application/json,text/csv"
                (change)="onFileSelected($event)"
                class="text-fg file:bg-accent file:text-accent-fg file:focus-visible:ring-accent block w-full max-w-sm text-sm file:mr-3 file:min-h-[44px] file:cursor-pointer file:rounded-lg file:border-0 file:px-4 file:text-sm file:font-medium file:focus-visible:ring-2"
              />
              <p class="text-fg-muted mt-1 text-xs">
                JSON backups restore decks and review state. CSV imports create new cards (use a
                deckId or deckName column, or pick a deck below).
              </p>

              <div class="mt-3 max-w-sm">
                <label for="import-deck" class="text-fg mb-1 block text-sm font-medium">
                  Target deck for CSV rows without a deck column
                </label>
                <select
                  id="import-deck"
                  [value]="csvDeckId() ?? ''"
                  (change)="setCsvDeck($event)"
                  class="border-border bg-surface text-fg focus-visible:ring-accent h-11 w-full touch-manipulation rounded-lg border px-3 text-sm focus-visible:ring-2 focus-visible:outline-none"
                >
                  <option value="">— Require a deck column —</option>
                  @for (deck of decks(); track deck.id) {
                    <option [value]="deck.id">{{ deck.name }}</option>
                  }
                </select>
              </div>

              @if (outcome(); as outcome) {
                <p
                  #outcome
                  tabindex="-1"
                  class="focus-visible:ring-accent mt-3 rounded-lg border p-3 text-sm focus-visible:ring-2 focus-visible:outline-none"
                  [class.border-rate-again]="outcome.isError"
                  [class.border-accent]="!outcome.isError"
                  [class.text-rate-again]="outcome.isError"
                  [class.text-fg]="!outcome.isError"
                  role="status"
                  [attr.aria-live]="'polite'"
                >
                  {{ outcome.message }}
                </p>
              }
            </div>
          </app-surface>
        }

        @case ('shortcuts') {
          <app-surface [padding]="'lg'" class="block">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 class="text-fg text-base font-semibold">Keyboard shortcuts</h2>
                <p class="text-fg-muted text-sm">Toggle the global shortcut system.</p>
              </div>
              <button
                type="button"
                role="switch"
                [attr.aria-checked]="settings().keyboardShortcuts"
                (click)="toggleShortcuts()"
                class="border-border bg-surface-muted focus-visible:ring-accent relative inline-flex h-11 w-20 touch-manipulation items-center rounded-full border px-1 transition-colors focus-visible:ring-2 focus-visible:outline-none"
              >
                <span
                  class="bg-accent inline-block h-8 w-8 rounded-full transition-transform motion-reduce:transition-none"
                  [class.translate-x-9]="settings().keyboardShortcuts"
                ></span>
                <span class="sr-only">{{
                  settings().keyboardShortcuts ? 'Shortcuts enabled' : 'Shortcuts disabled'
                }}</span>
              </button>
            </div>
            <app-divider class="my-4" />
            <app-shortcut-help [inline]="true" />
          </app-surface>
        }
      }
    </div>

    <app-modal [open]="mergePrompt()" label="Import strategy">
      <p class="text-fg-muted text-sm [text-wrap:balance]">
        This JSON backup contains decks and cards. How should it be imported?
      </p>
      <div class="mt-5 flex flex-col gap-2">
        <app-button variant="secondary" (clicked)="applyJsonImport('merge')"
          >Merge with existing data</app-button
        >
        <app-button variant="secondary" (clicked)="applyJsonImport('new')"
          >Add everything as new</app-button
        >
        <app-button variant="danger" (clicked)="applyJsonImport('replace')"
          >Replace everything</app-button
        >
        <app-button variant="ghost" (clicked)="mergePrompt.set(false)">Cancel</app-button>
      </div>
    </app-modal>
  `,
})
export class SettingsPage {
  readonly settingsStore = inject(SettingsStore);
  private readonly deckStore = inject(DeckStore);
  private readonly cardStore = inject(CardStore);
  private readonly storage = inject(LocalStorageService);
  private readonly bootstrap = inject(BootstrapService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly settings = this.settingsStore.settings;
  protected readonly decks = this.deckStore.decks;

  protected readonly tab = signal<SettingsTab>('appearance');
  protected readonly csvDeckId = signal<string | null>(null);
  protected readonly outcome = signal<ImportOutcome | null>(null);
  protected readonly pendingImport = signal<{ raw: string; fileName: string } | null>(null);
  protected readonly mergePrompt = signal(false);
  protected readonly outcomeEl = viewChild<ElementRef<HTMLElement>>('outcome');

  protected readonly TABS: readonly { id: SettingsTab; label: string }[] = [
    { id: 'appearance', label: 'Appearance' },
    { id: 'data', label: 'Data & tools' },
    { id: 'shortcuts', label: 'Shortcuts' },
  ];

  protected readonly THEME_OPTIONS: readonly { value: ThemePreference; label: string }[] = [
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
    { value: 'system', label: 'System' },
  ];

  constructor() {
    this.route.queryParamMap.subscribe((params) => {
      const tabParam = params.get('tab');
      if (tabParam === 'appearance' || tabParam === 'data' || tabParam === 'shortcuts') {
        this.tab.set(tabParam);
      }
    });
  }

  protected setTab(tab: SettingsTab): void {
    this.tab.set(tab);
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { tab },
      queryParamsHandling: 'merge',
    });
  }

  protected readonly dailyGoalValue = computed(() => String(this.settings().dailyGoal));
  protected readonly newPerDayValue = computed(() => String(this.settings().newPerDay));

  protected setDailyGoal(value: string): void {
    const parsed = Number.parseInt(value, 10);
    if (Number.isFinite(parsed) && parsed > 0) {
      this.settingsStore.update({ dailyGoal: parsed });
    }
  }

  protected setNewPerDay(value: string): void {
    const parsed = Number.parseInt(value, 10);
    if (Number.isFinite(parsed) && parsed > 0) {
      this.settingsStore.update({ newPerDay: parsed });
    }
  }

  protected setAlgo(event: Event): void {
    const target = event.target as HTMLSelectElement | null;
    if (target) {
      this.settingsStore.update({ defaultAlgo: target.value as SrsAlgo });
    }
  }

  protected setCsvDeck(event: Event): void {
    const target = event.target as HTMLSelectElement | null;
    this.csvDeckId.set(target?.value ? (target.value as string) : null);
  }

  protected toggleShortcuts(): void {
    this.settingsStore.update({ keyboardShortcuts: !this.settings().keyboardShortcuts });
  }

  /** Sets the outcome message and moves focus to it when it is an error. */
  private reportOutcome(message: string, isError: boolean): void {
    this.outcome.set({ message, isError });
    if (isError) {
      requestAnimationFrame(() => this.outcomeEl()?.nativeElement.focus());
    }
  }

  protected exportJson(): void {
    downloadJsonExport(this.deckStore.decks(), this.cardStore.cards());
    this.reportOutcome('JSON backup downloaded.', false);
  }

  protected exportCsv(): void {
    downloadCsvExport(this.deckStore.decks(), this.cardStore.cards());
    this.reportOutcome('CSV backup downloaded.', false);
  }

  protected resetAndLoadStarterDecks(): void {
    this.storage.clear();
    this.bootstrap.initialize();
    this.reportOutcome(
      `Reset complete. Loaded ${this.deckStore.decks().length} starter deck(s) and ${this.cardStore.cards().length} card(s).`,
      false,
    );
  }

  protected onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) {
      return;
    }
    void file.text().then((raw) => {
      this.pendingImport.set({ raw, fileName: file.name });
      const isJson = file.name.toLowerCase().endsWith('.json');
      if (isJson) {
        this.mergePrompt.set(true);
      } else {
        this.applyCsvImport(raw);
      }
      input.value = '';
    });
  }

  protected applyJsonImport(strategy: MergeStrategy): void {
    const pending = this.pendingImport();
    this.mergePrompt.set(false);
    if (!pending) {
      return;
    }
    const result = importJsonExport(pending.raw, strategy, {
      decks: this.deckStore.decks(),
      cards: this.cardStore.cards(),
    });
    if (result.errors.length > 0) {
      this.reportOutcome(
        `Import failed: ${result.errors.slice(0, 3).join(' ')}${result.errors.length > 3 ? '…' : ''}`,
        true,
      );
      return;
    }
    this.deckStore.hydrate(result.decks);
    this.cardStore.hydrate(result.cards);
    this.reportOutcome(
      `Imported ${result.decks.length} deck(s) and ${result.cards.length} card(s) from ${pending.fileName}.`,
      false,
    );
    this.pendingImport.set(null);
  }

  private applyCsvImport(raw: string): void {
    const result = importCsv(raw, this.deckStore.decks(), {
      defaultDeckId: this.csvDeckId(),
      algo: this.settings().defaultAlgo,
    });
    if (result.cards.length === 0) {
      this.reportOutcome(
        `CSV import produced no cards. ${result.errors.slice(0, 3).join(' ')}`,
        true,
      );
      return;
    }
    this.cardStore.hydrate([...this.cardStore.cards(), ...result.cards]);
    this.reportOutcome(
      `Imported ${result.cards.length} card(s).${
        result.errors.length > 0 ? ` ${result.errors.length} row(s) skipped.` : ''
      }`,
      result.errors.length > 0,
    );
    this.pendingImport.set(null);
  }
}

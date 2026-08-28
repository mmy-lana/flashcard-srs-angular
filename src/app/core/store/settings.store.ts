import { Injectable, computed, effect, inject, signal } from '@angular/core';
import type { Settings, ThemePreference } from '../models/settings.model';
import { DEFAULT_SETTINGS } from '../models/settings.model';
import { LocalStorageService } from '../storage/storage.service';
import { STORAGE_KEYS } from '../storage/storage.keys';

export type ResolvedTheme = 'light' | 'dark';

@Injectable({ providedIn: 'root' })
export class SettingsStore {
  private readonly _settings = signal<Settings>({ ...DEFAULT_SETTINGS });
  readonly settings = this._settings.asReadonly();

  readonly resolvedTheme = computed<ResolvedTheme>(() => {
    const preference = this._settings().theme;
    if (preference !== 'system') {
      return preference;
    }
    return typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  });

  private readonly storage = inject(LocalStorageService);

  constructor() {
    this._settings.set({
      ...DEFAULT_SETTINGS,
      ...this.storage.get<Partial<Settings>>(STORAGE_KEYS.settings, {}),
    });
    effect(() => {
      this.storage.set(STORAGE_KEYS.settings, this._settings());
    });
  }

  setTheme(theme: ThemePreference): void {
    this._settings.update((settings) => ({ ...settings, theme }));
  }

  update(patch: Partial<Settings>): void {
    this._settings.update((settings) => ({ ...settings, ...patch }));
  }

  hydrate(settings: Settings): void {
    this._settings.set({ ...settings });
  }
}

import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SettingsStore } from './settings.store';

function stubMatchMedia(matches: boolean): void {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );
}

describe('SettingsStore', () => {
  beforeEach(() => {
    window.localStorage.clear();
    TestBed.configureTestingModule({});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('uses defaults when storage is empty', () => {
    const store = TestBed.inject(SettingsStore);
    expect(store.settings().theme).toBe('system');
    expect(store.settings().newPerDay).toBe(20);
    expect(store.settings().dailyGoal).toBe(20);
    expect(store.settings().defaultAlgo).toBe('sm2');
    expect(store.settings().keyboardShortcuts).toBe(true);
  });

  it('sets the theme preference', () => {
    const store = TestBed.inject(SettingsStore);
    store.setTheme('dark');
    expect(store.settings().theme).toBe('dark');
    expect(store.resolvedTheme()).toBe('dark');
  });

  it('updates arbitrary settings', () => {
    const store = TestBed.inject(SettingsStore);
    store.update({ newPerDay: 10, defaultAlgo: 'leitner', keyboardShortcuts: false });
    expect(store.settings().newPerDay).toBe(10);
    expect(store.settings().defaultAlgo).toBe('leitner');
    expect(store.settings().keyboardShortcuts).toBe(false);
  });

  it('resolves "system" from the OS preference (dark)', () => {
    stubMatchMedia(true);
    const store = TestBed.inject(SettingsStore);
    expect(store.resolvedTheme()).toBe('dark');
  });

  it('resolves "system" from the OS preference (light)', () => {
    stubMatchMedia(false);
    const store = TestBed.inject(SettingsStore);
    expect(store.resolvedTheme()).toBe('light');
  });

  it('hydrates persisted settings', () => {
    const store = TestBed.inject(SettingsStore);
    store.hydrate({
      theme: 'light',
      dailyGoal: 30,
      newPerDay: 5,
      defaultAlgo: 'leitner',
      keyboardShortcuts: true,
    });
    expect(store.settings().dailyGoal).toBe(30);
    expect(store.settings().newPerDay).toBe(5);
  });

  it('persists through the storage effect', async () => {
    const store = TestBed.inject(SettingsStore);
    store.setTheme('dark');
    await TestBed.flushEffects();
    const raw = window.localStorage.getItem('flashcard-srs.settings');
    expect(raw).not.toBeNull();
    expect(JSON.parse(raw ?? '{}').theme).toBe('dark');
  });
});

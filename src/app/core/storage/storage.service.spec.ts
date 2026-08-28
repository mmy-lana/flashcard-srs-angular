import { beforeEach, describe, expect, it } from 'vitest';
import { LocalStorageService } from './storage.service';
import { STORAGE_KEYS } from './storage.keys';

describe('LocalStorageService', () => {
  let service: LocalStorageService;

  beforeEach(() => {
    window.localStorage.clear();
    service = new LocalStorageService();
  });

  it('returns the fallback for missing keys', () => {
    expect(service.get('missing', 42)).toBe(42);
  });

  it('round-trips JSON values', () => {
    const value = { a: [1, 2, 3], b: 'text' };
    service.set('key', value);
    expect(service.get('key', null)).toEqual(value);
  });

  it('returns the fallback when stored JSON is corrupt', () => {
    window.localStorage.setItem('corrupt', '{not json');
    expect(service.get('corrupt', 'fallback')).toBe('fallback');
  });

  it('distinguishes presence from absence', () => {
    expect(service.has('seeded')).toBe(false);
    service.set(STORAGE_KEYS.seeded, true);
    expect(service.has(STORAGE_KEYS.seeded)).toBe(true);
  });

  it('removes keys', () => {
    service.set('key', 1);
    service.remove('key');
    expect(service.has('key')).toBe(false);
  });

  it('exports a snapshot of all storage keys', () => {
    service.set(STORAGE_KEYS.decks, [{ id: 'd1' }]);
    service.set(STORAGE_KEYS.settings, { theme: 'dark' });
    const snapshot = service.exportAll();
    expect(snapshot[STORAGE_KEYS.decks]).toEqual([{ id: 'd1' }]);
    expect(snapshot[STORAGE_KEYS.settings]).toEqual({ theme: 'dark' });
    expect(snapshot[STORAGE_KEYS.cards]).toBeNull();
  });

  it('clears all app-managed keys but leaves unrelated keys untouched', () => {
    service.set(STORAGE_KEYS.decks, [{ id: 'd1' }]);
    service.set(STORAGE_KEYS.cards, [{ id: 'c1' }]);
    service.set(STORAGE_KEYS.seeded, true);
    window.localStorage.setItem('someone-else-key', 'keep-me');

    service.clear();

    for (const key of Object.values(STORAGE_KEYS)) {
      expect(service.has(key)).toBe(false);
    }
    expect(window.localStorage.getItem('someone-else-key')).toBe('keep-me');
  });
});

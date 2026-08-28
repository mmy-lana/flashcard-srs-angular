import { Injectable } from '@angular/core';
import { STORAGE_KEYS } from './storage.keys';

export interface StorageService {
  get<T>(key: string, fallback: T): T;
  set<T>(key: string, value: T): void; // throws on quota; caller catches
  remove(key: string): void;
  has(key: string): boolean;
  exportAll(): Record<string, unknown>; // snapshot for backup
  clear(): void; // remove every app-managed key (scoped, not localStorage.clear())
}

function isLocalStorageAvailable(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

@Injectable({ providedIn: 'root' })
export class LocalStorageService implements StorageService {
  private readonly storage: Storage | null = isLocalStorageAvailable() ? window.localStorage : null;

  get<T>(key: string, fallback: T): T {
    if (!this.storage) {
      return fallback;
    }
    try {
      const raw = this.storage.getItem(key);
      if (raw === null) {
        return fallback;
      }
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }

  set<T>(key: string, value: T): void {
    if (!this.storage) {
      return;
    }
    this.storage.setItem(key, JSON.stringify(value));
  }

  remove(key: string): void {
    if (!this.storage) {
      return;
    }
    this.storage.removeItem(key);
  }

  has(key: string): boolean {
    if (!this.storage) {
      return false;
    }
    try {
      return this.storage.getItem(key) !== null;
    } catch {
      return false;
    }
  }

  exportAll(): Record<string, unknown> {
    const snapshot: Record<string, unknown> = {};
    for (const key of Object.values(STORAGE_KEYS)) {
      snapshot[key] = this.get<unknown>(key, null);
    }
    return snapshot;
  }

  clear(): void {
    if (!this.storage) {
      return;
    }
    for (const key of Object.values(STORAGE_KEYS)) {
      this.storage.removeItem(key);
    }
  }
}

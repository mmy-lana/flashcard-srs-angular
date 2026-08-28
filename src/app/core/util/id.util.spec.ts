import { afterEach, describe, expect, it, vi } from 'vitest';
import { createId } from './id.util';

const UUID_V4_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

afterEach(() => {
  vi.restoreAllMocks();
});

describe('createId', () => {
  it('returns a UUID v4 shaped string', () => {
    expect(createId()).toMatch(UUID_V4_PATTERN);
  });

  it('generates unique ids', () => {
    const ids = new Set(Array.from({ length: 100 }, () => createId()));
    expect(ids.size).toBe(100);
  });

  it('falls back to a v4-style id when crypto.randomUUID is unavailable', () => {
    vi.stubGlobal('crypto', {});
    expect(createId()).toMatch(UUID_V4_PATTERN);
  });
});

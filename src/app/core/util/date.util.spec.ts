import { describe, expect, it } from 'vitest';
import { addDays, isDueDate, isSameDay, parseIsoDate, startOfDay, toIsoDate } from './date.util';

describe('startOfDay', () => {
  it('zeroes time components', () => {
    const d = startOfDay(new Date(2026, 7, 29, 14, 30, 45, 123));
    expect(d.getFullYear()).toBe(2026);
    expect(d.getMonth()).toBe(7);
    expect(d.getDate()).toBe(29);
    expect(d.getHours()).toBe(0);
    expect(d.getMinutes()).toBe(0);
    expect(d.getSeconds()).toBe(0);
    expect(d.getMilliseconds()).toBe(0);
  });
});

describe('addDays', () => {
  it('crosses month boundaries', () => {
    expect(toIsoDate(addDays(new Date(2026, 0, 31), 1))).toBe('2026-02-01');
  });

  it('crosses year boundaries', () => {
    expect(toIsoDate(addDays(new Date(2026, 11, 31), 1))).toBe('2027-01-01');
  });

  it('handles leap years', () => {
    expect(toIsoDate(addDays(new Date(2024, 1, 28), 1))).toBe('2024-02-29');
  });

  it('supports negative days', () => {
    expect(toIsoDate(addDays(new Date(2026, 0, 1), -1))).toBe('2025-12-31');
  });
});

describe('isSameDay', () => {
  it('compares calendar days only', () => {
    expect(isSameDay(new Date(2026, 7, 29, 1), new Date(2026, 7, 29, 23))).toBe(true);
    expect(isSameDay(new Date(2026, 7, 29), new Date(2026, 7, 30))).toBe(false);
  });
});

describe('toIsoDate / parseIsoDate', () => {
  it('round-trips a local date', () => {
    const iso = toIsoDate(new Date(2026, 7, 29));
    expect(iso).toBe('2026-08-29');
    const parsed = parseIsoDate(iso);
    expect(parsed.getFullYear()).toBe(2026);
    expect(parsed.getMonth()).toBe(7);
    expect(parsed.getDate()).toBe(29);
    expect(parsed.getHours()).toBe(0);
  });

  it('pads single-digit months and days', () => {
    expect(toIsoDate(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it('rejects malformed input', () => {
    expect(() => parseIsoDate('2026-8-29')).toThrow();
    expect(() => parseIsoDate('not-a-date')).toThrow();
  });
});

describe('isDueDate', () => {
  it('compares day-granular due dates with today', () => {
    const today = new Date(2026, 7, 29, 23, 30);
    expect(isDueDate('2026-08-29', today)).toBe(true);
    expect(isDueDate('2026-08-28', today)).toBe(true);
    expect(isDueDate('2026-08-30', today)).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import { clamp } from './clamp.util';

describe('clamp', () => {
  it('returns the value when within bounds', () => {
    expect(clamp(5, 1, 10)).toBe(5);
  });

  it('clamps to the minimum', () => {
    expect(clamp(0, 1, 10)).toBe(1);
  });

  it('clamps to the maximum', () => {
    expect(clamp(11, 1, 10)).toBe(10);
  });

  it('handles negative ranges', () => {
    expect(clamp(-5, -3, -1)).toBe(-3);
  });
});

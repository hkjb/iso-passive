import { describe, expect, it } from 'vitest';
import { windFromSeed } from './wind';

describe('windFromSeed', () => {
  it('is deterministic per seed', () => {
    const a = windFromSeed(42);
    const b = windFromSeed(42);
    expect(a).toEqual(b);
  });

  it('varies by seed', () => {
    const a = windFromSeed(1);
    const b = windFromSeed(2);
    expect(a.dirX !== b.dirX || a.dirY !== b.dirY).toBe(true);
  });

  it('has normalized direction and slow speed', () => {
    const w = windFromSeed(99);
    expect(Math.hypot(w.dirX, w.dirY)).toBeCloseTo(1, 5);
    expect(w.speed).toBeGreaterThan(0.2);
    expect(w.speed).toBeLessThan(0.8);
  });
});

import { describe, expect, it } from 'vitest';
import { cloudHoverTile } from './cloudPointer';

describe('cloudHoverTile', () => {
  it('subtracts wind scroll offset before tile lookup', () => {
    const screenToTile = (x: number, y: number) => ({
      x: Math.round(x / 64),
      y: Math.round(y / 32),
    });
    const atOrigin = cloudHoverTile(128, 64, 0, 0, screenToTile);
    const shifted = cloudHoverTile(128, 64, 64, 32, screenToTile);
    expect(shifted.x).toBe(atOrigin.x - 1);
    expect(shifted.y).toBe(atOrigin.y - 1);
  });
});

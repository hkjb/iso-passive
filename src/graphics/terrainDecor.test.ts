import { describe, expect, it } from 'vitest';
import { tileTopApexY } from './terrainDecor';
import { TILE_HEIGHT } from '@/iso/coords';

describe('tileTopApexY', () => {
  it('places decor on the diamond apex not the center', () => {
    const topY = 100;
    expect(tileTopApexY(topY)).toBe(100 - TILE_HEIGHT / 2);
  });
});

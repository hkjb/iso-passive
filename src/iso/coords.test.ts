import { describe, expect, it } from 'vitest';
import { isoToScreen, tileCenterScreen, TILE_HEIGHT } from './coords';

describe('iso tile anchors', () => {
  it('tileCenterScreen matches the terrain diamond center', () => {
    const tile = { x: 12, y: 18 };
    expect(tileCenterScreen(tile.x, tile.y)).toEqual(isoToScreen(tile.x, tile.y));
  });

  it('does not offset to the diamond bottom vertex', () => {
    const center = isoToScreen(8, 8);
    expect(tileCenterScreen(8, 8).y).not.toBe(center.y + TILE_HEIGHT / 2);
  });
});

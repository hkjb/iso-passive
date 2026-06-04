import { describe, expect, it } from 'vitest';
import { ELEV_STEP, terrainElevation } from '@/graphics/terrainVisual';
import { isoToScreen, TILE_HEIGHT } from '@/iso/coords';
import type { TerrainType } from '@/world/terrain';
import { isInsideTileDiamond, pickTileAtScreen } from './tilePick';

function grid(
  w: number,
  h: number,
  fill: TerrainType
): TerrainType[][] {
  return Array.from({ length: h }, () => Array.from({ length: w }, () => fill));
}

describe('tilePick', () => {
  it('selects the raised tile when a hill sits above grass', () => {
    const terrain = grid(8, 8, 'grass');
    terrain[4][4] = 'hill';
    const ctx = {
      mapWidth: 8,
      mapHeight: 8,
      elevStep: ELEV_STEP,
      elevationAt: (tx: number, ty: number) =>
        terrainElevation(terrain[ty][tx]),
    };
    const hillCenter = isoToScreen(4, 4);
    const topY = hillCenter.y - terrainElevation('hill') * ELEV_STEP;
    expect(pickTileAtScreen(hillCenter.x, topY, ctx)).toEqual({ x: 4, y: 4 });
  });

  it('prefers the mountain over a neighbor when diamonds overlap', () => {
    const terrain = grid(8, 8, 'grass');
    terrain[3][4] = 'mountain';
    const ctx = {
      mapWidth: 8,
      mapHeight: 8,
      elevStep: ELEV_STEP,
      elevationAt: (tx: number, ty: number) =>
        terrainElevation(terrain[ty][tx]),
    };
    const mtn = isoToScreen(4, 3);
    const topY = mtn.y - terrainElevation('mountain') * ELEV_STEP;
    expect(pickTileAtScreen(mtn.x, topY - 2, ctx)).toEqual({ x: 4, y: 3 });
  });

  it('uses fractional elevation for graded rivers', () => {
    const terrain = grid(8, 8, 'grass');
    terrain[2][3] = 'river';
    const riverElev = 2.2;
    const ctx = {
      mapWidth: 8,
      mapHeight: 8,
      elevStep: ELEV_STEP,
      elevationAt: (tx: number, ty: number) =>
        terrain[ty][tx] === 'river' ? riverElev : terrainElevation(terrain[ty][tx]),
    };
    const center = isoToScreen(3, 2);
    const topY = center.y - riverElev * ELEV_STEP;
    expect(pickTileAtScreen(center.x, topY, ctx)).toEqual({ x: 3, y: 2 });
  });
});

describe('isInsideTileDiamond', () => {
  it('is true at the diamond center and false well outside', () => {
    const c = isoToScreen(5, 5);
    expect(isInsideTileDiamond(c.x, c.y, c.x, c.y)).toBe(true);
    expect(isInsideTileDiamond(c.x, c.y + TILE_HEIGHT, c.x, c.y)).toBe(false);
  });
});

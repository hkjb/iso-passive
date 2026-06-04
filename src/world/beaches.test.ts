import { describe, expect, it } from 'vitest';
import { generateWorld } from '@/systems/procgen';
import type { TerrainType } from './terrain';
import {
  applyCoastalBeaches,
  buildCoastalOceanMask,
} from './beaches';

function countTerrain(terrain: TerrainType[][], type: TerrainType): number {
  let n = 0;
  for (let y = 0; y < terrain.length; y++) {
    for (let x = 0; x < terrain[0].length; x++) {
      if (terrain[y][x] === type) n++;
    }
  }
  return n;
}

function grid(w: number, h: number, fill: TerrainType): TerrainType[][] {
  return Array.from({ length: h }, () => Array(w).fill(fill));
}

describe('coastal beaches', () => {
  it('marks only ocean connected to the map edge', () => {
    const terrain = grid(7, 7, 'grass');
    terrain[0][3] = 'water';
    terrain[1][3] = 'water';
    terrain[2][3] = 'water';
    terrain[3][2] = 'water';
    terrain[3][3] = 'water';
    terrain[2][2] = 'grass';

    const coastal = buildCoastalOceanMask(terrain);
    expect(coastal[0][3]).toBe(true);
    expect(coastal[3][3]).toBe(true);
    expect(coastal[2][2]).toBe(false);
  });

  it('excludes inland lakes from the coastal ocean mask', () => {
    const terrain = grid(7, 7, 'grass');
    for (const [x, y] of [
      [3, 3],
      [3, 2],
      [3, 4],
      [2, 3],
      [4, 3],
    ] as const) {
      terrain[y][x] = 'water';
    }
    const coastal = buildCoastalOceanMask(terrain);
    expect(coastal[3][3]).toBe(false);
  });

  it('paints beach on coastal grass but not river banks or lakes', () => {
    const terrain = grid(9, 9, 'grass');
    for (let x = 0; x < 9; x++) terrain[0][x] = 'water';
    terrain[1][4] = 'river';
    terrain[4][4] = 'water';
    terrain[3][4] = 'water';
    terrain[4][3] = 'water';
    terrain[4][5] = 'water';
    terrain[5][4] = 'water';

    applyCoastalBeaches(terrain, null, 0, 99);

    expect(terrain[1][1]).toBe('beach');
    expect(terrain[1][2]).toBe('beach');
    expect(terrain[1][4]).not.toBe('beach');
    expect(terrain[3][3]).not.toBe('beach');
    expect(terrain[4][4]).not.toBe('beach');
  });

  it('generateWorld includes sandy coast on open sea', () => {
    const world = generateWorld(4242);
    expect(countTerrain(world.terrain, 'beach')).toBeGreaterThan(0);
  });
});

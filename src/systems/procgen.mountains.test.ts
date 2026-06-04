import { describe, expect, it } from 'vitest';
import { generateWorld } from './procgen';
import type { TerrainType } from '@/world/terrain';

function countTerrain(terrain: TerrainType[][], type: TerrainType): number {
  let n = 0;
  for (const row of terrain) {
    for (const cell of row) {
      if (cell === type) n++;
    }
  }
  return n;
}

function countNearCastle(
  terrain: TerrainType[][],
  castle: { x: number; y: number },
  radius: number,
  type: TerrainType
): number {
  let n = 0;
  for (let y = 0; y < terrain.length; y++) {
    for (let x = 0; x < terrain[0].length; x++) {
      const d = Math.abs(x - castle.x) + Math.abs(y - castle.y);
      if (d > radius) continue;
      if (terrain[y][x] === type) n++;
    }
  }
  return n;
}

describe('generateWorld mountains', () => {
  it('places a visible number of mountain tiles on the landmass', () => {
    const world = generateWorld(4242);
    expect(countTerrain(world.terrain, 'mountain')).toBeGreaterThan(24);
  });
});

describe('generateWorld castle environs', () => {
  it('surrounds the castle with contiguous plains and forest and few hills', () => {
    const world = generateWorld(4242);
    const { x: cx, y: cy } = world.castleTile;
    const radius = 10;
    let hills = 0;
    let grass = 0;
    let forest = 0;
    let grassWithGrassNeighbor = 0;
    let forestWithForestNeighbor = 0;

    for (let y = 0; y < world.terrain.length; y++) {
      for (let x = 0; x < world.terrain[0].length; x++) {
        const d = Math.abs(x - cx) + Math.abs(y - cy);
        if (d > radius) continue;
        const t = world.terrain[y][x];
        if (t === 'hill') hills++;
        if (t === 'grass') {
          grass++;
          if (countTerrainNeighbors(world.terrain, x, y, 'grass') >= 2) {
            grassWithGrassNeighbor++;
          }
        }
        if (t === 'forest') {
          forest++;
          if (countTerrainNeighbors(world.terrain, x, y, 'forest') >= 2) {
            forestWithForestNeighbor++;
          }
        }
      }
    }

    expect(hills).toBeLessThanOrEqual(3);
    expect(grass).toBeGreaterThan(18);
    expect(forest).toBeGreaterThan(12);
    expect(grassWithGrassNeighbor / Math.max(1, grass)).toBeGreaterThan(0.75);
    expect(forestWithForestNeighbor / Math.max(1, forest)).toBeGreaterThan(0.7);
  });
});

function countTerrainNeighbors(
  terrain: TerrainType[][],
  x: number,
  y: number,
  type: TerrainType
): number {
  let n = 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue;
      const tx = x + dx;
      const ty = y + dy;
      if (ty < 0 || ty >= terrain.length || tx < 0 || tx >= terrain[0].length) continue;
      if (terrain[ty][tx] === type) n++;
    }
  }
  return n;
}

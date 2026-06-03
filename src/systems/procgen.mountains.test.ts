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

describe('generateWorld mountains', () => {
  it('places a visible number of mountain tiles on the landmass', () => {
    const world = generateWorld(4242);
    expect(countTerrain(world.terrain, 'mountain')).toBeGreaterThan(24);
  });
});

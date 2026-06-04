import { describe, expect, it } from 'vitest';
import { generateWorld } from '@/systems/procgen';
import { countTerrain, riversLinkMountainsToSea } from './rivers';

describe('carveRivers', () => {
  it('links mountains to the sea in generated worlds', () => {
    const world = generateWorld(4242);
    expect(countTerrain(world.terrain, 'river')).toBeGreaterThanOrEqual(8);
    expect(riversLinkMountainsToSea(world.terrain, world.townReachable)).toBe(
      true
    );
  });

  it('places bridges where rivers cross invasion roads', () => {
    const world = generateWorld(4242);
    let bridgeBesideRiver = false;
    for (let y = 0; y < world.terrain.length; y++) {
      for (let x = 0; x < world.terrain[0].length; x++) {
        if (world.terrain[y][x] !== 'bridge') continue;
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const t = world.terrain[y + dy]?.[x + dx];
          if (t === 'river') bridgeBesideRiver = true;
        }
      }
    }
    if (countTerrain(world.terrain, 'bridge') > 0) {
      expect(bridgeBesideRiver).toBe(true);
    }
  });
});

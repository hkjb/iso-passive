import { describe, expect, it } from 'vitest';
import { MAP_HEIGHT, MAP_WIDTH } from '@/iso/coords';
import {
  computeReachableFromTile,
  findEdgeLandComponents,
  keepLandComponentContaining,
} from './terrainConnectivity';

function emptyMap(): string[][] {
  return Array.from({ length: MAP_HEIGHT }, () =>
    Array(MAP_WIDTH).fill('water')
  );
}

describe('terrainConnectivity', () => {
  it('splits disjoint edge-connected land into separate components', () => {
    const terrain = emptyMap();
    for (let y = 20; y < 26; y++) {
      for (let x = 0; x < 6; x++) terrain[y][x] = 'grass';
      for (let x = MAP_WIDTH - 6; x < MAP_WIDTH; x++) terrain[y][x] = 'grass';
    }
    const components = findEdgeLandComponents(terrain);
    expect(components.length).toBe(2);
  });

  it('culls land not in castle component', () => {
    const terrain = emptyMap();
    for (let y = 20; y < 26; y++) {
      for (let x = 0; x < 6; x++) terrain[y][x] = 'grass';
      for (let x = MAP_WIDTH - 6; x < MAP_WIDTH; x++) terrain[y][x] = 'grass';
    }
    const culled = keepLandComponentContaining(terrain, 2, 22);
    const west = computeReachableFromTile(culled, 2, 22);
    const east = computeReachableFromTile(culled, MAP_WIDTH - 2, 22);
    expect(west[22][2]).toBe(true);
    expect(east[22][MAP_WIDTH - 2]).toBe(false);
  });
});

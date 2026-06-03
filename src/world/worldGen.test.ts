import { describe, expect, it } from 'vitest';

import { MAP_HEIGHT, MAP_WIDTH } from '@/iso/coords';

import {
  computeReachableFromTile,
  findFrontSpawnTiles,
  getActiveFronts,
  getRaidFront,
} from '@/utils/terrainConnectivity';

import { carveInvasionRoads } from './worldGen';

import type { TerrainType } from './terrain';

function grassMap(): TerrainType[][] {
  return Array.from({ length: MAP_HEIGHT }, () =>
    Array(MAP_WIDTH).fill('grass' as TerrainType)
  );
}

function roadReachableFrom(
  terrain: TerrainType[][],
  start: { x: number; y: number }
): Set<string> {
  const seen = new Set<string>();
  const queue = [start];
  while (queue.length > 0) {
    const { x, y } = queue.shift()!;
    const k = `${x},${y}`;
    if (seen.has(k)) continue;
    if (terrain[y][x] !== 'road' && terrain[y][x] !== 'bridge') continue;
    seen.add(k);
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= MAP_WIDTH || ny >= MAP_HEIGHT) continue;
      queue.push({ x: nx, y: ny });
    }
  }
  return seen;
}

describe('carveInvasionRoads', () => {
  it('uses narrow gate entrances and roads to the castle (not full border)', () => {
    const terrain = grassMap();
    const castle = { x: 24, y: 24 };
    const reachable = computeReachableFromTile(terrain, castle.x, castle.y);
    const fronts = getActiveFronts(terrain, reachable);
    expect(fronts.length).toBeGreaterThanOrEqual(2);

    carveInvasionRoads(terrain, reachable, castle, fronts);

    expect(terrain[castle.y][castle.x]).toBe('road');

    const roadFromCastle = roadReachableFrom(terrain, castle);

    for (const front of fronts) {
      const edgeTiles = findFrontSpawnTiles(terrain, reachable, front);
      expect(edgeTiles.length).toBeGreaterThan(6);

      const roadOnEdge = edgeTiles.filter((t) => terrain[t.y][t.x] === 'road');
      expect(roadOnEdge.length).toBeGreaterThanOrEqual(1);
      expect(roadOnEdge.length).toBeLessThanOrEqual(8);

      const gateReachable = roadOnEdge.some((t) =>
        roadFromCastle.has(`${t.x},${t.y}`)
      );
      expect(gateReachable).toBe(true);
    }
  });

  it('does not pave every tile on a front edge', () => {
    const terrain = grassMap();
    const castle = { x: 24, y: 24 };
    const reachable = computeReachableFromTile(terrain, castle.x, castle.y);
    const fronts = getActiveFronts(terrain, reachable);

    carveInvasionRoads(terrain, reachable, castle, fronts);

    for (const front of fronts) {
      let edgeLand = 0;
      let edgeRoad = 0;
      for (let y = 0; y < MAP_HEIGHT; y++) {
        for (let x = 0; x < MAP_WIDTH; x++) {
          if (getRaidFront(x, y) !== front || !reachable[y][x]) continue;
          edgeLand++;
          if (terrain[y][x] === 'road') edgeRoad++;
        }
      }
      expect(edgeLand).toBeGreaterThan(10);
      expect(edgeRoad / edgeLand).toBeLessThan(0.25);
    }
  });
});

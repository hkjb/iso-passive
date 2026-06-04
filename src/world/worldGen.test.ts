import { describe, expect, it } from 'vitest';
import { inMapBounds, MAP_HEIGHT, MAP_WIDTH } from '@/iso/coords';
import { generateWorld } from '@/systems/procgen';
import {
  computeReachableFromTile,
  findFrontSpawnTiles,
  getActiveFronts,
  getRaidFront,
} from '@/utils/terrainConnectivity';
import { applyDeepWater, carveInvasionRoads } from './worldGen';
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

function countBorderDeepWater(terrain: TerrainType[][]): {
  water: number;
  deep: number;
} {
  let water = 0;
  let deep = 0;
  const mark = (x: number, y: number) => {
    const t = terrain[y][x];
    if (t !== 'water' && t !== 'deep_water') return;
    water++;
    if (t === 'deep_water') deep++;
  };
  for (let x = 0; x < MAP_WIDTH; x++) {
    mark(x, 0);
    mark(x, MAP_HEIGHT - 1);
  }
  for (let y = 0; y < MAP_HEIGHT; y++) {
    mark(0, y);
    mark(MAP_WIDTH - 1, y);
  }
  return { water, deep };
}

function deepWaterNeighborRatio(terrain: TerrainType[][]): number {
  let deep = 0;
  let withDeepNeighbor = 0;
  for (let y = 0; y < MAP_HEIGHT; y++) {
    for (let x = 0; x < MAP_WIDTH; x++) {
      if (terrain[y][x] !== 'deep_water') continue;
      deep++;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nx = x + dx;
        const ny = y + dy;
        if (!inMapBounds(nx, ny)) continue;
        if (terrain[ny][nx] === 'deep_water') {
          withDeepNeighbor++;
          break;
        }
      }
    }
  }
  return deep > 0 ? withDeepNeighbor / deep : 0;
}

function inMapBounds(x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < MAP_WIDTH && y < MAP_HEIGHT;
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

function borderWaterTouchingLand(terrain: TerrainType[][]): {
  shallow: number;
  deep: number;
} {
  let shallow = 0;
  let deep = 0;
  const mark = (x: number, y: number) => {
    const t = terrain[y][x];
    if (t !== 'water' && t !== 'deep_water') return;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = x + dx;
      const ny = y + dy;
      if (!inMapBounds(nx, ny)) continue;
      if (
        terrain[ny][nx] === 'grass' ||
        terrain[ny][nx] === 'forest' ||
        terrain[ny][nx] === 'hill'
      ) {
        if (t === 'water') shallow++;
        else deep++;
        return;
      }
    }
  };
  for (let x = 0; x < MAP_WIDTH; x++) {
    mark(x, 0);
    mark(x, MAP_HEIGHT - 1);
  }
  for (let y = 0; y < MAP_HEIGHT; y++) {
    mark(0, y);
    mark(MAP_WIDTH - 1, y);
  }
  return { shallow, deep };
}

describe('applyDeepWater', () => {
  it('deepens open ocean along the map rim', () => {
    const terrain: TerrainType[][] = Array.from({ length: MAP_HEIGHT }, () =>
      Array(MAP_WIDTH).fill('water' as TerrainType)
    );
    for (let y = 8; y < MAP_HEIGHT - 8; y++) {
      for (let x = 8; x < MAP_WIDTH - 8; x++) {
        terrain[y][x] = 'grass';
      }
    }
    applyDeepWater(terrain, 4242);
    const border = countBorderDeepWater(terrain);
    expect(border.water).toBeGreaterThan(40);
    expect(border.deep / border.water).toBeGreaterThan(0.85);
  });

  it('keeps shallow surf beside land at the rim', () => {
    const terrain: TerrainType[][] = Array.from({ length: MAP_HEIGHT }, () =>
      Array(MAP_WIDTH).fill('water' as TerrainType)
    );
    for (let y = 8; y < MAP_HEIGHT - 8; y++) {
      terrain[y][1] = 'grass';
    }
    applyDeepWater(terrain, 99);
    const surf = borderWaterTouchingLand(terrain);
    expect(surf.shallow).toBeGreaterThan(0);
  });
});

describe('generateWorld ocean', () => {
  it('uses deep open sea at borders and contiguous offshore water', () => {
    for (const seed of [4242, 99, 2026]) {
      const world = generateWorld(seed);
      const border = countBorderDeepWater(world.terrain);
      if (border.water > 20) {
        expect(border.deep / border.water).toBeGreaterThan(0.55);
      }
      expect(deepWaterNeighborRatio(world.terrain)).toBeGreaterThan(0.55);
    }
  });
});

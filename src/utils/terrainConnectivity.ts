import { MAP_WIDTH, MAP_HEIGHT, inMapBounds } from '@/iso/coords';

export type RaidFront = 'north' | 'south' | 'east' | 'west';

const MIN_FRONT_TILES = 6;
const DIRS: [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

import { isLandTerrain, type TerrainType } from '@/world/terrain';

export function isLand(terrain: string): boolean {
  return isLandTerrain(terrain as TerrainType);
}

export function getRaidFront(x: number, y: number): RaidFront | null {
  if (y === 0) return 'north';
  if (y === MAP_HEIGHT - 1) return 'south';
  if (x === 0) return 'west';
  if (x === MAP_WIDTH - 1) return 'east';
  return null;
}

function floodLand(
  terrain: string[][],
  seedX: number,
  seedY: number,
  mask?: boolean[][]
): boolean[][] {
  const reached: boolean[][] = Array.from({ length: MAP_HEIGHT }, () =>
    Array(MAP_WIDTH).fill(false)
  );
  if (!inMapBounds(seedX, seedY) || !isLand(terrain[seedY][seedX])) return reached;
  if (mask && !mask[seedY][seedX]) return reached;

  const queue: { x: number; y: number }[] = [{ x: seedX, y: seedY }];
  reached[seedY][seedX] = true;

  while (queue.length > 0) {
    const { x, y } = queue.shift()!;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx;
      const ny = y + dy;
      if (!inMapBounds(nx, ny) || reached[ny][nx] || !isLand(terrain[ny][nx])) continue;
      if (mask && !mask[ny][nx]) continue;
      reached[ny][nx] = true;
      queue.push({ x: nx, y: ny });
    }
  }

  return reached;
}

/** Land tiles connected to the map border via 4-way adjacency. */
export function computeReachableFromEdges(terrain: string[][]): boolean[][] {
  const reachable: boolean[][] = Array.from({ length: MAP_HEIGHT }, () =>
    Array(MAP_WIDTH).fill(false)
  );
  const queue: { x: number; y: number }[] = [];

  const trySeed = (x: number, y: number) => {
    if (!inMapBounds(x, y) || reachable[y][x]) return;
    if (!isLand(terrain[y][x])) return;
    reachable[y][x] = true;
    queue.push({ x, y });
  };

  for (let x = 0; x < MAP_WIDTH; x++) {
    trySeed(x, 0);
    trySeed(x, MAP_HEIGHT - 1);
  }
  for (let y = 0; y < MAP_HEIGHT; y++) {
    trySeed(0, y);
    trySeed(MAP_WIDTH - 1, y);
  }

  while (queue.length > 0) {
    const { x, y } = queue.shift()!;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx;
      const ny = y + dy;
      if (!inMapBounds(nx, ny) || reachable[ny][nx] || !isLand(terrain[ny][nx])) continue;
      reachable[ny][nx] = true;
      queue.push({ x: nx, y: ny });
    }
  }

  return reachable;
}

/** Land connected to a single seed tile (castle / town). */
export function computeReachableFromTile(
  terrain: string[][],
  tileX: number,
  tileY: number
): boolean[][] {
  return floodLand(terrain, tileX, tileY);
}

export interface LandComponent {
  size: number;
  tiles: { x: number; y: number }[];
  reachable: boolean[][];
}

/** Connected land components among edge-touching land only. */
export function findEdgeLandComponents(terrain: string[][]): LandComponent[] {
  const edgeReachable = computeReachableFromEdges(terrain);
  const visited: boolean[][] = Array.from({ length: MAP_HEIGHT }, () =>
    Array(MAP_WIDTH).fill(false)
  );
  const components: LandComponent[] = [];

  for (let y = 0; y < MAP_HEIGHT; y++) {
    for (let x = 0; x < MAP_WIDTH; x++) {
      if (visited[y][x] || !edgeReachable[y][x] || !isLand(terrain[y][x])) continue;
      const reachable = floodLand(terrain, x, y, edgeReachable);
      const tiles: { x: number; y: number }[] = [];
      for (let ty = 0; ty < MAP_HEIGHT; ty++) {
        for (let tx = 0; tx < MAP_WIDTH; tx++) {
          if (reachable[ty][tx]) {
            visited[ty][tx] = true;
            tiles.push({ x: tx, y: ty });
          }
        }
      }
      components.push({ size: tiles.length, tiles, reachable });
    }
  }

  return components.sort((a, b) => b.size - a.size);
}

export function cullUnreachableLand(terrain: string[][]): string[][] {
  const reachable = computeReachableFromEdges(terrain);
  const out = terrain.map((row) => [...row]);
  for (let y = 0; y < MAP_HEIGHT; y++) {
    for (let x = 0; x < MAP_WIDTH; x++) {
      if (isLand(out[y][x]) && !reachable[y][x]) {
        out[y][x] = 'water';
      }
    }
  }
  return out;
}

/** Keep only land in the same component as (tileX, tileY). */
export function keepLandComponentContaining(
  terrain: string[][],
  tileX: number,
  tileY: number
): string[][] {
  const component = computeReachableFromTile(terrain, tileX, tileY);
  const out = terrain.map((row) => [...row]);
  for (let y = 0; y < MAP_HEIGHT; y++) {
    for (let x = 0; x < MAP_WIDTH; x++) {
      if (isLand(out[y][x]) && !component[y][x]) {
        out[y][x] = 'water';
      }
    }
  }
  return out;
}

export function countReachableLand(reachable: boolean[][]): number {
  let n = 0;
  for (let y = 0; y < MAP_HEIGHT; y++) {
    for (let x = 0; x < MAP_WIDTH; x++) {
      if (reachable[y][x]) n++;
    }
  }
  return n;
}

export function countFrontTiles(
  terrain: string[][],
  reachable: boolean[][],
  front: RaidFront
): number {
  let n = 0;
  for (let y = 0; y < MAP_HEIGHT; y++) {
    for (let x = 0; x < MAP_WIDTH; x++) {
      if (getRaidFront(x, y) !== front) continue;
      if (reachable[y][x] && isLand(terrain[y][x])) n++;
    }
  }
  return n;
}

/** Map must be invadable from two axes on the town-connected landmass. */
export function hasTwoAxisFronts(terrain: string[][], reachable: boolean[][]): boolean {
  const north = countFrontTiles(terrain, reachable, 'north') >= MIN_FRONT_TILES;
  const south = countFrontTiles(terrain, reachable, 'south') >= MIN_FRONT_TILES;
  const east = countFrontTiles(terrain, reachable, 'east') >= MIN_FRONT_TILES;
  const west = countFrontTiles(terrain, reachable, 'west') >= MIN_FRONT_TILES;
  const ns = north || south;
  const ew = east || west;
  return ns && ew;
}

export function getActiveFronts(
  terrain: string[][],
  reachable: boolean[][]
): RaidFront[] {
  const fronts: RaidFront[] = [];
  for (const f of ['north', 'south', 'east', 'west'] as RaidFront[]) {
    if (countFrontTiles(terrain, reachable, f) >= MIN_FRONT_TILES) {
      fronts.push(f);
    }
  }
  return fronts;
}

export function findEdgeSpawnTiles(
  terrain: string[][],
  reachable: boolean[][]
): { x: number; y: number }[] {
  const tiles: { x: number; y: number }[] = [];
  const seen = new Set<string>();

  const add = (x: number, y: number) => {
    const key = `${x},${y}`;
    if (seen.has(key)) return;
    if (!inMapBounds(x, y) || !reachable[y][x] || !isLand(terrain[y][x])) return;
    seen.add(key);
    tiles.push({ x, y });
  };

  for (let x = 0; x < MAP_WIDTH; x++) {
    add(x, 0);
    add(x, MAP_HEIGHT - 1);
  }
  for (let y = 1; y < MAP_HEIGHT - 1; y++) {
    add(0, y);
    add(MAP_WIDTH - 1, y);
  }

  return tiles;
}

export function findFrontSpawnTiles(
  terrain: string[][],
  reachable: boolean[][],
  front: RaidFront
): { x: number; y: number }[] {
  return findEdgeSpawnTiles(terrain, reachable).filter(
    (t) => getRaidFront(t.x, t.y) === front
  );
}

export const FRONT_LABELS: Record<RaidFront, string> = {
  north: 'sunrise march',
  south: 'sunset march',
  east: 'east march',
  west: 'west march',
};

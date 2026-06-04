import { tileRand } from '@/graphics/terrainVisual';
import type { TerrainType } from './terrain';

const ORTH: [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

function gridSize(terrain: TerrainType[][]): { w: number; h: number } {
  const h = terrain.length;
  const w = h > 0 ? terrain[0].length : 0;
  return { w, h };
}

function inGrid(x: number, y: number, w: number, h: number): boolean {
  return x >= 0 && y >= 0 && x < w && y < h;
}

function isOceanWater(t: TerrainType): boolean {
  return t === 'water' || t === 'deep_water';
}

/** Ocean cells connected to the map rim (excludes inland lakes). */
export function buildCoastalOceanMask(terrain: TerrainType[][]): boolean[][] {
  const { w, h } = gridSize(terrain);
  const coastal = Array.from({ length: h }, () => Array(w).fill(false));
  const seen = Array.from({ length: h }, () => Array(w).fill(false));
  const queue: [number, number][] = [];

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!isOceanWater(terrain[y][x])) continue;
      const onMapEdge = x === 0 || y === 0 || x === w - 1 || y === h - 1;
      if (onMapEdge) queue.push([x, y]);
    }
  }

  while (queue.length > 0) {
    const [x, y] = queue.shift()!;
    if (seen[y][x]) continue;
    seen[y][x] = true;
    coastal[y][x] = true;
    for (const [dx, dy] of ORTH) {
      const nx = x + dx;
      const ny = y + dy;
      if (!inGrid(nx, ny, w, h) || seen[ny][nx]) continue;
      if (!isOceanWater(terrain[ny][nx])) continue;
      queue.push([nx, ny]);
    }
  }

  return coastal;
}

function touchesCoastalOcean(
  x: number,
  y: number,
  coastal: boolean[][],
  w: number,
  h: number
): boolean {
  for (const [dx, dy] of ORTH) {
    const nx = x + dx;
    const ny = y + dy;
    if (!inGrid(nx, ny, w, h)) continue;
    if (coastal[ny][nx]) return true;
  }
  return false;
}

function touchesRiver(
  terrain: TerrainType[][],
  x: number,
  y: number,
  w: number,
  h: number
): boolean {
  for (const [dx, dy] of ORTH) {
    const nx = x + dx;
    const ny = y + dy;
    if (!inGrid(nx, ny, w, h)) continue;
    if (terrain[ny][nx] === 'river') return true;
  }
  return false;
}

/**
 * Paint sandy beach on low coastal grass (one tile from open sea).
 * Skips river banks, inland lakes, cliffs, and patchy stretches for variety.
 */
export function applyCoastalBeaches(
  terrain: TerrainType[][],
  heights: number[][] | null,
  seaLevel: number,
  seed = 0
): void {
  const { w, h } = gridSize(terrain);
  const coastal = buildCoastalOceanMask(terrain);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (terrain[y][x] !== 'grass') continue;
      if (!touchesCoastalOcean(x, y, coastal, w, h)) continue;
      if (touchesRiver(terrain, x, y, w, h)) continue;

      if (heights && heights[y][x] >= seaLevel + 0.22) continue;

      // Leave occasional grass tongues so not every shoreline tile is sand.
      if (tileRand(x, y, seed + 41) < 0.14) continue;

      terrain[y][x] = 'beach';
    }
  }
}

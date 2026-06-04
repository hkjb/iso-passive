import { MAP_WIDTH, MAP_HEIGHT, inMapBounds } from '@/iso/coords';
import { findTilePathWithCost } from '@/utils/pathfinding';
import { tileRand } from '@/graphics/terrainVisual';
import { isRoadTerrain, type TerrainType } from './terrain';

function canCarveRiver(t: TerrainType): boolean {
  return (
    t === 'grass' ||
    t === 'hill' ||
    t === 'forest' ||
    t === 'mountain'
  );
}

function isOpenWater(t: TerrainType): boolean {
  return t === 'water' || t === 'deep_water';
}

/** Elevation used for downhill routing (higher = upstream). */
export function tileElevationForRiver(
  terrain: TerrainType[][],
  heights: number[][],
  seaLevel: number,
  x: number,
  y: number
): number {
  const t = terrain[y][x];
  const h = heights[y]?.[x] ?? seaLevel;
  if (isOpenWater(t)) return seaLevel - 0.35;
  if (t === 'mountain') return h + 0.12;
  if (t === 'hill') return h + 0.04;
  if (t === 'river') return seaLevel + 0.05;
  return h;
}

function paintRiverTile(terrain: TerrainType[][], x: number, y: number): void {
  if (!inMapBounds(x, y)) return;
  const t = terrain[y][x];
  if (t === 'road') terrain[y][x] = 'bridge';
  else if (canCarveRiver(t) || t === 'river') terrain[y][x] = 'river';
}

function paintEstuary(
  terrain: TerrainType[][],
  mouth: { x: number; y: number }
): void {
  let painted = 0;
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    if (painted >= 2) break;
    const nx = mouth.x + dx;
    const ny = mouth.y + dy;
    if (!inMapBounds(nx, ny)) continue;
    const t = terrain[ny][nx];
    if (t === 'water') {
      terrain[ny][nx] = 'river';
      painted++;
    }
  }
}

function findRiverShoreMouths(
  terrain: TerrainType[][],
  townReachable: boolean[][]
): { x: number; y: number }[] {
  const mouths: { x: number; y: number }[] = [];
  for (let y = 0; y < MAP_HEIGHT; y++) {
    for (let x = 0; x < MAP_WIDTH; x++) {
      if (!townReachable[y][x]) continue;
      if (!canCarveRiver(terrain[y][x]) && !isRoadTerrain(terrain[y][x])) continue;
      let touchesWater = false;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nx = x + dx;
        const ny = y + dy;
        if (!inMapBounds(nx, ny)) continue;
        if (isOpenWater(terrain[ny][nx])) touchesWater = true;
      }
      if (touchesWater) mouths.push({ x, y });
    }
  }
  return mouths;
}

function pickMountainSources(
  terrain: TerrainType[][],
  heights: number[][],
  seaLevel: number,
  townReachable: boolean[][],
  seed: number,
  maxRivers: number
): { x: number; y: number }[] {
  const candidates: { x: number; y: number; elev: number }[] = [];
  for (let y = 1; y < MAP_HEIGHT - 1; y++) {
    for (let x = 1; x < MAP_WIDTH - 1; x++) {
      if (!townReachable[y][x]) continue;
      if (terrain[y][x] !== 'mountain') continue;
      candidates.push({
        x,
        y,
        elev: tileElevationForRiver(terrain, heights, seaLevel, x, y),
      });
    }
  }
  candidates.sort((a, b) => b.elev - a.elev);

  const picked: { x: number; y: number }[] = [];
  const minSpacing = 9;
  for (const c of candidates) {
    if (picked.length >= maxRivers) break;
    const tooClose = picked.some(
      (p) => Math.abs(p.x - c.x) + Math.abs(p.y - c.y) < minSpacing
    );
    if (tooClose) continue;
    if ((c.x * 17 + c.y * 31 + seed) % 5 === 0 && picked.length > 0) continue;
    picked.push({ x: c.x, y: c.y });
  }
  return picked;
}

function addRiverMeanders(
  terrain: TerrainType[][],
  path: { x: number; y: number }[],
  pathSeed: number
): void {
  for (const step of path) {
    if (tileRand(step.x, step.y, pathSeed + 11) > 0.26) continue;
    const laterals = [
      { x: step.x + 1, y: step.y },
      { x: step.x - 1, y: step.y },
      { x: step.x, y: step.y + 1 },
      { x: step.x, y: step.y - 1 },
    ];
    const d = laterals[Math.floor(tileRand(step.x, step.y, pathSeed + 12) * 4)];
    if (!inMapBounds(d.x, d.y)) continue;
    if (canCarveRiver(terrain[d.y][d.x])) paintRiverTile(terrain, d.x, d.y);
  }
}

function carveRiverPath(
  terrain: TerrainType[][],
  heights: number[][],
  seaLevel: number,
  source: { x: number; y: number },
  path: { x: number; y: number }[],
  mouth: { x: number; y: number },
  pathSeed: number
): void {
  const steps = [source, ...path, mouth];
  const sourceElev = heights[source.y][source.x];
  const mouthElev = seaLevel + 0.07;

  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    paintRiverTile(terrain, step.x, step.y);
    const t = steps.length <= 1 ? 1 : i / (steps.length - 1);
    heights[step.y][step.x] = sourceElev * (1 - t) + mouthElev * t;
  }
  addRiverMeanders(terrain, path, pathSeed);
  paintEstuary(terrain, mouth);
}

/**
 * Carve rivers as terrain tiles (blocked for units; bridges at roads).
 * Paths run downhill from mountains to the nearest reachable shore.
 */
export function carveRivers(
  terrain: TerrainType[][],
  townReachable: boolean[][],
  heights: number[][],
  seaLevel: number,
  seed: number,
  castleTile?: { x: number; y: number }
): void {
  const mouths = findRiverShoreMouths(terrain, townReachable);
  if (mouths.length === 0) return;

  const maxRivers = Math.min(3, Math.max(1, Math.floor(mouths.length / 80)));
  const sources = pickMountainSources(
    terrain,
    heights,
    seaLevel,
    townReachable,
    seed,
    maxRivers
  );
  if (sources.length === 0) return;

  const usedMouths = new Set<string>();

  for (let r = 0; r < sources.length; r++) {
    const src = sources[r];
    const pathSeed = (seed + r * 313) >>> 0;

    const moveCost = (x: number, y: number) => {
      if (!inMapBounds(x, y) || !townReachable[y][x]) return 999;
      const t = terrain[y][x];
      if (isOpenWater(t)) return 999;
      if (
        !canCarveRiver(t) &&
        !isRoadTerrain(t) &&
        t !== 'river' &&
        t !== 'bridge'
      ) {
        return 999;
      }

      const elev = tileElevationForRiver(terrain, heights, seaLevel, x, y);
      let cost = 2 + Math.max(0, elev - seaLevel) * 22;
      if (t === 'forest') cost += 1.2;
      if (isRoadTerrain(t)) cost = 2.8;
      cost += tileRand(x, y, pathSeed) * 2.4;

      if (castleTile) {
        const d =
          Math.abs(x - castleTile.x) + Math.abs(y - castleTile.y);
        if (d < 4) cost += 35;
      }
      return cost;
    };

    let bestPath: { x: number; y: number }[] = [];
    let bestMouth: { x: number; y: number } | null = null;

    const mouthSample = mouths.filter((_, i) => (i + pathSeed) % 3 === 0);
    const mouthList = mouthSample.length > 0 ? mouthSample : mouths;

    for (const mouth of mouthList) {
      const mk = `${mouth.x},${mouth.y}`;
      if (usedMouths.has(mk)) continue;
      const path = findTilePathWithCost(
        src.x,
        src.y,
        mouth.x,
        mouth.y,
        moveCost,
        4500
      );
      if (path.length === 0) continue;
      if (!bestPath.length || path.length < bestPath.length) {
        bestPath = path;
        bestMouth = mouth;
      }
    }

    if (!bestMouth || bestPath.length < 6) continue;

    carveRiverPath(
      terrain,
      heights,
      seaLevel,
      src,
      bestPath,
      bestMouth,
      pathSeed
    );
    usedMouths.add(`${bestMouth.x},${bestMouth.y}`);
  }
}

export function countTerrain(
  terrain: TerrainType[][],
  type: TerrainType
): number {
  let n = 0;
  for (const row of terrain) {
    for (const cell of row) {
      if (cell === type) n++;
    }
  }
  return n;
}

/** True when some river tile touches mountain upstream and open water downstream. */
export function riversLinkMountainsToSea(
  terrain: TerrainType[][],
  _townReachable: boolean[][]
): boolean {
  let riverNearMountain = false;
  let riverNearWater = false;

  for (let y = 0; y < MAP_HEIGHT; y++) {
    for (let x = 0; x < MAP_WIDTH; x++) {
      if (terrain[y][x] !== 'river') continue;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nx = x + dx;
        const ny = y + dy;
        if (!inMapBounds(nx, ny)) continue;
        const t = terrain[ny][nx];
        if (t === 'mountain') riverNearMountain = true;
        if (isOpenWater(t) || t === 'river') riverNearWater = true;
      }
    }
  }

  return (
    riverNearMountain &&
    riverNearWater &&
    countTerrain(terrain, 'river') >= 8
  );
}

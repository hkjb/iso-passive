import { MAP_WIDTH, MAP_HEIGHT, inMapBounds } from '@/iso/coords';
import { fbm } from '@/utils/noise';
import {
  computeReachableFromTile,
  countReachableLand,
  cullUnreachableLand,
  findEdgeLandComponents,
  getActiveFronts,
  hasTwoAxisFronts,
  isLand,
  keepLandComponentContaining,
  type RaidFront,
} from '@/utils/terrainConnectivity';
import { isRoadTerrain, type TerrainType } from '@/world/terrain';
import { applyCoastalBeaches } from '@/world/beaches';
import {
  applyDeepWater,
  carveInvasionRoads,
  carveRivers,
  scatterAncientPathRemnants,
  placeWorldPois,
} from '@/world/worldGen';
import type { WorldPoi } from '@/world/poi';
import { createBuilding, type Building } from '@/entities/Building';

export type { TerrainType };

export interface ProcGenResult {
  terrain: TerrainType[][];
  /** Land connected to the town (castle) — used for raids and building. */
  townReachable: boolean[][];
  invasionFronts: RaidFront[];
  castleTile: { x: number; y: number };
  buildings: Building[];
  pois: WorldPoi[];
  seed: number;
  /** Height field for shoreline/lowland/hilltop rendering. */
  heights: number[][];
  seaLevel: number;
}

const MIN_REACHABLE_LAND = 280;
const TARGET_WATER_FRAC = 0.3;

/** Sea level placed at the Nth percentile of heights so ~30% of tiles flood. */
function computeSeaLevel(heights: number[][], waterFrac = TARGET_WATER_FRAC): number {
  const flat: number[] = [];
  for (const row of heights) for (const h of row) flat.push(h);
  flat.sort((a, b) => a - b);
  const idx = Math.min(flat.length - 1, Math.floor(flat.length * waterFrac));
  return flat[idx];
}

/** Land bands are placed relative to sea level so proportions stay stable. */
function terrainFromHeight(h: number, seaLevel: number): TerrainType {
  if (h < seaLevel) return 'water';
  if (h < seaLevel + 0.12) return 'grass';
  if (h < seaLevel + 0.34) return 'forest';
  return 'hill';
}

/** Ridged noise — high along thin contour lines, producing chain-like ranges. */
function ridgeValue(x: number, y: number, seed: number): number {
  const n = fbm((x / MAP_WIDTH) * 2.6, (y / MAP_HEIGHT) * 2.6, 4, seed + 5077);
  return 1 - Math.abs(n * 2 - 1);
}

const MAX_MOUNTAIN_TILES = 96;

/**
 * Place impassable mountain peaks along ridges on high ground. Runs after roads
 * and rivers so connectivity checks already passed; skips transport tiles.
 */
function applyMountains(
  terrain: TerrainType[][],
  heights: number[][],
  seaLevel: number,
  seed: number,
  castleTile: { x: number; y: number }
): void {
  const candidates: { x: number; y: number; score: number }[] = [];
  const highland = seaLevel + 0.12;

  for (let y = 0; y < MAP_HEIGHT; y++) {
    for (let x = 0; x < MAP_WIDTH; x++) {
      const t = terrain[y][x];
      if (!isLand(t) || isRoadTerrain(t) || t === 'river' || t === 'bridge') {
        continue;
      }
      if (t !== 'forest' && t !== 'hill' && t !== 'grass') continue;
      if (heights[y][x] < highland) continue;

      const distCastle = Math.abs(x - castleTile.x) + Math.abs(y - castleTile.y);
      if (distCastle < 5) continue;

      const ridge = ridgeValue(x, y, seed);
      const lift = heights[y][x] - seaLevel;
      const score = ridge * 1.15 + lift * 0.85;
      if (score < 0.62) continue;

      candidates.push({ x, y, score });
    }
  }

  candidates.sort((a, b) => b.score - a.score);

  let placed = 0;
  for (const c of candidates) {
    if (placed >= MAX_MOUNTAIN_TILES) break;
    terrain[c.y][c.x] = 'mountain';
    placed++;
  }
}

/** Keep a buildable ring of land around the castle clear of mountains. */
function clearMountainsNear(
  terrain: TerrainType[][],
  cx: number,
  cy: number,
  radius = 3
): void {
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const tx = cx + dx;
      const ty = cy + dy;
      if (!inMapBounds(tx, ty)) continue;
      if (terrain[ty][tx] === 'mountain') terrain[ty][tx] = 'hill';
    }
  }
}

/** Wobbled distance to map rim — breaks perfect rectangular coastlines. */
function wobbledBorderDistance(
  x: number,
  y: number,
  seed: number,
  amplitude = 9
): number {
  const raw = Math.min(x, y, MAP_WIDTH - 1 - x, MAP_HEIGHT - 1 - y);
  const wobble = (fbm((x / MAP_WIDTH) * 4.2, (y / MAP_HEIGHT) * 4.2, 3, seed + 7711) - 0.5) * amplitude;
  return Math.max(0, raw + wobble);
}

/** Pull height down near the sea rim so ocean meets the map edge organically. */
function coastalShelfDepression(x: number, y: number, seed: number): number {
  const d = wobbledBorderDistance(x, y, seed, 10);
  const shelf = 18;
  if (d >= shelf) return 0;
  const t = 1 - d / shelf;
  return -0.42 * t * t;
}

/** Extra lift on N/S and E/W rims so two invasion axes stay open. */
function axisCorridorBoost(x: number, y: number): number {
  const cx = (x / MAP_WIDTH - 0.5) * 2;
  const cy = (y / MAP_HEIGHT - 0.5) * 2;
  const rim = Math.max(Math.abs(cx), Math.abs(cy));
  if (rim < 0.82) return 0;
  return (rim - 0.82) * 0.2;
}

function generateHeightMap(seed: number): number[][] {
  const heights: number[][] = [];
  for (let y = 0; y < MAP_HEIGHT; y++) {
    const row: number[] = [];
    for (let x = 0; x < MAP_WIDTH; x++) {
      const nx = x / MAP_WIDTH;
      const ny = y / MAP_HEIGHT;
      const h =
        fbm(nx * 3.2, ny * 3.2, 5, seed) +
        coastalShelfDepression(x, y, seed) +
        axisCorridorBoost(x, y);
      row.push(h);
    }
    heights.push(row);
  }
  return heights;
}

function heightsToTerrain(heights: number[][], seaLevel: number): TerrainType[][] {
  return heights.map((row) => row.map((h) => terrainFromHeight(h, seaLevel)));
}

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
      if (!inMapBounds(tx, ty)) continue;
      if (terrain[ty][tx] === type) n++;
    }
  }
  return n;
}

/** Moisture + smoothing so forests form large contiguous patches. */
function growForests(terrain: TerrainType[][], seed: number): TerrainType[][] {
  const out = terrain.map((row) => [...row]);

  for (let y = 0; y < MAP_HEIGHT; y++) {
    for (let x = 0; x < MAP_WIDTH; x++) {
      if (out[y][x] === 'water') continue;
      const moisture = fbm(x / MAP_WIDTH * 4.5, y / MAP_HEIGHT * 4.5, 4, seed + 31);
      if (out[y][x] === 'grass' && moisture > 0.56) {
        out[y][x] = 'forest';
      }
    }
  }

  for (let pass = 0; pass < 3; pass++) {
    const next = out.map((row) => [...row]);
    for (let y = 0; y < MAP_HEIGHT; y++) {
      for (let x = 0; x < MAP_WIDTH; x++) {
        const t = out[y][x];
        if (t === 'water' || t === 'hill') continue;
        const forestN = countTerrainNeighbors(out, x, y, 'forest');
        if (forestN >= 5) next[y][x] = 'forest';
        else if (t === 'forest' && forestN >= 3) next[y][x] = 'forest';
        else if (t === 'grass' && forestN >= 4) next[y][x] = 'forest';
      }
    }
    for (let y = 0; y < MAP_HEIGHT; y++) {
      for (let x = 0; x < MAP_WIDTH; x++) {
        out[y][x] = next[y][x];
      }
    }
  }

  return out;
}

/** Sparse meadows inside large forest blobs. */
function carveForestClearings(terrain: TerrainType[][], seed: number): void {
  for (let y = 0; y < MAP_HEIGHT; y++) {
    for (let x = 0; x < MAP_WIDTH; x++) {
      if (terrain[y][x] !== 'forest') continue;
      const forestN = countTerrainNeighbors(terrain, x, y, 'forest');
      if (forestN < 6) continue;
      const r = ((x * 92837111) ^ (y * 689287499) ^ (seed * 131)) >>> 0;
      if ((r % 997) > 42) continue;
      terrain[y][x] = 'grass';
    }
  }
}

/** Small grass hillocks from height noise (reads as rolling terrain). */
function scatterGrassHillocks(
  terrain: TerrainType[][],
  heights: number[][],
  seaLevel: number,
  seed: number
): void {
  for (let y = 1; y < MAP_HEIGHT - 1; y++) {
    for (let x = 1; x < MAP_WIDTH - 1; x++) {
      if (terrain[y][x] !== 'grass') continue;
      const h = heights[y][x];
      if (h < seaLevel + 0.2 || h > seaLevel + 0.38) continue;
      const bump = fbm(x / 9, y / 9, 2, seed + 8801);
      if (bump > 0.68 && ridgeValue(x, y, seed) > 0.55) {
        terrain[y][x] = 'hill';
      }
    }
  }
}

function countGrassForestNeighbors(
  terrain: TerrainType[][],
  reachable: boolean[][],
  x: number,
  y: number
): { grass: number; forest: number } {
  let grass = 0;
  let forest = 0;
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      if (dx === 0 && dy === 0) continue;
      const tx = x + dx;
      const ty = y + dy;
      if (!inMapBounds(tx, ty) || !reachable[ty][tx]) continue;
      const t = terrain[ty][tx];
      if (t === 'grass') grass++;
      else if (t === 'forest') forest++;
    }
  }
  return { grass, forest };
}

function pickCastleTile(
  terrain: TerrainType[][],
  reachable: boolean[][]
): { x: number; y: number } | null {
  const cx = MAP_WIDTH / 2;
  const cy = MAP_HEIGHT / 2;
  let bestScore = -Infinity;
  let best: { x: number; y: number } | null = null;

  for (let y = 4; y < MAP_HEIGHT - 4; y++) {
    for (let x = 4; x < MAP_WIDTH - 4; x++) {
      if (!reachable[y][x]) continue;
      if (terrain[y][x] !== 'grass') continue;

      const distCenter = Math.abs(x - cx) + Math.abs(y - cy);
      const flatNeighbors = countReachableLandNeighbors(terrain, reachable, x, y);
      const { grass, forest } = countGrassForestNeighbors(terrain, reachable, x, y);
      const score =
        flatNeighbors * 4 +
        grass * 0.6 +
        forest * 0.35 -
        distCenter * 0.35;
      if (score > bestScore) {
        bestScore = score;
        best = { x, y };
      }
    }
  }
  return best;
}

const CASTLE_ENVIRONS_RADIUS = 11;
const CASTLE_PLAINS_RADIUS = 4;
const CASTLE_MAX_NEAR_HILLS = 2;

function castleEnvironsDist(
  x: number,
  y: number,
  cx: number,
  cy: number
): number {
  return Math.abs(x - cx) + Math.abs(y - cy);
}

function isCastleEnvironsProtected(t: TerrainType): boolean {
  return (
    t === 'water' ||
    t === 'river' ||
    t === 'bridge' ||
    t === 'mountain' ||
    isRoadTerrain(t)
  );
}

/** Plains around the castle and a contiguous forest belt; strip most hills from the hub. */
function shapeCastleEnvirons(
  terrain: TerrainType[][],
  castleTile: { x: number; y: number },
  seed: number
): void {
  const { x: cx, y: cy } = castleTile;
  const split =
    (((seed * 131) ^ (cx * 17) ^ (cy * 23)) & 3) === 0
      ? { dx: 1, dy: 0 }
      : (((seed * 131) ^ (cx * 17) ^ (cy * 23)) & 3) === 1
        ? { dx: 0, dy: 1 }
        : (((seed * 131) ^ (cx * 17) ^ (cy * 23)) & 3) === 2
          ? { dx: 1, dy: 1 }
          : { dx: 1, dy: -1 };

  const target: TerrainType[][] = terrain.map((row) => [...row]);

  for (let y = 0; y < MAP_HEIGHT; y++) {
    for (let x = 0; x < MAP_WIDTH; x++) {
      const d = castleEnvironsDist(x, y, cx, cy);
      if (d > CASTLE_ENVIRONS_RADIUS) continue;
      const t = terrain[y][x];
      if (isCastleEnvironsProtected(t)) continue;

      if (d <= CASTLE_PLAINS_RADIUS) {
        target[y][x] = 'grass';
        continue;
      }

      const side = (x - cx) * split.dx + (y - cy) * split.dy;
      const jitter =
        (fbm(x / 7, y / 7, 2, seed + 4409) - 0.5) * 3.5;
      target[y][x] = side + jitter >= 0 ? 'forest' : 'grass';
    }
  }

  for (let pass = 0; pass < 2; pass++) {
    const next = target.map((row) => [...row]);
    for (let y = 0; y < MAP_HEIGHT; y++) {
      for (let x = 0; x < MAP_WIDTH; x++) {
        const d = castleEnvironsDist(x, y, cx, cy);
        if (d > CASTLE_ENVIRONS_RADIUS || d <= CASTLE_PLAINS_RADIUS) continue;
        if (isCastleEnvironsProtected(terrain[y][x])) continue;
        const forestN = countTerrainNeighbors(target, x, y, 'forest');
        const grassN = countTerrainNeighbors(target, x, y, 'grass');
        if (forestN >= 5) next[y][x] = 'forest';
        else if (grassN >= 5) next[y][x] = 'grass';
        else if (forestN > grassN) next[y][x] = 'forest';
      }
    }
    for (let y = 0; y < MAP_HEIGHT; y++) {
      for (let x = 0; x < MAP_WIDTH; x++) {
        if (castleEnvironsDist(x, y, cx, cy) <= CASTLE_ENVIRONS_RADIUS) {
          if (!isCastleEnvironsProtected(terrain[y][x])) {
            target[y][x] = next[y][x];
          }
        }
      }
    }
  }

  for (let y = 0; y < MAP_HEIGHT; y++) {
    for (let x = 0; x < MAP_WIDTH; x++) {
      const d = castleEnvironsDist(x, y, cx, cy);
      if (d > CASTLE_ENVIRONS_RADIUS) continue;
      if (isCastleEnvironsProtected(terrain[y][x])) continue;
      terrain[y][x] = target[y][x];
    }
  }

  let hillsPlaced = 0;
  for (let y = 0; y < MAP_HEIGHT; y++) {
    for (let x = 0; x < MAP_WIDTH; x++) {
      const d = castleEnvironsDist(x, y, cx, cy);
      if (d < 8 || d > CASTLE_ENVIRONS_RADIUS) continue;
      if (terrain[y][x] !== 'grass') continue;
      if (hillsPlaced >= CASTLE_MAX_NEAR_HILLS) continue;
      const r = ((x * 92837111) ^ (y * 689287499) ^ (seed * 131)) >>> 0;
      if ((r % 1000) > 18) continue;
      if (ridgeValue(x, y, seed) < 0.58) continue;
      terrain[y][x] = 'hill';
      hillsPlaced++;
    }
  }
}

function countReachableLandNeighbors(
  terrain: TerrainType[][],
  reachable: boolean[][],
  x: number,
  y: number
): number {
  let n = 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue;
      const tx = x + dx;
      const ty = y + dy;
      if (inMapBounds(tx, ty) && reachable[ty][tx] && isLand(terrain[ty][tx])) n++;
    }
  }
  return n;
}

function canPlaceStarterBuilding(
  terrain: TerrainType[][],
  reachable: boolean[][],
  tx: number,
  ty: number,
  occupied: Set<string>,
  avoidRoad: boolean
): boolean {
  if (!inMapBounds(tx, ty) || occupied.has(`${tx},${ty}`)) return false;
  if (!reachable[ty][tx] || !isLand(terrain[ty][tx])) return false;
  if (avoidRoad && isRoadTerrain(terrain[ty][tx])) return false;
  return true;
}

function placeStarterAtOffsets(
  terrain: TerrainType[][],
  reachable: boolean[][],
  castleTile: { x: number; y: number },
  type: 'farm' | 'house' | 'graveyard',
  offsets: { dx: number; dy: number }[],
  occupied: Set<string>,
  avoidRoad: boolean
): Building | null {
  for (const { dx, dy } of offsets) {
    const tx = castleTile.x + dx;
    const ty = castleTile.y + dy;
    if (!canPlaceStarterBuilding(terrain, reachable, tx, ty, occupied, avoidRoad)) {
      continue;
    }
    occupied.add(`${tx},${ty}`);
    return createBuilding(type, tx, ty);
  }
  return null;
}

function placeStartingBuildings(
  terrain: TerrainType[][],
  reachable: boolean[][],
  castleTile: { x: number; y: number }
): Building[] {
  const buildings: Building[] = [
    createBuilding('castle', castleTile.x, castleTile.y),
  ];
  // Buildings never overwrite road/bridge tiles (castle sits on the highway).

  const occupied = new Set([`${castleTile.x},${castleTile.y}`]);

  const farmOffsets = [
    { dx: 2, dy: 0 },
    { dx: -2, dy: 0 },
    { dx: 0, dy: 2 },
    { dx: 0, dy: -2 },
    { dx: 2, dy: 1 },
    { dx: -2, dy: -1 },
    { dx: 1, dy: 2 },
    { dx: -1, dy: 2 },
    { dx: 2, dy: -1 },
    { dx: -2, dy: -1 },
    { dx: 3, dy: 0 },
    { dx: -3, dy: 0 },
    { dx: 0, dy: 3 },
    { dx: 0, dy: -3 },
    { dx: 1, dy: 0 },
    { dx: -1, dy: 0 },
    { dx: 0, dy: 1 },
    { dx: 0, dy: -1 },
  ];
  const farm = placeStarterAtOffsets(
    terrain,
    reachable,
    castleTile,
    'farm',
    farmOffsets,
    occupied,
    true
  );
  if (farm) buildings.push(farm);

  const houseOffsets = [
    { dx: 0, dy: 2 },
    { dx: 0, dy: -2 },
    { dx: 2, dy: 1 },
    { dx: -2, dy: 1 },
    { dx: 1, dy: 2 },
    { dx: -1, dy: 2 },
    { dx: 2, dy: -1 },
    { dx: -2, dy: -1 },
    { dx: 3, dy: 1 },
    { dx: -3, dy: 1 },
  ];
  const house = placeStarterAtOffsets(
    terrain,
    reachable,
    castleTile,
    'house',
    houseOffsets,
    occupied,
    true
  );
  if (house) buildings.push(house);

  const graveOffsets = [
    { dx: -2, dy: 2 },
    { dx: 2, dy: -2 },
    { dx: -3, dy: 0 },
    { dx: 0, dy: -3 },
    { dx: 3, dy: 0 },
    { dx: 0, dy: 3 },
  ];
  const grave = placeStarterAtOffsets(
    terrain,
    reachable,
    castleTile,
    'graveyard',
    graveOffsets,
    occupied,
    true
  );
  if (grave) buildings.push(grave);

  return buildings;
}

export function generateWorld(seed = Date.now() % 100000): ProcGenResult {
  for (let attempt = 0; attempt < 16; attempt++) {
    const trySeed = seed + attempt * 7919;
    const heights = generateHeightMap(trySeed);
    const seaLevel = computeSeaLevel(heights);
    let terrain = growForests(heightsToTerrain(heights, seaLevel), trySeed);
    carveForestClearings(terrain, trySeed);
    scatterGrassHillocks(terrain, heights, seaLevel, trySeed);
    terrain = cullUnreachableLand(terrain) as TerrainType[][];

    const components = findEdgeLandComponents(terrain);
    if (components.length === 0) continue;
    const main = components[0];
    if (main.size < MIN_REACHABLE_LAND) continue;

    const castleTile = pickCastleTile(terrain, main.reachable);
    if (!castleTile) continue;

    terrain = keepLandComponentContaining(terrain, castleTile.x, castleTile.y) as TerrainType[][];
    const townReachable = computeReachableFromTile(terrain, castleTile.x, castleTile.y);

    if (countReachableLand(townReachable) < MIN_REACHABLE_LAND) continue;
    if (!hasTwoAxisFronts(terrain, townReachable)) continue;

    const invasionFronts = getActiveFronts(terrain, townReachable);
    if (invasionFronts.length < 2) continue;

    applyDeepWater(terrain, trySeed);
    carveInvasionRoads(terrain, townReachable, castleTile, invasionFronts);
    scatterAncientPathRemnants(terrain, townReachable, castleTile, trySeed);
    applyMountains(terrain, heights, seaLevel, trySeed, castleTile);
    clearMountainsNear(terrain, castleTile.x, castleTile.y, 4);
    shapeCastleEnvirons(terrain, castleTile, trySeed);
    carveRivers(
      terrain,
      townReachable,
      heights,
      seaLevel,
      trySeed,
      castleTile
    );
    applyCoastalBeaches(terrain, heights, seaLevel, trySeed);
    const townReachableFinal = computeReachableFromTile(
      terrain,
      castleTile.x,
      castleTile.y
    );
    if (countReachableLand(townReachableFinal) < MIN_REACHABLE_LAND) continue;

    const buildings = placeStartingBuildings(
      terrain,
      townReachableFinal,
      castleTile
    );
    const pois = placeWorldPois(
      terrain,
      townReachableFinal,
      castleTile,
      trySeed
    );
    return {
      terrain,
      townReachable: townReachableFinal,
      invasionFronts,
      castleTile,
      buildings,
      pois,
      seed: trySeed,
      heights,
      seaLevel,
    };
  }

  const terrain = fallbackTerrain();
  const castleTile = { x: Math.floor(MAP_WIDTH / 2), y: Math.floor(MAP_HEIGHT / 2) };
  const townReachable = computeReachableFromTile(terrain, castleTile.x, castleTile.y);
  const pois = placeWorldPois(terrain, townReachable, castleTile, seed);
  const heights = generateHeightMap(seed);
  const seaLevel = computeSeaLevel(heights);
  return {
    terrain,
    townReachable,
    invasionFronts: getActiveFronts(terrain, townReachable),
    castleTile,
    buildings: placeStartingBuildings(terrain, townReachable, castleTile),
    pois,
    seed,
    heights,
    seaLevel,
  };
}

function fallbackTerrain(): TerrainType[][] {
  const terrain: TerrainType[][] = Array.from({ length: MAP_HEIGHT }, () =>
    Array(MAP_WIDTH).fill('grass' as TerrainType)
  );
  const margin = 3;
  for (let y = 0; y < MAP_HEIGHT; y++) {
    for (let x = 0; x < MAP_WIDTH; x++) {
      if (x < margin || y < margin || x >= MAP_WIDTH - margin || y >= MAP_HEIGHT - margin) {
        terrain[y][x] = 'water';
      }
    }
  }
  return terrain;
}

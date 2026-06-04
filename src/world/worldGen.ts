import { MAP_WIDTH, MAP_HEIGHT, inMapBounds } from '@/iso/coords';
import { findTilePathWithCost } from '@/utils/pathfinding';
import {
  findFrontSpawnTiles,
  type RaidFront,
} from '@/utils/terrainConnectivity';
import { tileRand } from '@/graphics/terrainVisual';
import { fbm } from '@/utils/noise';
import type { TerrainType } from './terrain';
import { isLandTerrain, isRoadTerrain } from './terrain';
import type { WorldPoi, PoiKind } from './poi';

const POI_KINDS: PoiKind[] = ['relic', 'shrine', 'cairn'];

function key(x: number, y: number): string {
  return `${x},${y}`;
}

function canCarveRoad(t: TerrainType): boolean {
  return t === 'grass' || t === 'forest' || t === 'hill';
}

function isMapBorder(x: number, y: number): boolean {
  return x === 0 || y === 0 || x === MAP_WIDTH - 1 || y === MAP_HEIGHT - 1;
}

/** Paint a single-tile road; widen junctions slightly. */
function setRoad(terrain: TerrainType[][], x: number, y: number): void {
  if (!inMapBounds(x, y)) return;
  const t = terrain[y][x];
  if (canCarveRoad(t) || isRoadTerrain(t)) terrain[y][x] = 'road';
}

/** Inland road paint — keeps highways off the map rim except at gates. */
function setInlandRoad(terrain: TerrainType[][], x: number, y: number): void {
  if (isMapBorder(x, y)) return;
  setRoad(terrain, x, y);
}

/** Desire path / maru — worn ground-memory, not the Mehara cut. */
function setMaru(terrain: TerrainType[][], x: number, y: number): void {
  if (!inMapBounds(x, y)) return;
  const t = terrain[y][x];
  if (t === 'road' || t === 'bridge') return;
  if (canCarveRoad(t)) terrain[y][x] = 'maru';
}

function roadGenSeed(
  castleTile: { x: number; y: number },
  front: RaidFront,
  salt: number
): number {
  const frontCode = { north: 1, south: 2, east: 3, west: 4 }[front];
  return (
    (castleTile.x * 92821 + castleTile.y * 68917 + frontCode * 131 + salt) >>>
    0
  );
}

function frontAxisCoord(front: RaidFront, t: { x: number; y: number }): number {
  return front === 'north' || front === 'south' ? t.x : t.y;
}

/** One or two gate tiles on an active front (not the whole border). */
function pickFrontEntrances(
  spawns: { x: number; y: number }[],
  front: RaidFront,
  castleTile: { x: number; y: number }
): { x: number; y: number }[] {
  if (spawns.length === 0) return [];
  if (spawns.length === 1) return spawns;

  const sorted = [...spawns].sort(
    (a, b) => frontAxisCoord(front, a) - frontAxisCoord(front, b)
  );

  if (spawns.length < 10) {
    let best = sorted[0];
    let bestD = Infinity;
    for (const s of sorted) {
      const d =
        Math.abs(s.x - castleTile.x) + Math.abs(s.y - castleTile.y);
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    return [best];
  }

  const i1 = Math.floor(sorted.length * 0.33);
  const i2 = Math.floor(sorted.length * 0.67);
  const a = sorted[i1];
  const b = sorted[Math.min(i2, sorted.length - 1)];
  if (a.x === b.x && a.y === b.y) return [a];
  return [a, b];
}

function inwardTile(
  front: RaidFront,
  x: number,
  y: number
): { x: number; y: number } | null {
  switch (front) {
    case 'north':
      return { x, y: y + 1 };
    case 'south':
      return { x, y: y - 1 };
    case 'west':
      return { x: x + 1, y };
    case 'east':
      return { x: x - 1, y };
  }
}

function lateralTiles(
  front: RaidFront,
  x: number,
  y: number
): { x: number; y: number }[] {
  if (front === 'north' || front === 'south') {
    return [
      { x: x - 1, y },
      { x: x + 1, y },
    ];
  }
  return [
    { x, y: y - 1 },
    { x, y: y + 1 },
  ];
}

/** Small gate mouth at the border — widened threshold, not a full-edge highway. */
function paintEntranceGate(
  terrain: TerrainType[][],
  townReachable: boolean[][],
  entrance: { x: number; y: number },
  front: RaidFront,
  seed: number
): void {
  setRoad(terrain, entrance.x, entrance.y);
  for (const lat of lateralTiles(front, entrance.x, entrance.y)) {
    if (
      inMapBounds(lat.x, lat.y) &&
      townReachable[lat.y][lat.x] &&
      canCarveRoad(terrain[lat.y][lat.x])
    ) {
      setRoad(terrain, lat.x, lat.y);
    }
  }

  const inward = inwardTile(front, entrance.x, entrance.y);
  if (
    inward &&
    inMapBounds(inward.x, inward.y) &&
    townReachable[inward.y][inward.x] &&
    canCarveRoad(terrain[inward.y][inward.x])
  ) {
    setRoad(terrain, inward.x, inward.y);
    const inner2 = inwardTile(front, inward.x, inward.y);
    if (
      inner2 &&
      inMapBounds(inner2.x, inner2.y) &&
      townReachable[inner2.y][inner2.x] &&
      canCarveRoad(terrain[inner2.y][inner2.x])
    ) {
      setInlandRoad(terrain, inner2.x, inner2.y);
    }
  }

  const laterals = lateralTiles(front, entrance.x, entrance.y);
  const li = Math.floor(tileRand(entrance.x, entrance.y, seed + 3) * laterals.length);
  const lat = laterals[li];
  if (
    inMapBounds(lat.x, lat.y) &&
    townReachable[lat.y][lat.x] &&
    canCarveRoad(terrain[lat.y][lat.x])
  ) {
    setRoad(terrain, lat.x, lat.y);
  }
}

function carveMeanderingPath(
  terrain: TerrainType[][],
  start: { x: number; y: number },
  goal: { x: number; y: number },
  walkable: (x: number, y: number) => boolean,
  pathSeed: number
): void {
  const moveCost = (x: number, y: number) => {
    if (!walkable(x, y)) return 999;
    let cost = isRoadTerrain(terrain[y][x]) ? 1 : 2;
    if (isMapBorder(x, y)) cost += 14;
    return cost;
  };

  const backbone = findTilePathWithCost(
    start.x,
    start.y,
    goal.x,
    goal.y,
    moveCost
  );
  if (backbone.length === 0) {
    setRoad(terrain, start.x, start.y);
    setInlandRoad(terrain, goal.x, goal.y);
    return;
  }

  const steps = [{ x: start.x, y: start.y }, ...backbone];
  setInlandRoad(terrain, goal.x, goal.y);

  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    if (i === 0) setRoad(terrain, step.x, step.y);
    else setInlandRoad(terrain, step.x, step.y);

    if (
      !isMapBorder(step.x, step.y) &&
      tileRand(step.x, step.y, pathSeed + 11) < 0.24
    ) {
      const detours = [
        { x: step.x + 1, y: step.y },
        { x: step.x - 1, y: step.y },
        { x: step.x, y: step.y + 1 },
        { x: step.x, y: step.y - 1 },
      ];
      const d = detours[Math.floor(tileRand(step.x, step.y, pathSeed + 12) * 4)];
      if (walkable(d.x, d.y) && canCarveRoad(terrain[d.y][d.x])) {
        setInlandRoad(terrain, d.x, d.y);
        if (tileRand(d.x, d.y, pathSeed + 13) < 0.45) {
          const d2 = detours[Math.floor(tileRand(d.x, d.y, pathSeed + 14) * 4)];
          if (walkable(d2.x, d2.y) && canCarveRoad(terrain[d2.y][d2.x])) {
            setInlandRoad(terrain, d2.x, d2.y);
          }
        }
      }
    }

    if (
      !isMapBorder(step.x, step.y) &&
      i > 3 &&
      i < steps.length - 4 &&
      tileRand(step.x, step.y, pathSeed + 20) < 0.14
    ) {
      carvePathBranch(terrain, step, goal, walkable, pathSeed + i);
    }
  }
}

/** Short fork that bends back toward the castle. */
function carvePathBranch(
  terrain: TerrainType[][],
  origin: { x: number; y: number },
  goal: { x: number; y: number },
  walkable: (x: number, y: number) => boolean,
  branchSeed: number
): void {
  const dirs = [
    { x: 1, y: 0 },
    { x: -1, y: 0 },
    { x: 0, y: 1 },
    { x: 0, y: -1 },
  ];
  let cx = origin.x;
  let cy = origin.y;
  const len = 2 + Math.floor(tileRand(origin.x, origin.y, branchSeed) * 3);

  for (let s = 0; s < len; s++) {
    const ranked = dirs
      .map((d) => ({ x: cx + d.x, y: cy + d.y, d }))
      .filter((n) => walkable(n.x, n.y))
      .map((n) => ({
        ...n,
        score:
          Math.abs(n.x - goal.x) +
          Math.abs(n.y - goal.y) +
          tileRand(n.x, n.y, branchSeed + s) * 2.2,
      }))
      .sort((a, b) => a.score - b.score);

    const pick = ranked[Math.floor(tileRand(cx, cy, branchSeed + 50 + s) * Math.min(2, ranked.length))];
    if (!pick) break;
    setInlandRoad(terrain, pick.x, pick.y);
    const side = dirs.find(
      (d) => d.x !== pick.d.x && d.y !== pick.d.y && walkable(cx + d.x, cy + d.y)
    );
    if (side) {
      setInlandRoad(terrain, pick.x + side.x, pick.y + side.y);
    }
    cx = pick.x;
    cy = pick.y;
  }
}

/**
 * Winding invasion roads: 1–2 gate entrances per active front, each with a
 * meandering path (and occasional splits) toward the castle.
 */
export function carveInvasionRoads(
  terrain: TerrainType[][],
  townReachable: boolean[][],
  castleTile: { x: number; y: number },
  fronts: RaidFront[]
): void {
  const walkable = (x: number, y: number) => {
    if (!inMapBounds(x, y) || !townReachable[y][x]) return false;
    return isLandTerrain(terrain[y][x]);
  };

  for (const front of fronts) {
    const spawns = findFrontSpawnTiles(terrain, townReachable, front);
    if (spawns.length === 0) continue;

    const entrances = pickFrontEntrances(spawns, front, castleTile);
    const baseSeed = roadGenSeed(castleTile, front, 0);

    for (let ei = 0; ei < entrances.length; ei++) {
      const entrance = entrances[ei];
      paintEntranceGate(
        terrain,
        townReachable,
        entrance,
        front,
        baseSeed + ei * 17
      );
      carveMeanderingPath(
        terrain,
        entrance,
        castleTile,
        walkable,
        baseSeed + ei * 101
      );
    }
  }
}

function isOceanTile(t: TerrainType): boolean {
  return t === 'water' || t === 'deep_water';
}

/** Water tile directly beside walkable land (surf zone seed). */
function waterTouchesLand(terrain: TerrainType[][], x: number, y: number): boolean {
  if (terrain[y][x] !== 'water') return false;
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    const nx = x + dx;
    const ny = y + dy;
    if (!inMapBounds(nx, ny)) continue;
    if (isLandTerrain(terrain[ny][nx]) || isRoadTerrain(terrain[ny][nx])) {
      return true;
    }
  }
  return false;
}

/** Steps through water from the nearest beach (land), not the map rim. */
function computeOceanShoreDistance(terrain: TerrainType[][]): number[][] {
  const dist: number[][] = Array.from({ length: MAP_HEIGHT }, () =>
    Array(MAP_WIDTH).fill(-1)
  );
  const queue: { x: number; y: number; d: number }[] = [];

  for (let y = 0; y < MAP_HEIGHT; y++) {
    for (let x = 0; x < MAP_WIDTH; x++) {
      if (!waterTouchesLand(terrain, x, y)) continue;
      dist[y][x] = 0;
      queue.push({ x, y, d: 0 });
    }
  }

  while (queue.length > 0) {
    const { x, y, d } = queue.shift()!;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = x + dx;
      const ny = y + dy;
      if (!inMapBounds(nx, ny) || terrain[ny][nx] !== 'water') continue;
      if (dist[ny][nx] >= 0) continue;
      dist[ny][nx] = d + 1;
      queue.push({ x: nx, y: ny, d: d + 1 });
    }
  }

  return dist;
}

/** Matches procgen rim wobble so deep-water shelves follow the coastline. */
function wobbledBorderDistance(
  x: number,
  y: number,
  seed: number,
  amplitude = 9
): number {
  const raw = Math.min(x, y, MAP_WIDTH - 1 - x, MAP_HEIGHT - 1 - y);
  const wobble =
    (fbm((x / MAP_WIDTH) * 4.2, (y / MAP_HEIGHT) * 4.2, 3, seed + 7711) - 0.5) *
    amplitude;
  return Math.max(0, raw + wobble);
}

function shouldDeepenOcean(
  terrain: TerrainType[][],
  x: number,
  y: number,
  shoreDist: number,
  borderDist: number,
  seed: number
): boolean {
  const onBorder = isMapBorder(x, y);

  // Open water not reached from a beach (still offshore / rim sea).
  if (shoreDist < 0) {
    return onBorder || borderDist < 8;
  }
  const coastal = waterTouchesLand(terrain, x, y);

  // Offshore basins and lakes — deep away from beaches.
  if (shoreDist >= 4) return true;

  // Open ocean along the map edge (not a surf strip beside land).
  if (onBorder && !coastal) return true;
  if (onBorder && coastal) return shoreDist >= 2;

  // Shallow surf only beside land.
  if (coastal && shoreDist <= 1) return false;

  if (shoreDist >= 3) return true;

  // Wobbled offshore shelf near the kingdom rim.
  if (shoreDist >= 2 && borderDist < 14) {
    const jitter = (tileRand(x, y, seed + 707) - 0.5) * 4;
    return borderDist + jitter < 12;
  }

  return false;
}

/** Fill small gaps so deep sea reads as contiguous, not speckled. */
function growDeepWaterBlobs(terrain: TerrainType[][], passes = 2): void {
  for (let pass = 0; pass < passes; pass++) {
    const promote: { x: number; y: number }[] = [];
    for (let y = 0; y < MAP_HEIGHT; y++) {
      for (let x = 0; x < MAP_WIDTH; x++) {
        if (terrain[y][x] !== 'water') continue;
        let deepNeighbors = 0;
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
          [1, 1],
          [-1, 1],
          [1, -1],
          [-1, -1],
        ]) {
          const nx = x + dx;
          const ny = y + dy;
          if (!inMapBounds(nx, ny)) continue;
          if (terrain[ny][nx] === 'deep_water') deepNeighbors++;
        }
        if (deepNeighbors >= 4) promote.push({ x, y });
      }
    }
    for (const { x, y } of promote) {
      terrain[y][x] = 'deep_water';
    }
  }
}

/** Deep sea — organic shelves at the map rim and contiguous offshore basins. */
export function applyDeepWater(terrain: TerrainType[][], seed = 0): void {
  const shoreDist = computeOceanShoreDistance(terrain);

  for (let y = 0; y < MAP_HEIGHT; y++) {
    for (let x = 0; x < MAP_WIDTH; x++) {
      if (terrain[y][x] !== 'water') continue;
      const sd = shoreDist[y][x];
      const bd = wobbledBorderDistance(x, y, seed);
      if (shouldDeepenOcean(terrain, x, y, sd, bd, seed)) {
        terrain[y][x] = 'deep_water';
      }
    }
  }

  growDeepWaterBlobs(terrain);
}

export { carveRivers } from './rivers';

/**
 * Short road remnants away from the hub so the map feels pre-inhabited.
 */
export function scatterAncientPathRemnants(
  terrain: TerrainType[][],
  townReachable: boolean[][],
  castleTile: { x: number; y: number },
  seed: number
): void {
  const starts: { x: number; y: number }[] = [];
  for (let y = 2; y < MAP_HEIGHT - 2; y++) {
    for (let x = 2; x < MAP_WIDTH - 2; x++) {
      if (!townReachable[y][x]) continue;
      if (terrain[y][x] !== 'grass' && terrain[y][x] !== 'forest') continue;
      const d = Math.abs(x - castleTile.x) + Math.abs(y - castleTile.y);
      if (d < 14 || d > 30) continue;
      if ((x * 13 + y * 7 + seed) % 19 !== 0) continue;
      starts.push({ x, y });
    }
  }

  for (let i = 0; i < Math.min(6, starts.length); i++) {
    const start = starts[(seed + i * 41) % starts.length];
    let cx = start.x;
    let cy = start.y;
    const len = 2 + ((seed + i) % 3);
    const dirs: [number, number][] = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    const dir = dirs[(seed + i) % dirs.length];
    for (let step = 0; step < len; step++) {
      setMaru(terrain, cx, cy);
      const nx = cx + dir[0];
      const ny = cy + dir[1];
      if (!inMapBounds(nx, ny) || !townReachable[ny][nx]) break;
      cx = nx;
      cy = ny;
    }
  }
}

/** Scatter discoverable POIs on reachable land away from the castle hub. */
export function placeWorldPois(
  terrain: TerrainType[][],
  townReachable: boolean[][],
  castleTile: { x: number; y: number },
  seed: number
): WorldPoi[] {
  const candidates: { x: number; y: number; score: number }[] = [];
  for (let y = 1; y < MAP_HEIGHT - 1; y++) {
    for (let x = 1; x < MAP_WIDTH - 1; x++) {
      if (!townReachable[y][x]) continue;
      const t = terrain[y][x];
      if (t !== 'grass' && t !== 'forest' && t !== 'hill' && t !== 'road')
        continue;
      const d = Math.abs(x - castleTile.x) + Math.abs(y - castleTile.y);
      if (d < 10 || d > 32) continue;
      candidates.push({ x, y, score: d + ((x * 17 + y * 31 + seed) % 7) });
    }
  }
  candidates.sort((a, b) => b.score - a.score);

  const count = Math.min(7, Math.max(3, Math.floor(candidates.length / 25)));
  const pois: WorldPoi[] = [];
  const used = new Set<string>();

  for (let i = 0; i < count && i < candidates.length; i++) {
    const c = candidates[(i * 11 + seed) % candidates.length];
    const k = key(c.x, c.y);
    if (used.has(k)) continue;
    used.add(k);
    const kind = POI_KINDS[(seed + i) % POI_KINDS.length];
    pois.push({
      id: `poi_${seed}_${i}`,
      kind,
      tileX: c.x,
      tileY: c.y,
      discovered: false,
    });
  }
  return pois;
}

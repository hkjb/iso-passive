import type { Building } from '@/entities/Building';
import type { Tower } from '@/entities/Tower';
import { isTaxTarget, manhattan } from '@/simulation/tax';
import { GUILD_BUILD_COST } from '@/simulation/guild';
import { TOWER_COST } from '@/entities/Tower';
import {
  GUILD_HALL_TYPES,
  type GuildHallType,
} from '@/simulation/guildHalls';
import type { RaidFront } from '@/utils/terrainConnectivity';
import { MAP_HEIGHT, MAP_WIDTH } from '@/iso/coords';
import { findTilePath } from '@/utils/pathfinding';
import { isRoadTerrain, type TerrainType } from '@/world/terrain';

export interface AutopilotMap {
  canBuildAt(tileX: number, tileY: number): boolean;
  getTerrainAt(tileX: number, tileY: number): TerrainType | null;
  getInvasionFronts(): RaidFront[];
  getFrontSpawnTiles(front: RaidFront): { x: number; y: number }[];
}

/** Tiles on carved invasion highways (road/bridge along spawn→castle paths). */
export interface HighwayTile {
  x: number;
  y: number;
  front: RaidFront;
  /** 0 near invasion spawn, 1 near castle. */
  progress: number;
}

function adjacentRoadBonus(
  map: AutopilotMap,
  tileX: number,
  tileY: number
): number {
  let bonus = 0;
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    const t = map.getTerrainAt(tileX + dx, tileY + dy);
    if (t && isRoadTerrain(t)) bonus = 18;
  }
  return bonus;
}

/**
 * Collect road/bridge tiles along each front's path to the castle — matches
 * what `carveInvasionRoads` laid down in world gen.
 */
export function invasionHighwayTiles(ctx: AutopilotContext): HighwayTile[] {
  const castle = ctx.castleTile;
  const tiles: HighwayTile[] = [];
  const seen = new Set<string>();

  for (const front of ctx.map.getInvasionFronts()) {
    const spawns = ctx.map.getFrontSpawnTiles(front);
    if (spawns.length === 0) continue;

    let start = spawns[0];
    let bestD = Infinity;
    for (const s of spawns) {
      const d = manhattan(s.x, s.y, castle.x, castle.y);
      if (d < bestD) {
        bestD = d;
        start = s;
      }
    }

    const path = findTilePath(
      start.x,
      start.y,
      castle.x,
      castle.y,
      (x, y) => ctx.map.canBuildAt(x, y)
    );
    if (path.length === 0) continue;

    const denom = Math.max(1, path.length - 1);
    for (let i = 0; i < path.length; i++) {
      const step = path[i];
      const t = ctx.map.getTerrainAt(step.x, step.y);
      if (!t || !isRoadTerrain(t)) continue;
      const key = `${step.x},${step.y}`;
      if (seen.has(key)) continue;
      seen.add(key);
      tiles.push({
        x: step.x,
        y: step.y,
        front,
        progress: i / denom,
      });
    }
  }

  return tiles;
}

export interface AutopilotContext {
  map: AutopilotMap;
  buildings: Building[];
  towers: Tower[];
  castleTile: { x: number; y: number };
}

export type AutopilotSpend = 'guild' | 'tower';

const HALL_PRIORITY: GuildHallType[] = [
  'guild_warrior',
  'guild_ranger',
  'guild_wizard',
];

function occupiedKeys(ctx: AutopilotContext): Set<string> {
  const keys = new Set<string>();
  for (const b of ctx.buildings) {
    keys.add(`${b.tileX},${b.tileY}`);
  }
  for (const t of ctx.towers) {
    keys.add(`${t.tileX},${t.tileY}`);
  }
  return keys;
}

function frontSpawnPoints(ctx: AutopilotContext): { x: number; y: number }[] {
  const pts: { x: number; y: number }[] = [];
  for (const front of ctx.map.getInvasionFronts()) {
    pts.push(...ctx.map.getFrontSpawnTiles(front));
  }
  return pts;
}

function minDistToPoints(
  tileX: number,
  tileY: number,
  points: { x: number; y: number }[]
): number {
  if (points.length === 0) return 99;
  let best = 99;
  for (const p of points) {
    const d = manhattan(tileX, tileY, p.x, p.y);
    if (d < best) best = d;
  }
  return best;
}

/**
 * Defense-first build order, capped so the town gains homes before a tower wall.
 *
 * Towers are the reliable early engine: they never flee or die, they kill
 * raiders (the only thing that raises reputation), and reputation plus halls
 * unlock fieldable heroes. So we lead with a tower, then add a combat hall once
 * we can actually defend it, then keep ~1 tower per hall for lane coverage.
 */
export function planAutopilotSpend(
  ctx: AutopilotContext,
  gold: number,
  guildCost = GUILD_BUILD_COST,
  towerCost = TOWER_COST
): { action: AutopilotSpend; hallType?: GuildHallType } | null {
  const halls = countGuildHalls(ctx.buildings);
  const towers = ctx.towers.length;
  const houses = countHouses(ctx.buildings);
  const towerCap = autopilotTowerCap(ctx.buildings, halls);
  const canBuildTower = towers < towerCap && gold >= towerCost;

  // 1) Always stand up a defender before spending on anything else.
  if (towers === 0) {
    return gold >= towerCost ? { action: 'tower' } : null;
  }

  // 2) First combat hall once a tower covers us and sprawl has housing.
  if (halls === 0 && houses >= 1 && gold >= guildCost) {
    return { action: 'guild', hallType: pickGuildHallType(ctx.buildings) };
  }

  // 3) Keep at least one more tower than halls so lanes stay covered.
  if (canBuildTower && towers <= halls) {
    return { action: 'tower' };
  }

  // 4) Expand the roster (capped at 3 halls) once defense and housing lead.
  if (
    halls < 3 &&
    halls > 0 &&
    towers > halls &&
    houses >= 1 &&
    gold >= guildCost
  ) {
    return { action: 'guild', hallType: pickGuildHallType(ctx.buildings) };
  }

  // 5) Surplus gold hardens the defensive ring within the housing-aware cap.
  if (canBuildTower) {
    return { action: 'tower' };
  }

  return null;
}

function scoreTowerOnTile(
  ctx: AutopilotContext,
  x: number,
  y: number,
  highways: HighwayTile[],
  fronts: { x: number; y: number }[],
  castle: { x: number; y: number }
): number {
  const distCastle = manhattan(x, y, castle.x, castle.y);
  if (distCastle < 4 || distCastle > 18) return -Infinity;

  const distFront = minDistToPoints(x, y, fronts);
  const terrain = ctx.map.getTerrainAt(x, y);
  const onRoad = terrain && isRoadTerrain(terrain);
  const highway = highways.find((h) => h.x === x && h.y === y);

  let score = 0;

  if (highway) {
    score += 70;
    // Choke along the highway: mid-lane between spawn and castle.
    const choke = 1 - Math.abs(highway.progress - 0.52) * 1.6;
    score += Math.max(0, choke) * 42;
    if (highway.progress < 0.12 || highway.progress > 0.92) score -= 18;

    for (const t of ctx.towers) {
      const d = manhattan(x, y, t.tileX, t.tileY);
      if (d <= 3) score -= 20;
    }
    // Spread towers across fronts when multiple highways exist.
    for (const h of highways) {
      if (h.front === highway.front) continue;
      for (const t of ctx.towers) {
        if (manhattan(t.tileX, t.tileY, h.x, h.y) <= 4) score += 6;
      }
    }
  } else if (onRoad) {
    score += 38;
    score += adjacentRoadBonus(ctx.map, x, y) * 0.5;
  } else {
    const nearRoad = adjacentRoadBonus(ctx.map, x, y);
    if (highways.length > 0 && nearRoad === 0) score -= 35;
    else score += nearRoad;
  }

  const idealRing = 6 + Math.min(3, countGuildHalls(ctx.buildings));
  score += Math.max(0, 12 - Math.abs(distCastle - idealRing)) * (highway ? 2 : 4);
  score += Math.max(0, 14 - distFront) * (highway ? 1.5 : 2);
  score += Math.max(0, distFront - distCastle) * 0.4;
  score -= distFront > 20 ? 12 : 0;

  if (!highway) {
    for (const t of ctx.towers) {
      const d = manhattan(x, y, t.tileX, t.tileY);
      if (d <= 2) score -= 14;
      else if (d <= 4) score -= 4;
      else if (d > 9) score += 3;
    }
  }

  return score;
}

/** Best tile for a new tower — chokepoints on invasion roads when available. */
export function pickTowerSite(ctx: AutopilotContext): { x: number; y: number } | null {
  const occupied = occupiedKeys(ctx);
  const fronts = frontSpawnPoints(ctx);
  const castle = ctx.castleTile;
  const highways = invasionHighwayTiles(ctx);

  let best: { x: number; y: number; score: number } | null = null;

  const candidates: { x: number; y: number }[] = [];
  if (highways.length > 0) {
    for (const h of highways) {
      candidates.push({ x: h.x, y: h.y });
    }
  } else {
    for (let y = 0; y < MAP_HEIGHT; y++) {
      for (let x = 0; x < MAP_WIDTH; x++) {
        candidates.push({ x, y });
      }
    }
  }

  for (const { x, y } of candidates) {
    const key = `${x},${y}`;
    if (occupied.has(key)) continue;
    if (!ctx.map.canBuildAt(x, y)) continue;

    const score = scoreTowerOnTile(ctx, x, y, highways, fronts, castle);
    if (score === -Infinity) continue;

    if (!best || score > best.score) {
      best = { x, y, score };
    }
  }

  if (best) return { x: best.x, y: best.y };

  // Fallback: no valid highway tile — scan full map with legacy spread.
  for (let y = 0; y < MAP_HEIGHT; y++) {
    for (let x = 0; x < MAP_WIDTH; x++) {
      const key = `${x},${y}`;
      if (occupied.has(key)) continue;
      if (!ctx.map.canBuildAt(x, y)) continue;
      const score = scoreTowerOnTile(ctx, x, y, [], fronts, castle);
      if (score === -Infinity) continue;
      if (!best || score > best.score) best = { x, y, score };
    }
  }

  return best ? { x: best.x, y: best.y } : null;
}

export function countHouses(buildings: Building[]): number {
  return buildings.filter((b) => b.type === 'house').length;
}

/** Limit tower sprawl so tax targets and pop can keep up with defense. */
export function autopilotTowerCap(
  buildings: Building[],
  guildHalls: number
): number {
  const houses = countHouses(buildings);
  return Math.min(5, 1 + guildHalls + houses * 2);
}

export function countGuildHalls(
  buildings: Building[],
  type?: GuildHallType
): number {
  return buildings.filter(
    (b) =>
      (b.type === 'guild_ranger' ||
        b.type === 'guild_wizard' ||
        b.type === 'guild_warrior') &&
      (type === undefined || b.type === type)
  ).length;
}

/** Prefer missing combat halls, then fewest count. */
export function pickGuildHallType(buildings: Building[]): GuildHallType {
  for (const t of HALL_PRIORITY) {
    if (countGuildHalls(buildings, t) === 0) return t;
  }
  let best: GuildHallType = HALL_PRIORITY[0];
  let bestCount = Infinity;
  for (const t of GUILD_HALL_TYPES) {
    const c = countGuildHalls(buildings, t);
    if (c < bestCount) {
      bestCount = c;
      best = t;
    }
  }
  return best;
}

export function pickGuildHallSite(
  ctx: AutopilotContext,
  hallType: GuildHallType
): { x: number; y: number } | null {
  const occupied = occupiedKeys(ctx);
  const castle = ctx.castleTile;
  const fronts = frontSpawnPoints(ctx);
  const highways = invasionHighwayTiles(ctx);
  const castleRoad =
    isRoadTerrain(ctx.map.getTerrainAt(castle.x, castle.y) ?? 'grass');

  let best: { x: number; y: number; score: number } | null = null;

  for (let y = 0; y < MAP_HEIGHT; y++) {
    for (let x = 0; x < MAP_WIDTH; x++) {
      const key = `${x},${y}`;
      if (occupied.has(key)) continue;
      if (!ctx.map.canBuildAt(x, y)) continue;

      const distCastle = manhattan(x, y, castle.x, castle.y);
      if (distCastle < 2 || distCastle > 8) continue;

      let score = Math.max(0, 10 - Math.abs(distCastle - 4)) * 5;

      const terrain = ctx.map.getTerrainAt(x, y);
      const onHighway = highways.some((h) => h.x === x && h.y === y);
      if (terrain && isRoadTerrain(terrain)) {
        score += onHighway ? 28 : 22;
        // Town halls sit just off the invasion lane, not in the mid-highway choke.
        const hw = highways.find((h) => h.x === x && h.y === y);
        if (hw && hw.progress > 0.2 && hw.progress < 0.75) score -= 14;
      } else {
        score += adjacentRoadBonus(ctx.map, x, y);
        if (highways.length > 0 || castleRoad) score -= 12;
      }

      for (const b of ctx.buildings) {
        if (isTaxTarget(b.type)) {
          const d = manhattan(x, y, b.tileX, b.tileY);
          if (d === 1) score += 10;
          else if (d === 2) score += 5;
        }
        if (
          b.type === 'guild_ranger' ||
          b.type === 'guild_wizard' ||
          b.type === 'guild_warrior'
        ) {
          if (manhattan(x, y, b.tileX, b.tileY) < 3) score -= 12;
        }
        if (b.type === hallType && manhattan(x, y, b.tileX, b.tileY) < 4) {
          score -= 8;
        }
      }

      const distFront = minDistToPoints(x, y, fronts);
      if (distFront < 6) score -= 6;

      if (!best || score > best.score) {
        best = { x, y, score };
      }
    }
  }

  return best ? { x: best.x, y: best.y } : null;
}

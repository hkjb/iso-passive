import { MAP_HEIGHT, MAP_WIDTH, type TileCoord } from '@/iso/coords';

const DIRS: TileCoord[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
];

/** Dijkstra on 4-neighbor grid with per-tile cost (Infinity = blocked). */
export function findTilePathWithCost(
  startX: number,
  startY: number,
  goalX: number,
  goalY: number,
  moveCost: (tileX: number, tileY: number) => number,
  maxNodes = 3500
): TileCoord[] {
  const sx = Math.floor(startX);
  const sy = Math.floor(startY);
  const gx = Math.floor(goalX);
  const gy = Math.floor(goalY);
  if (sx === gx && sy === gy) return [];
  if (moveCost(gx, gy) >= 999) return [];

  const startKey = `${sx},${sy}`;
  const goalKey = `${gx},${gy}`;
  const dist = new Map<string, number>([[startKey, 0]]);
  const cameFrom = new Map<string, string | null>([[startKey, null]]);
  const open: { x: number; y: number; d: number }[] = [{ x: sx, y: sy, d: 0 }];
  let visited = 0;

  while (open.length > 0 && visited < maxNodes) {
    open.sort((a, b) => a.d - b.d);
    const cur = open.shift()!;
    visited++;
    const key = `${cur.x},${cur.y}`;
    if (key === goalKey) {
      return reconstructPath(cameFrom, startKey, goalKey);
    }
    const curD = dist.get(key) ?? Infinity;
    if (cur.d > curD) continue;

    for (const d of DIRS) {
      const nx = cur.x + d.x;
      const ny = cur.y + d.y;
      if (nx < 0 || ny < 0 || nx >= MAP_WIDTH || ny >= MAP_HEIGHT) continue;
      const cost = moveCost(nx, ny);
      if (cost >= 999) continue;
      const nKey = `${nx},${ny}`;
      const nd = curD + cost;
      const prev = dist.get(nKey);
      if (prev !== undefined && nd >= prev) continue;
      dist.set(nKey, nd);
      cameFrom.set(nKey, key);
      open.push({ x: nx, y: ny, d: nd });
    }
  }
  return [];
}

/** 4-direction BFS; returns tile centers from start (exclusive) to goal (inclusive). */
export function findTilePath(
  startX: number,
  startY: number,
  goalX: number,
  goalY: number,
  isWalkable: (tileX: number, tileY: number) => boolean,
  maxNodes = 2500
): TileCoord[] {
  const sx = Math.floor(startX);
  const sy = Math.floor(startY);
  const gx = Math.floor(goalX);
  const gy = Math.floor(goalY);

  if (sx === gx && sy === gy) return [];

  if (!isWalkable(gx, gy)) return [];

  const startKey = `${sx},${sy}`;
  const goalKey = `${gx},${gy}`;

  const queue: TileCoord[] = [{ x: sx, y: sy }];
  const cameFrom = new Map<string, string | null>([[startKey, null]]);
  let visited = 0;

  while (queue.length > 0 && visited < maxNodes) {
    const cur = queue.shift()!;
    visited++;
    const key = `${cur.x},${cur.y}`;
    if (key === goalKey) {
      return reconstructPath(cameFrom, startKey, goalKey);
    }

    for (const d of DIRS) {
      const nx = cur.x + d.x;
      const ny = cur.y + d.y;
      if (nx < 0 || ny < 0 || nx >= MAP_WIDTH || ny >= MAP_HEIGHT) continue;
      const nKey = `${nx},${ny}`;
      if (cameFrom.has(nKey)) continue;
      if (!isWalkable(nx, ny)) continue;
      cameFrom.set(nKey, key);
      queue.push({ x: nx, y: ny });
    }
  }

  return [];
}

function reconstructPath(
  cameFrom: Map<string, string | null>,
  startKey: string,
  goalKey: string
): TileCoord[] {
  const path: TileCoord[] = [];
  let cur: string | null = goalKey;
  while (cur && cur !== startKey) {
    const [x, y] = cur.split(',').map(Number);
    path.push({ x, y });
    cur = cameFrom.get(cur) ?? null;
  }
  path.reverse();
  return path;
}

/** True if every tile sampled along the segment between two tiles is walkable. */
export function walkableLine(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  isWalkable: (tileX: number, tileY: number) => boolean
): boolean {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const steps = Math.max(Math.abs(dx), Math.abs(dy)) * 4;
  if (steps === 0) return isWalkable(x0, y0);
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    const tx = Math.round(x0 + dx * t);
    const ty = Math.round(y0 + dy * t);
    if (!isWalkable(tx, ty)) return false;
  }
  return true;
}

/**
 * String-pull a 4-direction grid path: drop intermediate waypoints whenever the
 * walker has clear line-of-sight to a later one. The result lets a mover cut
 * diagonally instead of tracing blocky L-shaped steps.
 */
export function smoothTilePath(
  startX: number,
  startY: number,
  path: TileCoord[],
  isWalkable: (tileX: number, tileY: number) => boolean
): TileCoord[] {
  if (path.length <= 1) return path;
  const result: TileCoord[] = [];
  let anchorX = Math.floor(startX);
  let anchorY = Math.floor(startY);
  let i = 0;
  while (i < path.length) {
    let furthest = i;
    for (let j = path.length - 1; j > i; j--) {
      if (walkableLine(anchorX, anchorY, path[j].x, path[j].y, isWalkable)) {
        furthest = j;
        break;
      }
    }
    const node = path[furthest];
    result.push(node);
    anchorX = node.x;
    anchorY = node.y;
    i = furthest + 1;
  }
  return result;
}

/** Best walkable neighbor tile toward goal (4-dir). */
export function greedyNeighborTile(
  tileX: number,
  tileY: number,
  goalX: number,
  goalY: number,
  isWalkable: (tileX: number, tileY: number) => boolean
): TileCoord | null {
  let best: TileCoord | null = null;
  let bestScore = Infinity;

  for (const d of DIRS) {
    const nx = tileX + d.x;
    const ny = tileY + d.y;
    if (!isWalkable(nx, ny)) continue;
    const score = Math.abs(nx - goalX) + Math.abs(ny - goalY);
    if (score < bestScore) {
      bestScore = score;
      best = { x: nx, y: ny };
    }
  }

  return best;
}

/** 4-dir step that favors low moveCost (e.g. invasion roads) while closing on goal. */
export function greedyNeighborLowestCost(
  tileX: number,
  tileY: number,
  goalX: number,
  goalY: number,
  moveCost: (tileX: number, tileY: number) => number
): TileCoord | null {
  let best: TileCoord | null = null;
  let bestScore = Infinity;

  for (const d of DIRS) {
    const nx = tileX + d.x;
    const ny = tileY + d.y;
    const cost = moveCost(nx, ny);
    if (cost >= 999) continue;
    const score = cost + (Math.abs(nx - goalX) + Math.abs(ny - goalY)) * 0.15;
    if (score < bestScore) {
      bestScore = score;
      best = { x: nx, y: ny };
    }
  }

  return best;
}

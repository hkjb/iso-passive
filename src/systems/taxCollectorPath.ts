import type { TileCoord } from '@/iso/coords';
import type { TaxCollectorMap } from './taxCollectorLogic';

/** Tile beside castle used when the collector leaves / returns. */
export function gateTileNearCastle(
  map: TaxCollectorMap,
  buildingTiles: Set<string>,
  castle: { x: number; y: number }
): { x: number; y: number } {
  const order: TileCoord[] = [
    { x: 0, y: 1 },
    { x: 1, y: 0 },
    { x: -1, y: 0 },
    { x: 0, y: -1 },
    { x: 1, y: 1 },
    { x: -1, y: 1 },
  ];

  for (const d of order) {
    const tx = castle.x + d.x;
    const ty = castle.y + d.y;
    if (!map.isWalkable(tx, ty) || buildingTiles.has(`${tx},${ty}`)) continue;
    return { x: tx + 0.5, y: ty + 0.5 };
  }

  return { x: castle.x + 0.5, y: castle.y + 1.5 };
}

export function approachTileForBuilding(
  map: TaxCollectorMap,
  buildingTiles: Set<string>,
  building: { tileX: number; tileY: number },
  fromX: number,
  fromY: number,
  allowBuildingKey?: string
): { x: number; y: number } | null {
  let best: { x: number; y: number; dist: number } | null = null;

  for (const d of [
    { x: 1, y: 0 },
    { x: -1, y: 0 },
    { x: 0, y: 1 },
    { x: 0, y: -1 },
    { x: 1, y: 1 },
    { x: -1, y: 1 },
    { x: 1, y: -1 },
    { x: -1, y: -1 },
  ]) {
    const tx = building.tileX + d.x;
    const ty = building.tileY + d.y;
    const key = `${tx},${ty}`;
    if (!map.isWalkable(tx, ty)) continue;
    if (buildingTiles.has(key) && key !== allowBuildingKey) continue;
    const dist = Math.hypot(tx + 0.5 - fromX, ty + 0.5 - fromY);
    if (!best || dist < best.dist) {
      best = { x: tx + 0.5, y: ty + 0.5, dist };
    }
  }

  return best ? { x: best.x, y: best.y } : null;
}

/** Walkable tile adjacent to a blocked building tile (e.g. castle). */
export function approachBlockedTile(
  map: TaxCollectorMap,
  buildingTiles: Set<string>,
  tileX: number,
  tileY: number,
  fromX: number,
  fromY: number
): { x: number; y: number } | null {
  return approachTileForBuilding(
    map,
    buildingTiles,
    { tileX, tileY },
    fromX,
    fromY,
    `${tileX},${tileY}`
  );
}

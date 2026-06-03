/** Isometric tile geometry — no Phaser dependency. */

export const TILE_WIDTH = 64;
export const TILE_HEIGHT = 32;

export const MAP_WIDTH = 48;
export const MAP_HEIGHT = 48;

/** World origin offset (center of map on screen). */
export const WORLD_ORIGIN_X = 640;
export const WORLD_ORIGIN_Y = 56;

export interface TileCoord {
  x: number;
  y: number;
}

/** Tile grid → screen pixels (top-left of diamond tile). */
export function isoToScreen(tileX: number, tileY: number): { x: number; y: number } {
  const x = (tileX - tileY) * (TILE_WIDTH / 2) + WORLD_ORIGIN_X;
  const y = (tileX + tileY) * (TILE_HEIGHT / 2) + WORLD_ORIGIN_Y;
  return { x, y };
}

/** Screen pixels → tile grid (fractional). */
export function screenToIso(screenX: number, screenY: number): { x: number; y: number } {
  const sx = screenX - WORLD_ORIGIN_X;
  const sy = screenY - WORLD_ORIGIN_Y;
  const tileX = (sx / (TILE_WIDTH / 2) + sy / (TILE_HEIGHT / 2)) / 2;
  const tileY = (sy / (TILE_HEIGHT / 2) - sx / (TILE_WIDTH / 2)) / 2;
  return { x: tileX, y: tileY };
}

/** Floor fractional tile coords to integer grid cell. */
export function floorTile(coord: { x: number; y: number }): TileCoord {
  return { x: Math.floor(coord.x), y: Math.floor(coord.y) };
}

export function tileCenterScreen(tileX: number, tileY: number): { x: number; y: number } {
  const top = isoToScreen(tileX, tileY);
  return { x: top.x, y: top.y + TILE_HEIGHT / 2 };
}

export function inMapBounds(tileX: number, tileY: number): boolean {
  return tileX >= 0 && tileY >= 0 && tileX < MAP_WIDTH && tileY < MAP_HEIGHT;
}

/** Screen-space bounds covering all map tiles (for camera). */
export function getMapScreenBounds(padding = 180): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  const corners = [
    tileCenterScreen(0, 0),
    tileCenterScreen(MAP_WIDTH - 1, 0),
    tileCenterScreen(0, MAP_HEIGHT - 1),
    tileCenterScreen(MAP_WIDTH - 1, MAP_HEIGHT - 1),
  ];

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const c of corners) {
    minX = Math.min(minX, c.x - TILE_WIDTH / 2);
    maxX = Math.max(maxX, c.x + TILE_WIDTH / 2);
    minY = Math.min(minY, c.y - TILE_HEIGHT);
    maxY = Math.max(maxY, c.y + TILE_HEIGHT);
  }

  return {
    x: minX - padding,
    y: minY - padding,
    width: maxX - minX + padding * 2,
    height: maxY - minY + padding * 2,
  };
}

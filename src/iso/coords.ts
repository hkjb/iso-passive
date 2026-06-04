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

/** Tile grid → screen pixels (center of the tile diamond). */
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
  return isoToScreen(tileX, tileY);
}

export function inMapBounds(tileX: number, tileY: number): boolean {
  return tileX >= 0 && tileY >= 0 && tileX < MAP_WIDTH && tileY < MAP_HEIGHT;
}

export type MapBoundsPadding =
  | number
  | { top?: number; right?: number; bottom?: number; left?: number };

function resolveMapBoundsPadding(padding: MapBoundsPadding): {
  top: number;
  right: number;
  bottom: number;
  left: number;
} {
  if (typeof padding === 'number') {
    return { top: padding, right: padding, bottom: padding, left: padding };
  }
  return {
    top: padding.top ?? 0,
    right: padding.right ?? 0,
    bottom: padding.bottom ?? 0,
    left: padding.left ?? 0,
  };
}

/** Screen-space bounds covering all map tiles (for camera pan limits). */
export function getMapScreenBounds(padding: MapBoundsPadding = 180): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  const pad = resolveMapBoundsPadding(padding);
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
    x: minX - pad.left,
    y: minY - pad.top,
    width: maxX - minX + pad.left + pad.right,
    height: maxY - minY + pad.top + pad.bottom,
  };
}

/** Visual center of the tile diamond (better for framing than bbox center). */
export function getMapVisualCenter(): { x: number; y: number } {
  return tileCenterScreen((MAP_WIDTH - 1) / 2, (MAP_HEIGHT - 1) / 2);
}

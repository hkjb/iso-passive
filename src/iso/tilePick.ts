import { isoToScreen, screenToIso, TILE_WIDTH, TILE_HEIGHT } from '@/iso/coords';

const HW = TILE_WIDTH / 2;
const HH = TILE_HEIGHT / 2;

/** Manhattan norm for the screen-space isometric diamond. */
export function diamondHitStrength(
  screenX: number,
  screenY: number,
  centerX: number,
  centerY: number
): number {
  const dx = Math.abs(screenX - centerX) / HW;
  const dy = Math.abs(screenY - centerY) / HH;
  return dx + dy;
}

export function isInsideTileDiamond(
  screenX: number,
  screenY: number,
  centerX: number,
  centerY: number
): boolean {
  return diamondHitStrength(screenX, screenY, centerX, centerY) <= 1;
}

export type TilePickContext = {
  mapWidth: number;
  mapHeight: number;
  /** Render elevation for tile (matches raised top face). */
  elevationAt: (tileX: number, tileY: number) => number;
  elevStep: number;
};

/**
 * Screen point → tile, using each candidate's raised diamond top.
 * When several tiles overlap in screen space, the highest elevation wins.
 */
export function pickTileAtScreen(
  screenX: number,
  screenY: number,
  ctx: TilePickContext
): { x: number; y: number } {
  const iso = screenToIso(screenX, screenY);
  const rx = Math.round(iso.x);
  const ry = Math.round(iso.y);

  const seen = new Set<string>();
  const candidates: { x: number; y: number }[] = [];
  const add = (tx: number, ty: number) => {
    const key = `${tx},${ty}`;
    if (seen.has(key)) return;
    seen.add(key);
    if (tx < 0 || ty < 0 || tx >= ctx.mapWidth || ty >= ctx.mapHeight) return;
    candidates.push({ x: tx, y: ty });
  };

  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      add(rx + dx, ry + dy);
    }
  }
  add(Math.floor(iso.x), Math.floor(iso.y));

  let bestTile = { x: rx, y: ry };
  let bestElev = -Infinity;
  let bestMiss = Infinity;

  for (const { x: tx, y: ty } of candidates) {
    const elev = ctx.elevationAt(tx, ty);
    const center = isoToScreen(tx, ty);
    const centerY = center.y - elev * ctx.elevStep;
    const hit = diamondHitStrength(screenX, screenY, center.x, centerY);

    if (hit <= 1 && elev >= bestElev) {
      bestElev = elev;
      bestTile = { x: tx, y: ty };
      bestMiss = 0;
      continue;
    }

    if (bestMiss > 0) {
      const miss = hit - 1;
      if (miss < bestMiss || (miss === bestMiss && elev > bestElev)) {
        bestMiss = miss;
        bestElev = elev;
        bestTile = { x: tx, y: ty };
      }
    }
  }

  if (
    bestTile.x >= 0 &&
    bestTile.y >= 0 &&
    bestTile.x < ctx.mapWidth &&
    bestTile.y < ctx.mapHeight
  ) {
    return bestTile;
  }
  return { x: 0, y: 0 };
}

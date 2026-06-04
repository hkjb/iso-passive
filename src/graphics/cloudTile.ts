import {
  inMapBounds,
  isoToScreen,
  TILE_HEIGHT,
  TILE_WIDTH,
} from '@/iso/coords';
import {
  ELEV_STEP,
  shadeColor,
  terrainElevation,
  tileRand,
} from '@/graphics/terrainVisual';
import type { TerrainType } from '@/world/terrain';

const CLOUD_TOP = 0xf1f3f5;
const CLOUD_TOP_HI = 0xffffff;
const CLOUD_FACE_L = 0xb8c2cc;
const CLOUD_FACE_R = 0xd0d8e0;

/** Extra elevation levels clouds float above local ground. */
const CLOUD_LIFT_MIN = 2;
const CLOUD_LIFT_MAX = 4;

function drawDiamondPath(
  g: Phaser.GameObjects.Graphics,
  cx: number,
  cy: number,
  w: number,
  h: number
): void {
  const hw = w / 2;
  const hh = h / 2;
  g.beginPath();
  g.moveTo(cx, cy + hh);
  g.lineTo(cx + hw, cy);
  g.lineTo(cx, cy - hh);
  g.lineTo(cx - hw, cy);
  g.closePath();
}

function drawCloudFaces(
  g: Phaser.GameObjects.Graphics,
  cx: number,
  topY: number,
  hw: number,
  hh: number,
  faceH: number
): void {
  g.fillStyle(shadeColor(CLOUD_FACE_L, 0.92), 1);
  g.beginPath();
  g.moveTo(cx - hw, topY);
  g.lineTo(cx, topY + hh);
  g.lineTo(cx, topY + hh + faceH);
  g.lineTo(cx - hw, topY + faceH);
  g.closePath();
  g.fillPath();

  g.fillStyle(shadeColor(CLOUD_FACE_R, 0.95), 1);
  g.beginPath();
  g.moveTo(cx + hw, topY);
  g.lineTo(cx, topY + hh);
  g.lineTo(cx, topY + hh + faceH);
  g.lineTo(cx + hw, topY + faceH);
  g.closePath();
  g.fillPath();
}

/** Foot anchor for positioning a cloud graphics object (local origin). */
export function cloudTileOrigin(tileX: number, tileY: number): { x: number; y: number } {
  return isoToScreen(tileX, tileY);
}

/** One isometric cloud tile — draw in local space with origin at tile foot. */
export function drawCloudTile(
  g: Phaser.GameObjects.Graphics,
  tileX: number,
  tileY: number,
  groundElev: number,
  thickness: number
): void {
  const foot = { x: 0, y: 0 };
  const hw = TILE_WIDTH / 2;
  const hh = TILE_HEIGHT / 2;
  const cloudElev = groundElev + thickness;
  const topY = foot.y - cloudElev * ELEV_STEP;
  const faceH = thickness * ELEV_STEP;

  if (faceH > 0) {
    drawCloudFaces(g, foot.x, topY, hw, hh, faceH);
  }

  const variance = 0.9 + tileRand(tileX, tileY, 95) * 0.14;
  const topColor = shadeColor(CLOUD_TOP, variance);
  g.fillStyle(topColor, 1);
  g.lineStyle(1, shadeColor(CLOUD_TOP, 0.75), 0.18);
  drawDiamondPath(g, foot.x, topY, TILE_WIDTH, TILE_HEIGHT);
  g.fillPath();
  g.strokePath();

  g.lineStyle(1, CLOUD_TOP_HI, 0.35);
  g.beginPath();
  g.moveTo(foot.x - hw, topY);
  g.lineTo(foot.x, topY - hh);
  g.strokePath();

  const puff = 3 + tileRand(tileX, tileY, 96) * 4;
  g.fillStyle(CLOUD_TOP_HI, 0.22 + tileRand(tileX, tileY, 97) * 0.12);
  g.fillCircle(
    foot.x + (tileRand(tileX, tileY, 98) - 0.5) * hw * 0.35,
    topY - hh * 0.35 - puff,
    4 + tileRand(tileX, tileY, 99) * 3
  );
}

export function cloudThicknessAt(tileX: number, tileY: number): number {
  const t =
    CLOUD_LIFT_MIN +
    Math.floor(tileRand(tileX, tileY, 94) * (CLOUD_LIFT_MAX - CLOUD_LIFT_MIN + 1));
  return Math.min(CLOUD_LIFT_MAX, Math.max(CLOUD_LIFT_MIN, t));
}

export function groundElevationFor(terrain: TerrainType | null): number {
  if (!terrain) return 0;
  return terrainElevation(terrain);
}

type BlobCell = { x: number; y: number };

const NEIGHBORS: [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [-1, 1],
  [1, -1],
  [-1, -1],
];

/** Bias seeds toward the north-west (upper on screen) so clouds do not hug the map rim. */
function pickCloudBlobSeed(
  mapW: number,
  mapH: number,
  seed: number,
  blobIndex: number
): { x: number; y: number } {
  const margin = 6;
  const w = Math.max(1, mapW - margin * 2);
  const h = Math.max(1, mapH - margin * 2);
  const skew = tileRand(seed, blobIndex, 80);
  const skew2 = tileRand(seed, blobIndex, 81);
  const sx = margin + Math.floor(skew * skew * w);
  const sy = margin + Math.floor((1 - skew2 * 0.82) * skew2 * h);
  return { x: sx, y: sy };
}

/** Drop mask cells that sit on the lower screen band (iso map “south” reads as bottom). */
export function trimCloudMaskToUpperSky(
  mask: boolean[][],
  mapW: number,
  mapH: number,
  keepUpperFraction = 0.68
): void {
  let minY = Infinity;
  let maxY = -Infinity;
  for (let ty = 0; ty < mapH; ty++) {
    for (let tx = 0; tx < mapW; tx++) {
      const y = isoToScreen(tx, ty).y;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  const cutoff = minY + (maxY - minY) * keepUpperFraction;
  for (let ty = 0; ty < mapH; ty++) {
    for (let tx = 0; tx < mapW; tx++) {
      if (mask[ty]?.[tx] && isoToScreen(tx, ty).y > cutoff) {
        mask[ty][tx] = false;
      }
    }
  }
}

function growCloudBlob(
  mask: boolean[][],
  mapW: number,
  mapH: number,
  seed: number,
  blobIndex: number,
  targetCells: number
): void {
  const { x: sx, y: sy } = pickCloudBlobSeed(mapW, mapH, seed, blobIndex);
  if (!inMapBounds(sx, sy)) return;

  const frontier: BlobCell[] = [{ x: sx, y: sy }];
  let placed = 0;

  while (frontier.length > 0 && placed < targetCells) {
    const pick = Math.floor(
      tileRand(seed, blobIndex, 82 + placed) * frontier.length
    );
    const cell = frontier.splice(pick, 1)[0]!;
    const { x, y } = cell;
    if (mask[y]![x]) continue;

    mask[y]![x] = true;
    placed++;

    for (const [dx, dy] of NEIGHBORS) {
      const nx = x + dx;
      const ny = y + dy;
      if (!inMapBounds(nx, ny)) continue;
      if (mask[ny]![nx]) continue;
      const chance =
        dx === 0 || dy === 0
          ? 0.88 + tileRand(nx, ny, blobIndex * 17) * 0.1
          : 0.55 + tileRand(nx, ny, blobIndex * 17 + 1) * 0.25;
      if (tileRand(nx, ny, blobIndex * 31 + placed) < chance) {
        frontier.push({ x: nx, y: ny });
      }
    }
  }
}

/** Organic contiguous cloud regions seeded across the map. */
export function buildCloudMask(
  mapW: number,
  mapH: number,
  seed: number
): boolean[][] {
  const mask = Array.from({ length: mapH }, () =>
    Array.from({ length: mapW }, () => false)
  );

  const blobCount = 5 + Math.floor(tileRand(seed, 0, 88) * 4);
  for (let b = 0; b < blobCount; b++) {
    const target =
      40 + Math.floor(tileRand(seed, b, 89) * 70);
    growCloudBlob(mask, mapW, mapH, seed, b, target);
  }

  trimCloudMaskToUpperSky(mask, mapW, mapH);

  return mask;
}

export function countCloudTiles(mask: boolean[][]): number {
  let n = 0;
  for (let y = 0; y < mask.length; y++) {
    for (let x = 0; x < (mask[y]?.length ?? 0); x++) {
      if (mask[y]![x]) n++;
    }
  }
  return n;
}

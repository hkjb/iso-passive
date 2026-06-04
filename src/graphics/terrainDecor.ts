import Phaser from 'phaser';
import { TILE_HEIGHT, inMapBounds } from '@/iso/coords';
import { tileRand } from '@/graphics/terrainVisual';
import { tileElevationForRiver } from '@/world/rivers';
import type { TerrainType } from '@/world/terrain';

const TREE_TRUNK = 0x5b3b28;
const TREE_CANOPY = 0x2f6b3c;
const TREE_CANOPY_HI = 0x3f8a4e;
const ROCK_COLOR = 0x9aa0a8;
const ROCK_SHADE = 0x6b7178;

const HILL_PALETTE = {
  lo: 0x6d8262,
  mid: 0x8aa876,
  hi: 0xa8c492,
  earth: 0x7a7358,
};

const MTN = {
  shadow: 0x3d4451,
  rock: 0x5c6370,
  face: 0x7b8494,
  highlight: 0xa8b4c4,
  snow: 0xf1f5f9,
  snowShade: 0xd8dee9,
};

/** Screen Y of the top face of an isometric tile (diamond apex). */
export function tileTopApexY(topY: number): number {
  return topY - TILE_HEIGHT / 2;
}

export function drawTreeVariant(
  g: Phaser.GameObjects.Graphics,
  x: number,
  topY: number,
  tileX: number,
  tileY: number,
  edge: boolean
): void {
  const variant = Math.floor(tileRand(tileX, tileY, 2) * (edge ? 3 : 5));
  const y = tileTopApexY(topY) + 2;

  if (variant === 0) {
    drawPineTree(g, x, y, tileX, tileY);
  } else if (variant === 1) {
    drawRoundTree(g, x, y, tileX, tileY, edge);
  } else if (variant === 2) {
    drawTallPine(g, x, y, tileX, tileY);
  } else if (variant === 3) {
    drawTwinPine(g, x, y, tileX, tileY);
  } else {
    drawSparseTree(g, x, y, tileX, tileY);
  }
}

function drawPineTree(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  tileX: number,
  tileY: number
): void {
  const scale = 0.85 + tileRand(tileX, tileY, 11) * 0.3;
  const w = 5 * scale;
  const h = 12 * scale;
  g.fillStyle(TREE_TRUNK, 1);
  g.fillRect(x - 1, y - 3, 2, 5);
  g.fillStyle(TREE_CANOPY, 1);
  g.fillTriangle(x - w, y - 2, x + w, y - 2, x, y - 2 - h);
  g.fillStyle(TREE_CANOPY_HI, 1);
  g.fillTriangle(x - w * 0.7, y - 4, x + w * 0.7, y - 4, x, y - 2 - h);
}

function drawTallPine(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  tileX: number,
  tileY: number
): void {
  const h = 16 + tileRand(tileX, tileY, 12) * 6;
  g.fillStyle(TREE_TRUNK, 1);
  g.fillRect(x - 1, y - 2, 2, 6);
  g.fillStyle(TREE_CANOPY, 1);
  g.fillTriangle(x - 4, y, x + 4, y, x, y - h);
  g.fillStyle(TREE_CANOPY_HI, 0.85);
  g.fillTriangle(x - 2.5, y - h * 0.35, x + 2.5, y - h * 0.35, x, y - h);
}

function drawTwinPine(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  tileX: number,
  tileY: number
): void {
  const off = 5 + tileRand(tileX, tileY, 13) * 3;
  drawPineTree(g, x - off, y, tileX, tileY);
  drawPineTree(g, x + off * 0.85, y + 1, tileX + 1, tileY);
}

function drawRoundTree(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  tileX: number,
  tileY: number,
  edge: boolean
): void {
  const r = edge ? 4 + tileRand(tileX, tileY, 14) * 2 : 5 + tileRand(tileX, tileY, 14) * 3;
  g.fillStyle(TREE_TRUNK, 1);
  g.fillRect(x - 1, y - 2, 2, 4);
  g.fillStyle(0x4a8a58, 1);
  g.fillCircle(x, y - r - 2, r);
  g.fillStyle(0x5fa06e, 0.9);
  g.fillCircle(x - r * 0.45, y - r, r * 0.65);
  g.fillCircle(x + r * 0.35, y - r * 0.8, r * 0.55);
}

export function drawSparseTree(
  g: Phaser.GameObjects.Graphics,
  x: number,
  topY: number,
  tileX: number,
  tileY: number
): void {
  const y = tileTopApexY(topY) + 2;
  g.fillStyle(TREE_TRUNK, 1);
  g.fillRect(x - 1, y - 2, 2, 4);
  const r = 3.5 + tileRand(tileX, tileY, 15) * 2;
  g.fillStyle(0x4a8a58, 1);
  g.fillCircle(x, y - 5, r);
  g.fillStyle(0x5fa06e, 0.9);
  g.fillCircle(x - 2, y - 4, r * 0.6);
}

export function drawRock(
  g: Phaser.GameObjects.Graphics,
  x: number,
  topY: number,
  tileX: number,
  tileY: number
): void {
  const y = tileTopApexY(topY) + 3;
  const variant = Math.floor(tileRand(tileX, tileY, 16) * 3);
  if (variant === 0) {
    g.fillStyle(ROCK_SHADE, 1);
    g.lineStyle(1, 0x5c636a, 0.7);
    g.beginPath();
    g.moveTo(x - 6, y + 1);
    g.lineTo(x - 2, y - 7);
    g.lineTo(x + 5, y - 4);
    g.lineTo(x + 4, y + 2);
    g.closePath();
    g.fillPath();
    g.strokePath();
    g.fillStyle(ROCK_COLOR, 1);
    g.fillTriangle(x - 4, y, x + 1, y, x - 1, y - 5);
  } else if (variant === 1) {
    g.fillStyle(ROCK_SHADE, 1);
    g.fillEllipse(x, y - 2, 10, 6);
    g.fillStyle(ROCK_COLOR, 1);
    g.fillEllipse(x - 2, y - 4, 5, 4);
  } else {
    g.fillStyle(ROCK_COLOR, 1);
    g.fillRect(x - 5, y - 4, 10, 5);
    g.fillStyle(ROCK_SHADE, 1);
    g.fillRect(x - 3, y - 6, 6, 3);
  }
}

/** Rolling hill — soft mound with grass, not a bare rock. */
export function drawHillMound(
  g: Phaser.GameObjects.Graphics,
  cx: number,
  topY: number,
  tileX: number,
  tileY: number
): void {
  const y = tileTopApexY(topY) + 4;
  const scale = 0.88 + tileRand(tileX, tileY, 17) * 0.22;
  const w = 18 * scale;
  const h = 9 * scale;
  const shift = (tileRand(tileX, tileY, 18) - 0.5) * 5;

  g.fillStyle(HILL_PALETTE.lo, 0.85);
  g.fillEllipse(cx + shift, y - 1, w, h * 0.95);
  g.fillStyle(HILL_PALETTE.mid, 1);
  g.fillEllipse(cx + shift - 2, y - 3, w * 0.82, h * 0.78);
  g.fillStyle(HILL_PALETTE.hi, 0.92);
  g.fillEllipse(cx + shift - 4, y - 5, w * 0.55, h * 0.55);

  g.lineStyle(1, HILL_PALETTE.earth, 0.35);
  g.beginPath();
  g.arc(cx + shift - 3, y - 2, w * 0.38, Math.PI * 1.05, Math.PI * 1.65);
  g.strokePath();

  const tufts = 2 + Math.floor(tileRand(tileX, tileY, 19) * 2);
  for (let i = 0; i < tufts; i++) {
    const tx = cx + shift + (tileRand(tileX, tileY, 20 + i) - 0.5) * w * 0.5;
    const ty = y - 4 - tileRand(tileX, tileY, 24 + i) * 4;
    g.fillStyle(0x5f8f55, 1);
    g.fillTriangle(tx - 2, ty + 2, tx + 2, ty + 2, tx, ty - 3);
    g.fillStyle(0x7cad68, 0.9);
    g.fillTriangle(tx - 1, ty + 1, tx + 1, ty + 1, tx, ty - 2);
  }
}

export function drawMountainPeak(
  g: Phaser.GameObjects.Graphics,
  tileX: number,
  tileY: number,
  cx: number,
  topY: number
): void {
  const baseY = tileTopApexY(topY) + 4;
  const peakH = 22 + tileRand(tileX, tileY, 6) * 16;
  const variant = Math.floor(tileRand(tileX, tileY, 5) * 3);

  if (variant === 0) {
    drawMountainMassif(g, cx, baseY, peakH, tileX, tileY);
  } else if (variant === 1) {
    drawMountainCrag(g, cx, baseY, peakH, tileX, tileY);
  } else {
    drawMountainSpire(g, cx, baseY, peakH, tileX, tileY);
  }
}

function drawSnowCap(
  g: Phaser.GameObjects.Graphics,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  px: number,
  py: number
): void {
  g.fillStyle(MTN.snowShade, 0.9);
  g.fillTriangle(ax, ay, bx, by, px, py);
  g.fillStyle(MTN.snow, 1);
  g.fillTriangle(ax + (px - ax) * 0.15, ay, bx - (bx - px) * 0.12, by, px, py);
}

function drawMountainMassif(
  g: Phaser.GameObjects.Graphics,
  cx: number,
  baseY: number,
  peakH: number,
  tileX: number,
  tileY: number
): void {
  const lean = (tileRand(tileX, tileY, 7) - 0.5) * 5;
  const apexY = baseY - peakH;
  const midY = baseY - peakH * 0.55;

  g.fillStyle(MTN.shadow, 1);
  g.fillTriangle(cx - 15, baseY, cx + 14, baseY, cx + lean + 4, apexY);
  g.fillStyle(MTN.rock, 1);
  g.fillTriangle(cx - 14, baseY, cx + 2, baseY, cx + lean - 2, apexY);
  g.fillStyle(MTN.face, 1);
  g.fillTriangle(cx - 9, baseY, cx - 3, baseY, cx + lean - 4, midY);
  g.fillStyle(MTN.highlight, 0.85);
  g.fillTriangle(cx - 6, midY, cx + 1, midY, cx + lean - 1, apexY + peakH * 0.12);

  drawSnowCap(g, cx - 4, midY - 2, cx + 6, midY - 1, cx + lean, apexY);

  g.lineStyle(1, MTN.shadow, 0.55);
  g.beginPath();
  g.moveTo(cx - 14, baseY);
  g.lineTo(cx + lean - 2, apexY);
  g.strokePath();
}

function drawMountainCrag(
  g: Phaser.GameObjects.Graphics,
  cx: number,
  baseY: number,
  peakH: number,
  tileX: number,
  tileY: number
): void {
  const h = peakH * 0.92;
  const j = (tileRand(tileX, tileY, 8) - 0.5) * 4;

  g.fillStyle(MTN.shadow, 1);
  g.beginPath();
  g.moveTo(cx - 14, baseY);
  g.lineTo(cx - 6, baseY - h * 0.45);
  g.lineTo(cx - 2 + j, baseY - h);
  g.lineTo(cx + 5, baseY - h * 0.72);
  g.lineTo(cx + 13, baseY - h * 0.35);
  g.lineTo(cx + 14, baseY);
  g.closePath();
  g.fillPath();

  g.fillStyle(MTN.face, 1);
  g.fillTriangle(cx - 10, baseY, cx - 4, baseY, cx - 3, baseY - h * 0.88);
  g.fillStyle(MTN.highlight, 0.9);
  g.fillTriangle(cx - 5, baseY - h * 0.5, cx, baseY - h * 0.48, cx - 1 + j, baseY - h);

  drawSnowCap(
    g,
    cx - 2,
    baseY - h * 0.72,
    cx + 4,
    baseY - h * 0.68,
    cx + 1 + j,
    baseY - h
  );
}

function drawMountainSpire(
  g: Phaser.GameObjects.Graphics,
  cx: number,
  baseY: number,
  peakH: number,
  tileX: number,
  tileY: number
): void {
  const w = 11 + tileRand(tileX, tileY, 9) * 5;
  const h = peakH * 0.88;
  const apexY = baseY - h;
  const footL = cx - w;
  const footR = cx + w;

  g.fillStyle(MTN.shadow, 1);
  g.fillTriangle(footL, baseY, footR, baseY, cx + 3, apexY);
  g.fillStyle(MTN.rock, 1);
  g.fillTriangle(footL + 2, baseY, footR - w * 0.45, baseY, cx - 1, apexY);
  g.fillStyle(MTN.face, 1);
  g.fillTriangle(footL + 4, baseY, footL + w * 0.55, baseY, cx - 2, apexY + h * 0.2);

  const snowLine = apexY + h * 0.28;
  drawSnowCap(g, cx - 5, snowLine, cx + 5, snowLine, cx, apexY);

  g.fillStyle(MTN.shadow, 0.35);
  g.fillEllipse(cx, baseY + 1, w * 1.35, 5);
}

const RIVER_WATER = 0x3d7faa;
const RIVER_FOAM = 0x9ed4f0;
const RIVER_BANK = 0x4a7a52;

/** Channel streak and bank hints on river terrain tiles. */
export function drawRiverChannel(
  g: Phaser.GameObjects.Graphics,
  tx: number,
  ty: number,
  cx: number,
  topY: number,
  terrain: TerrainType[][],
  heights: number[][] | null,
  seaLevel: number
): void {
  const apexY = tileTopApexY(topY);
  const elevAt = (x: number, y: number) => {
    if (!heights) {
      const t = terrain[y]?.[x];
      if (t === 'mountain') return 4;
      if (t === 'hill') return 3;
      if (t === 'river' || t === 'water' || t === 'deep_water') return 0;
      return 2;
    }
    return tileElevationForRiver(terrain, heights, seaLevel, x, y);
  };

  const dirs = [
    { dx: 1, dy: 0 },
    { dx: -1, dy: 0 },
    { dx: 0, dy: 1 },
    { dx: 0, dy: -1 },
  ];

  let lowElev = Infinity;
  let highElev = -Infinity;
  let flowDx = 0;
  let flowDy = 1;

  const here = elevAt(tx, ty);
  for (const { dx, dy } of dirs) {
    const nx = tx + dx;
    const ny = ty + dy;
    if (!inMapBounds(nx, ny)) continue;
    const e = elevAt(nx, ny);
    if (e < lowElev) {
      lowElev = e;
      flowDx = dx;
      flowDy = dy;
    }
    if (e > highElev) highElev = e;
  }

  if (lowElev >= here) {
    flowDx = 0;
    flowDy = 1;
  }

  const len = 10 + tileRand(tx, ty, 61) * 4;
  const ox = flowDx * len * 0.35;
  const oy = flowDy * len * 0.2 - 4;

  g.fillStyle(RIVER_WATER, 0.55);
  g.fillEllipse(cx + ox * 0.3, apexY + 2, 9, 4);
  g.lineStyle(2, RIVER_WATER, 0.75);
  g.beginPath();
  g.moveTo(cx - ox, apexY - oy);
  g.lineTo(cx + ox, apexY + oy);
  g.strokePath();
  g.lineStyle(1, RIVER_FOAM, 0.45);
  g.beginPath();
  g.moveTo(cx - ox * 0.6, apexY - oy * 0.6 + 1);
  g.lineTo(cx + ox * 0.5, apexY + oy * 0.5 + 1);
  g.strokePath();

  for (const { dx, dy } of dirs) {
    const nx = tx + dx;
    const ny = ty + dy;
    if (!inMapBounds(nx, ny)) continue;
    const t = terrain[ny][nx];
    if (t === 'grass' || t === 'forest') {
      g.fillStyle(RIVER_BANK, 0.5);
      const bx = cx + dx * 8;
      const by = apexY + dy * 4;
      g.fillRect(bx - 1, by, 2, 4);
    }
  }
}

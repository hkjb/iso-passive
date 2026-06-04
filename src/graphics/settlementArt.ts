import Phaser from 'phaser';
import { shadeColor, tileRand } from '@/graphics/terrainVisual';

/** Shared chunky medieval palette for castle, houses, and towers. */
export const SETTLEMENT = {
  outline: 0x1a1a2e,
  stroke: 2,
  stoneDark: 0x4a5568,
  stoneMid: 0x718096,
  stoneLight: 0xa8b4c4,
  stoneWarm: 0x9a8b7a,
  wood: 0x6b4f3a,
  woodDark: 0x4a3728,
  roof: 0x3d4f5f,
  roofHi: 0x5a6d7d,
  roofTrim: 0x2d3748,
  door: 0x3d405b,
  accent: 0xe9c46a,
  towerCap: 0x4a5568,
  farmGreen: 0x81b29a,
  farmLoft: 0x6a994e,
  banner: 0xc1121f,
} as const;

type Scene = Phaser.Scene;

function addStoneBlock(
  scene: Scene,
  container: Phaser.GameObjects.Container,
  x: number,
  y: number,
  w: number,
  h: number,
  color: number
): Phaser.GameObjects.Rectangle {
  const r = scene.add.rectangle(x, y, w, h, color);
  r.setStrokeStyle(SETTLEMENT.stroke, SETTLEMENT.outline).setOrigin(0.5, 1);
  container.add(r);
  return r;
}

function drawCrenellations(
  g: Phaser.GameObjects.Graphics,
  left: number,
  right: number,
  y: number,
  merlonW: number,
  merlonH: number,
  color: number
): void {
  g.fillStyle(color, 1);
  const span = right - left;
  const count = Math.max(3, Math.floor(span / (merlonW + 2)));
  const step = span / count;
  for (let i = 0; i < count; i++) {
    const x = left + i * step + 1;
    g.fillRect(x, y - merlonH, merlonW, merlonH);
  }
}

function drawCastleTower(
  g: Phaser.GameObjects.Graphics,
  x: number,
  baseY: number,
  towerW: number,
  shaftH: number,
  roofH: number
): void {
  g.fillStyle(SETTLEMENT.stoneDark, 1);
  g.fillRect(x - towerW / 2, baseY - shaftH, towerW, shaftH);
  g.fillStyle(SETTLEMENT.stoneMid, 1);
  g.fillRect(x - towerW * 0.42, baseY - shaftH, towerW * 0.55, shaftH);
  drawCrenellations(
    g,
    x - towerW * 0.48,
    x + towerW * 0.48,
    baseY - shaftH,
    3,
    4,
    SETTLEMENT.towerCap
  );
  g.fillStyle(SETTLEMENT.roof, 1);
  g.fillTriangle(
    x - towerW * 0.55,
    baseY - shaftH - 2,
    x + towerW * 0.55,
    baseY - shaftH - 2,
    x,
    baseY - shaftH - roofH
  );
  g.fillStyle(SETTLEMENT.roofHi, 0.9);
  g.fillTriangle(
    x - towerW * 0.35,
    baseY - shaftH - 2,
    x + towerW * 0.15,
    baseY - shaftH - 2,
    x,
    baseY - shaftH - roofH * 0.92
  );
  g.lineStyle(1, SETTLEMENT.outline, 0.45);
  g.strokeTriangle(
    x - towerW * 0.55,
    baseY - shaftH - 2,
    x + towerW * 0.55,
    baseY - shaftH - 2,
    x,
    baseY - shaftH - roofH
  );
}

/** Feet at container origin (0,0); shapes grow upward with setOrigin(0.5, 1). */
export function addCastleArt(
  scene: Scene,
  container: Phaser.GameObjects.Container,
  w: number,
  h: number,
  tileX: number,
  tileY: number
): void {
  const g = scene.add.graphics();
  const variant = Math.floor(tileRand(tileX, tileY, 40) * 3);
  const lean = (tileRand(tileX, tileY, 41) - 0.5) * 3;

  const wallH = h * 0.4;
  const keepH = h * 0.36;
  const towerH = h * 0.48;
  const towerOff = w * 0.38;
  const gateW = 12;

  g.fillStyle(0x000000, 0.16);
  g.fillEllipse(lean, 3, w * 1.05, 9);

  g.fillStyle(SETTLEMENT.stoneDark, 1);
  g.beginPath();
  g.moveTo(-w * 0.54 + lean, 0);
  g.lineTo(w * 0.54 + lean, 0);
  g.lineTo(w * 0.44 + lean, -wallH);
  g.lineTo(-w * 0.44 + lean, -wallH);
  g.closePath();
  g.fillPath();

  g.fillStyle(SETTLEMENT.stoneMid, 1);
  g.fillTriangle(
    -w * 0.44 + lean,
    -wallH,
    w * 0.1 + lean,
    -wallH,
    -w * 0.54 + lean,
    0
  );
  g.fillStyle(SETTLEMENT.stoneLight, 0.95);
  g.fillTriangle(
    -w * 0.12 + lean,
    -wallH,
    w * 0.44 + lean,
    -wallH,
    w * 0.54 + lean,
    0
  );

  g.lineStyle(1, SETTLEMENT.outline, 0.35);
  for (let band = 0; band < 3; band++) {
    const by = -wallH * 0.25 - band * (wallH * 0.22);
    g.lineBetween(-w * 0.4 + lean, by, w * 0.38 + lean, by);
  }

  const keepW = w * 0.62;
  const keepY = -wallH;
  g.fillStyle(SETTLEMENT.stoneMid, 1);
  g.fillRect(-keepW / 2 + lean, keepY - keepH, keepW, keepH);
  g.fillStyle(SETTLEMENT.stoneLight, 1);
  g.fillRect(-keepW * 0.38 + lean, keepY - keepH, keepW * 0.5, keepH);
  drawCrenellations(
    g,
    -keepW * 0.42 + lean,
    keepW * 0.42 + lean,
    keepY - keepH,
    4,
    5,
    SETTLEMENT.stoneDark
  );

  drawCastleTower(g, -towerOff + lean, -wallH * 0.08, 11, towerH, 14);
  drawCastleTower(g, towerOff + lean, -wallH * 0.1, 10, towerH * 0.96, 13);

  if (variant >= 1) {
    drawCastleTower(g, lean, keepY - keepH * 0.15, 8, towerH * 0.72, 11);
  }

  const gateTop = -wallH * 0.55;
  g.fillStyle(SETTLEMENT.woodDark, 1);
  g.fillRect(-gateW / 2 + lean, gateTop - 14, gateW, 14);
  g.fillStyle(SETTLEMENT.door, 1);
  g.beginPath();
  g.moveTo(-gateW / 2 + lean, gateTop);
  g.lineTo(gateW / 2 + lean, gateTop);
  g.lineTo(lean, gateTop - 11);
  g.closePath();
  g.fillPath();
  g.lineStyle(1, SETTLEMENT.outline, 0.55);
  g.strokePath();
  g.lineStyle(2, SETTLEMENT.wood, 0.5);
  g.lineBetween(lean, gateTop - 2, lean, gateTop - 12);

  const winY = keepY - keepH * 0.55;
  for (const wx of [-keepW * 0.22 + lean, keepW * 0.18 + lean]) {
    g.fillStyle(0x87ceeb, 0.75);
    g.fillRect(wx - 2, winY - 3, 5, 6);
    g.lineStyle(1, SETTLEMENT.outline, 0.5);
    g.strokeRect(wx - 2, winY - 3, 5, 6);
  }

  const bannerX = towerOff + lean;
  const bannerTop = -wallH - towerH - 10;
  g.lineStyle(2, SETTLEMENT.woodDark, 0.9);
  g.lineBetween(bannerX, bannerTop + 16, bannerX, bannerTop);
  g.fillStyle(SETTLEMENT.banner, 1);
  g.fillTriangle(bannerX, bannerTop, bannerX + 9, bannerTop + 4, bannerX, bannerTop + 10);
  g.fillStyle(SETTLEMENT.accent, 0.95);
  g.fillCircle(bannerX, bannerTop + 14, 3.5);
  g.lineStyle(1, SETTLEMENT.outline, 0.6);
  g.strokeCircle(bannerX, bannerTop + 14, 3.5);

  container.add(g);
}

export function addHouseArt(
  scene: Scene,
  container: Phaser.GameObjects.Container,
  w: number,
  h: number,
  tileX: number,
  tileY: number
): void {
  const variant = Math.floor(tileRand(tileX, tileY, 50) * 4);
  const bodyH = h * (0.68 + tileRand(tileX, tileY, 51) * 0.1);
  const bodyColor =
    variant === 3
      ? shadeColor(SETTLEMENT.stoneLight, 0.92)
      : SETTLEMENT.stoneLight;

  addStoneBlock(scene, container, 0, 0, w, bodyH, bodyColor);

  const roofColor =
    variant === 1 ? 0x6b4f3a : variant === 2 ? 0x4a5d6e : SETTLEMENT.roof;
  const roof = scene.add.rectangle(0, -bodyH, w + 5, 9, roofColor);
  roof.setStrokeStyle(1, SETTLEMENT.roofTrim).setOrigin(0.5, 1);
  container.add(roof);

  if (variant !== 3) {
    const chimneyX = (tileRand(tileX, tileY, 52) - 0.5) * w * 0.5;
    addStoneBlock(scene, container, chimneyX, -bodyH - 4, 6, 11, SETTLEMENT.stoneDark);
  }

  addStoneBlock(scene, container, 0, -4, 9, 12, SETTLEMENT.door);

  const winY = -bodyH * 0.55;
  const winCount = variant === 0 ? 2 : 1;
  for (let i = 0; i < winCount; i++) {
    const wx = (i - (winCount - 1) / 2) * w * 0.28;
    const win = scene.add.rectangle(wx, winY, 6, 6, 0xa8dadc, 0.9);
    win.setStrokeStyle(1, SETTLEMENT.outline).setOrigin(0.5, 0.5);
    container.add(win);
  }

  if (variant === 2) {
    const porch = scene.add.rectangle(w * 0.38, -2, 8, 6, SETTLEMENT.wood);
    porch.setOrigin(0.5, 1);
    container.add(porch);
  }
}

export function addFarmArt(
  scene: Scene,
  container: Phaser.GameObjects.Container,
  w: number,
  h: number,
  tileX: number,
  tileY: number
): void {
  const variant = Math.floor(tileRand(tileX, tileY, 60) * 3);
  const barnH = h * 0.76;
  const barnColor =
    variant === 1 ? shadeColor(SETTLEMENT.farmGreen, 1.05) : SETTLEMENT.farmGreen;

  addStoneBlock(scene, container, 0, 0, w, barnH, barnColor);
  const loft = scene.add.rectangle(0, -barnH, w - 3, 8, SETTLEMENT.farmLoft);
  loft.setOrigin(0.5, 1);
  container.add(loft);

  if (variant === 0) {
    const silo = scene.add.circle(w * 0.38, -barnH * 0.45, 6, SETTLEMENT.stoneLight);
    silo.setStrokeStyle(1, SETTLEMENT.outline);
    container.add(silo);
  }

  addStoneBlock(scene, container, 0, -5, 11, 10, SETTLEMENT.door);

  const patchX = w * (0.3 + tileRand(tileX, tileY, 61) * 0.15);
  const patch = scene.add.rectangle(patchX, -2, 9, 4, 0x95d5b2, 0.85);
  patch.setOrigin(0.5, 1);
  container.add(patch);

  if (variant >= 1) {
    const fenceG = scene.add.graphics();
    fenceG.lineStyle(1, SETTLEMENT.woodDark, 0.7);
    fenceG.strokeRect(-w * 0.42, -3, w * 0.84, 5);
    container.add(fenceG);
  }
}

export function addTowerArt(
  scene: Scene,
  container: Phaser.GameObjects.Container,
  w: number,
  h: number,
  tileX: number,
  tileY: number
): void {
  const variant = Math.floor(tileRand(tileX, tileY, 70) * 3);
  const g = scene.add.graphics();

  const baseH = h * (0.36 + tileRand(tileX, tileY, 71) * 0.06);
  addStoneBlock(scene, container, 0, 0, w + 2, baseH, SETTLEMENT.stoneDark);

  const shaftW = w * (0.52 + tileRand(tileX, tileY, 72) * 0.12);
  const shaftH = h * 0.5;
  addStoneBlock(scene, container, 0, -baseH, shaftW, shaftH, SETTLEMENT.stoneMid);

  const capY = -baseH - shaftH;
  addStoneBlock(scene, container, 0, capY, w * 0.7, 7, SETTLEMENT.towerCap);
  addStoneBlock(scene, container, 0, capY - 7, w * 0.78, 5, SETTLEMENT.stoneLight);

  if (variant === 1) {
    addStoneBlock(scene, container, -w * 0.38, -baseH - shaftH * 0.45, 6, shaftH * 0.35, SETTLEMENT.stoneDark);
    addStoneBlock(scene, container, w * 0.38, -baseH - shaftH * 0.5, 6, shaftH * 0.3, SETTLEMENT.stoneDark);
  }

  const slitY = -baseH - shaftH * 0.55;
  const slit = scene.add.rectangle(0, slitY, 4, 12, 0x22223b, 0.55);
  slit.setOrigin(0.5, 0.5);
  container.add(slit);

  if (variant === 2) {
    g.fillStyle(SETTLEMENT.wood, 0.9);
    g.fillRect(-w * 0.55, -baseH - 4, w * 1.1, 4);
    const crenelCount = 4;
    for (let i = 0; i < crenelCount; i++) {
      const cx = -w * 0.3 + (i * w * 0.6) / (crenelCount - 1);
      g.fillRect(cx - 2, capY - 14, 4, 5);
    }
  } else {
    for (let i = -1; i <= 1; i++) {
      g.fillStyle(SETTLEMENT.stoneLight, 1);
      g.fillRect(i * 7 - 2, capY - 13, 4, 4);
    }
  }
  container.add(g);

  const beacon = scene.add.circle(0, capY - 16, 3, 0xffd166, variant === 2 ? 0.95 : 0);
  beacon.setStrokeStyle(1, SETTLEMENT.outline);
  if (variant === 2) container.add(beacon);
}

export function addBarracksArt(
  scene: Scene,
  container: Phaser.GameObjects.Container,
  w: number,
  h: number,
  tileX: number,
  tileY: number
): void {
  addStoneBlock(scene, container, 0, 0, w, h * 0.7, 0x4a4e69);
  const roof = scene.add.rectangle(0, -h * 0.7, w + 3, 8, 0x3d405b);
  roof.setStrokeStyle(1, SETTLEMENT.outline).setOrigin(0.5, 1);
  container.add(roof);
  const banner = scene.add.rectangle(
    (tileRand(tileX, tileY, 80) - 0.5) * w * 0.3,
    -h * 0.85,
    5,
    16,
    0xef476f
  );
  banner.setOrigin(0.5, 1);
  container.add(banner);
}

export function addMarketArt(
  scene: Scene,
  container: Phaser.GameObjects.Container,
  w: number,
  h: number,
  tileX: number,
  tileY: number
): void {
  addStoneBlock(scene, container, 0, 0, w, h * 0.65, 0xe9c46a);
  const awning = scene.add.rectangle(0, -h * 0.65 + 2, w + 8, 8, 0xc9184a);
  awning.setOrigin(0.5, 1);
  container.add(awning);
  const stall = scene.add.rectangle(
    w * 0.25,
    -4,
    8,
    6,
    shadeColor(0xe9c46a, 0.85)
  );
  stall.setOrigin(0.5, 1);
  container.add(stall);
  if (tileRand(tileX, tileY, 81) > 0.5) {
    const barrel = scene.add.circle(-w * 0.28, -3, 4, SETTLEMENT.wood);
    container.add(barrel);
  }
}

const GRAVE_GROUND = 0x4a5340;
const GRAVE_STONE = 0xb8bdc4;
const GRAVE_STONE_DARK = 0x8b9098;

/** Tombstones grow with the number of fallen heroes (capped for layout). */
export function addGraveyardArt(
  scene: Scene,
  container: Phaser.GameObjects.Container,
  w: number,
  h: number,
  fallenCount: number
): void {
  const plot = scene.add.ellipse(0, -2, w + 6, 14, GRAVE_GROUND);
  plot.setStrokeStyle(SETTLEMENT.stroke, SETTLEMENT.outline).setOrigin(0.5, 1);
  container.add(plot);

  const stones = Math.max(1, Math.min(6, fallenCount));
  const slots = [
    { x: -w * 0.34, y: -3, s: 1 },
    { x: w * 0.02, y: -5, s: 1.15 },
    { x: w * 0.34, y: -3, s: 1 },
    { x: -w * 0.18, y: -8, s: 0.9 },
    { x: w * 0.2, y: -8, s: 0.9 },
    { x: 0, y: -11, s: 0.8 },
  ];
  for (let i = 0; i < stones; i++) {
    const slot = slots[i];
    const sw = 8 * slot.s;
    const sh = h * 0.5 * slot.s;
    const body = scene.add.rectangle(slot.x, slot.y, sw, sh, GRAVE_STONE);
    body.setStrokeStyle(1, SETTLEMENT.outline).setOrigin(0.5, 1);
    const headY = slot.y - sh;
    const head = scene.add.circle(slot.x, headY + 2, sw * 0.5, GRAVE_STONE);
    head.setStrokeStyle(1, SETTLEMENT.outline);
    const cross = scene.add.rectangle(
      slot.x,
      slot.y - sh * 0.45,
      sw * 0.5,
      2,
      GRAVE_STONE_DARK
    );
    cross.setOrigin(0.5, 0.5);
    container.add([body, head, cross]);
  }

  if (fallenCount > 6) {
    const more = scene.add
      .text(0, -h * 0.62, `+${fallenCount - 6}`, {
        fontSize: '9px',
        color: '#dfe3e8',
        fontStyle: 'bold',
        stroke: '#22223b',
        strokeThickness: 2,
      })
      .setOrigin(0.5, 1);
    container.add(more);
  }
}

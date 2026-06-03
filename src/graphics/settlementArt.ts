import Phaser from 'phaser';

/** Shared chunky medieval palette for castle, houses, and towers. */
export const SETTLEMENT = {
  outline: 0x22223b,
  stroke: 2,
  stoneDark: 0x5c5c6a,
  stoneMid: 0x8d99ae,
  stoneLight: 0xc9cdd6,
  wood: 0x6b4f3a,
  woodDark: 0x4a3728,
  roof: 0x5a6a5e,
  roofTrim: 0x3d5a45,
  door: 0x3d405b,
  accent: 0xd4a373,
  towerCap: 0x495057,
  farmGreen: 0x81b29a,
  farmLoft: 0x6a994e,
} as const;

type Scene = Phaser.Scene;

/** Feet at container origin (0,0); shapes grow upward with setOrigin(0.5, 1). */
export function addCastleArt(scene: Scene, container: Phaser.GameObjects.Container, w: number, h: number): void {
  const base = scene.add.rectangle(0, 0, w, h * 0.55, SETTLEMENT.stoneMid);
  base.setStrokeStyle(SETTLEMENT.stroke, SETTLEMENT.outline).setOrigin(0.5, 1);

  const keep = scene.add.rectangle(0, -h * 0.55, w * 0.7, h * 0.42, SETTLEMENT.stoneLight);
  keep.setStrokeStyle(SETTLEMENT.stroke, SETTLEMENT.outline).setOrigin(0.5, 1);

  const battlement = scene.add.rectangle(0, -h * 0.97, w * 0.72, 5, SETTLEMENT.stoneDark);
  battlement.setOrigin(0.5, 1);

  const towerL = scene.add.rectangle(-w * 0.32, -h * 0.5, 11, h * 0.48, SETTLEMENT.stoneDark);
  towerL.setStrokeStyle(1, SETTLEMENT.outline).setOrigin(0.5, 1);
  const towerR = scene.add.rectangle(w * 0.32, -h * 0.52, 10, h * 0.44, SETTLEMENT.stoneDark);
  towerR.setStrokeStyle(1, SETTLEMENT.outline).setOrigin(0.5, 1);

  const capL = scene.add.rectangle(-w * 0.32, -h * 0.98, 13, 4, SETTLEMENT.towerCap);
  capL.setOrigin(0.5, 1);
  const capR = scene.add.rectangle(w * 0.32, -h * 0.96, 12, 4, SETTLEMENT.towerCap);
  capR.setOrigin(0.5, 1);

  const gate = scene.add.rectangle(0, -4, 12, 14, SETTLEMENT.door);
  gate.setOrigin(0.5, 1);
  const arch = scene.add.triangle(0, -18, -7, 0, 7, 0, 0, -8, SETTLEMENT.woodDark).setOrigin(0.5, 1);

  container.add([base, keep, battlement, towerL, towerR, capL, capR, gate, arch]);
}

export function addHouseArt(scene: Scene, container: Phaser.GameObjects.Container, w: number, h: number): void {
  const body = scene.add.rectangle(0, 0, w, h * 0.72, SETTLEMENT.stoneLight);
  body.setStrokeStyle(SETTLEMENT.stroke, SETTLEMENT.outline).setOrigin(0.5, 1);

  const roof = scene.add.rectangle(0, -h * 0.72, w + 4, 8, SETTLEMENT.roof);
  roof.setStrokeStyle(1, SETTLEMENT.roofTrim).setOrigin(0.5, 1);

  const chimney = scene.add.rectangle(w * 0.28, -h * 0.8, 6, 12, SETTLEMENT.stoneDark);
  chimney.setOrigin(0.5, 1);

  const door = scene.add.rectangle(0, -4, 9, 12, SETTLEMENT.door);
  door.setOrigin(0.5, 1);

  const window = scene.add.rectangle(-w * 0.22, -h * 0.42, 6, 6, 0xa8dadc, 0.9);
  window.setStrokeStyle(1, SETTLEMENT.outline).setOrigin(0.5, 0.5);

  container.add([body, roof, chimney, door, window]);
}

export function addFarmArt(scene: Scene, container: Phaser.GameObjects.Container, w: number, h: number): void {
  const barn = scene.add.rectangle(0, 0, w, h * 0.75, SETTLEMENT.farmGreen);
  barn.setStrokeStyle(SETTLEMENT.stroke, SETTLEMENT.outline).setOrigin(0.5, 1);

  const loft = scene.add.rectangle(0, -h * 0.75, w - 4, 7, SETTLEMENT.farmLoft);
  loft.setOrigin(0.5, 1);

  const door = scene.add.rectangle(0, -5, 11, 10, SETTLEMENT.door);
  door.setOrigin(0.5, 1);

  const patch = scene.add.rectangle(w * 0.35, -2, 8, 4, 0x95d5b2, 0.8);
  patch.setOrigin(0.5, 1);

  container.add([barn, loft, door, patch]);
}

export function addTowerArt(scene: Scene, container: Phaser.GameObjects.Container, w: number, h: number): void {
  const base = scene.add.rectangle(0, 0, w, h * 0.38, SETTLEMENT.stoneDark);
  base.setStrokeStyle(SETTLEMENT.stroke, SETTLEMENT.outline).setOrigin(0.5, 1);

  const shaft = scene.add.rectangle(0, -h * 0.38, w * 0.55, h * 0.48, SETTLEMENT.stoneMid);
  shaft.setStrokeStyle(SETTLEMENT.stroke, SETTLEMENT.outline).setOrigin(0.5, 1);

  const cap = scene.add.rectangle(0, -h * 0.86, w * 0.65, 6, SETTLEMENT.towerCap);
  cap.setOrigin(0.5, 1);

  const crenel = scene.add.rectangle(0, -h * 0.92, w * 0.7, 4, SETTLEMENT.stoneLight);
  crenel.setOrigin(0.5, 1);

  const slit = scene.add.rectangle(0, -h * 0.55, 4, 10, 0x22223b, 0.5);
  slit.setOrigin(0.5, 0.5);

  container.add([base, shaft, cap, crenel, slit]);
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

  // Always show at least one stone so the plot reads as a graveyard.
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
    const cross = scene.add.rectangle(slot.x, slot.y - sh * 0.45, sw * 0.5, 2, GRAVE_STONE_DARK);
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

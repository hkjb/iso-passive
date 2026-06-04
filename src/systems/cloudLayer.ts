import Phaser from 'phaser';
import { isoDepth } from '@/iso/depth';
import { isoToScreen } from '@/iso/coords';
import { tileRand } from '@/graphics/terrainVisual';
import {
  buildCloudMask,
  cloudThicknessAt,
  cloudTileOrigin,
  drawCloudTile,
  groundElevationFor,
} from '@/graphics/cloudTile';
import { windFromSeed, type WindConfig } from '@/world/wind';
import type { MapSystem } from './map';

/** Tile radius within which clouds part around the cursor. */
const POINTER_FADE_RADIUS = 18;
/** How much clouds dim at the cursor center (0 = none, 1 = invisible). */
const POINTER_FADE_STRENGTH = 0.92;

type CloudTileRecord = {
  tileX: number;
  tileY: number;
  gfx: Phaser.GameObjects.Graphics;
  baseAlpha: number;
};

/** Continuous screen drift — avoids tile-wrap jumps at the viewport edge. */
function windScreenOffset(scrollTilesX: number, scrollTilesY: number): {
  x: number;
  y: number;
} {
  const origin = isoToScreen(0, 0);
  const drift = isoToScreen(scrollTilesX, scrollTilesY);
  return {
    x: drift.x - origin.x,
    y: drift.y - origin.y,
  };
}

/** Decorative isometric cloud tiles; drift with seed wind and part near the cursor. */
export class CloudLayer {
  private readonly tiles: CloudTileRecord[] = [];
  private readonly wind: WindConfig;
  private scrollTilesX = 0;
  private scrollTilesY = 0;
  private readonly mapW: number;
  private readonly mapH: number;

  constructor(
    scene: Phaser.Scene,
    private map: MapSystem,
    mapW: number,
    mapH: number,
    seed: number
  ) {
    this.mapW = mapW;
    this.mapH = mapH;
    this.wind = windFromSeed(seed);

    const mask = buildCloudMask(mapW, mapH, seed);
    type Cell = { tx: number; ty: number; depth: number };
    const cells: Cell[] = [];

    for (let ty = 0; ty < mapH; ty++) {
      for (let tx = 0; tx < mapW; tx++) {
        if (!mask[ty]?.[tx]) continue;
        cells.push({ tx, ty, depth: isoDepth(tx, ty) });
      }
    }
    cells.sort((a, b) => a.depth - b.depth);

    for (const { tx, ty } of cells) {
      const terrain = map.getTerrainAt(tx, ty);
      const groundElev = groundElevationFor(terrain);
      const thickness = cloudThicknessAt(tx, ty);
      const gfx = scene.add.graphics();
      drawCloudTile(gfx, tx, ty, groundElev, thickness);
      const baseAlpha = 0.28 + tileRand(tx, ty, 100) * 0.18;
      gfx.setAlpha(baseAlpha);
      gfx.setDepth(map.depthAt(tx, ty) + 6);
      this.tiles.push({
        tileX: tx,
        tileY: ty,
        gfx,
        baseAlpha,
      });
    }

    this.applyScrollOffset();
  }

  getWind(): WindConfig {
    return this.wind;
  }

  /** Slow drift along seed wind direction. */
  updateWind(deltaMs: number): void {
    const dt = deltaMs / 1000;
    this.scrollTilesX += this.wind.dirX * this.wind.speed * dt;
    this.scrollTilesY += this.wind.dirY * this.wind.speed * dt;
    this.applyScrollOffset();
  }

  private applyScrollOffset(): void {
    const drift = windScreenOffset(this.scrollTilesX, this.scrollTilesY);

    for (const c of this.tiles) {
      const o = cloudTileOrigin(c.tileX, c.tileY);
      c.gfx.setPosition(o.x + drift.x, o.y + drift.y);
    }
  }

  /** Dim clouds near the cursor so units and tiles underneath stay readable. */
  updatePointer(worldX: number, worldY: number): void {
    for (const c of this.tiles) {
      const pos = c.gfx;
      const dist = Math.hypot(worldX - pos.x, worldY - pos.y) / 220;
      const near = Phaser.Math.Clamp(1 - dist / POINTER_FADE_RADIUS, 0, 1);
      const alpha = c.baseAlpha * (1 - near * POINTER_FADE_STRENGTH);
      c.gfx.setAlpha(alpha);
    }
  }

  resetFade(): void {
    for (const c of this.tiles) {
      c.gfx.setAlpha(c.baseAlpha);
    }
  }
}

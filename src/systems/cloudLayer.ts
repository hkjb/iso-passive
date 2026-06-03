import Phaser from 'phaser';
import { screenToIso, inMapBounds } from '@/iso/coords';
import { tileRand } from '@/graphics/terrainVisual';

/** Decorative clouds over the map; fade when the cursor is nearby. */
export class CloudLayer {
  private clouds: {
    tileX: number;
    tileY: number;
    gfx: Phaser.GameObjects.Graphics;
    baseAlpha: number;
  }[] = [];

  constructor(
    scene: Phaser.Scene,
    map: { worldPositionAt(tx: number, ty: number): { x: number; y: number } },
    mapW: number,
    mapH: number,
    seed: number
  ) {
    for (let n = 0; n < 14; n++) {
      const tx = 4 + Math.floor(tileRand(seed, n, 90) * (mapW - 8));
      const ty = 4 + Math.floor(tileRand(n, seed, 91) * (mapH - 8));
      if (!inMapBounds(tx, ty)) continue;
      const pos = map.worldPositionAt(tx + 0.5, ty + 0.5);
      const gfx = scene.add.graphics();
      const w = 48 + tileRand(tx, ty, 92) * 40;
      const h = 22 + tileRand(tx, ty, 93) * 16;
      const baseAlpha = 0.22 + tileRand(tx, ty, 94) * 0.12;
      gfx.fillStyle(0xf8f9fa, baseAlpha);
      gfx.fillEllipse(0, -40, w, h);
      gfx.fillEllipse(-w * 0.25, -48, w * 0.7, h * 0.85);
      gfx.fillEllipse(w * 0.2, -44, w * 0.65, h * 0.8);
      gfx.setPosition(pos.x, pos.y);
      gfx.setDepth(8000);
      this.clouds.push({ tileX: tx, tileY: ty, gfx, baseAlpha });
    }
  }

  updateHover(screenX: number, screenY: number): void {
    const iso = screenToIso(screenX, screenY);
    for (const c of this.clouds) {
      const dist = Math.hypot(iso.x - c.tileX, iso.y - c.tileY);
      const fade = Phaser.Math.Clamp(1 - dist / 5, 0.08, 1);
      c.gfx.setAlpha(c.baseAlpha * fade);
    }
  }
}

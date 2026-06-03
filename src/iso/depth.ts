/** Depth sort key for isometric draw order — no Phaser dependency. */

export function isoDepth(tileX: number, tileY: number): number {
  return tileX + tileY;
}

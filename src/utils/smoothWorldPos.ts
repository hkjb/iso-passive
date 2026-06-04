/** Screen-space smoothing for units moving between isometric tiles. */

export type SmoothScreenPos = { x: number; y: number };

export function lerpSmoothScreenPos(
  current: SmoothScreenPos,
  targetX: number,
  targetY: number,
  deltaMs: number,
  rate = 14
): void {
  const t = 1 - Math.exp(-rate * (deltaMs / 1000));
  current.x += (targetX - current.x) * t;
  current.y += (targetY - current.y) * t;
}

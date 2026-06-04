import { describe, expect, it } from 'vitest';

/** Mirror patrol clamp used by POI guards (kept in sync with poiGuards.ts). */
function clampNearHome(
  homeX: number,
  homeY: number,
  tx: number,
  ty: number,
  maxR: number
): { x: number; y: number } {
  const dx = tx - homeX;
  const dy = ty - homeY;
  const d = Math.hypot(dx, dy);
  if (d <= maxR) return { x: tx, y: ty };
  const s = maxR / d;
  return { x: homeX + dx * s, y: homeY + dy * s };
}

describe('POI guard patrol clamp', () => {
  it('keeps menace steps inside the patrol ring', () => {
    const home = { x: 10, y: 10 };
    const far = clampNearHome(home.x, home.y, 20, 20, 3.6);
    expect(Math.hypot(far.x - home.x, far.y - home.y)).toBeCloseTo(3.6, 5);
    const near = clampNearHome(home.x, home.y, 11, 10, 3.6);
    expect(near).toEqual({ x: 11, y: 10 });
  });
});

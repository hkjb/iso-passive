/** Tile movement that cannot cross non-walkable terrain. */

export function moveToward(
  pos: { tileX: number; tileY: number },
  targetX: number,
  targetY: number,
  speed: number,
  deltaMs: number,
  isWalkable: (tileX: number, tileY: number) => boolean
): void {
  const dx = targetX - pos.tileX;
  const dy = targetY - pos.tileY;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.05) return;

  const step = Math.min(dist, (speed * deltaMs) / 1000);
  const ux = dx / dist;
  const uy = dy / dist;
  const nextX = pos.tileX + ux * step;
  const nextY = pos.tileY + uy * step;

  if (isWalkable(Math.floor(nextX), Math.floor(nextY))) {
    pos.tileX = nextX;
    pos.tileY = nextY;
    return;
  }
  if (isWalkable(Math.floor(nextX), Math.floor(pos.tileY))) {
    pos.tileX = nextX;
  } else if (isWalkable(Math.floor(pos.tileX), Math.floor(nextY))) {
    pos.tileY = nextY;
  }
}

/** 4-direction movement toward a waypoint (avoids diagonal shortcuts off highways). */
export function moveTowardCardinal(
  pos: { tileX: number; tileY: number },
  targetX: number,
  targetY: number,
  speed: number,
  deltaMs: number,
  canStep: (tileX: number, tileY: number) => boolean
): void {
  const dx = targetX - pos.tileX;
  const dy = targetY - pos.tileY;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.05) return;

  const step = Math.min(dist, (speed * deltaMs) / 1000);

  const tryAxis = (axis: 'x' | 'y') => {
    if (axis === 'x' && Math.abs(dx) < 0.001) return false;
    if (axis === 'y' && Math.abs(dy) < 0.001) return false;
    const sign = axis === 'x' ? Math.sign(dx) : Math.sign(dy);
    const nx =
      axis === 'x' ? pos.tileX + sign * step : pos.tileX;
    const ny =
      axis === 'y' ? pos.tileY + sign * step : pos.tileY;
    if (canStep(Math.floor(nx), Math.floor(ny))) {
      pos.tileX = nx;
      pos.tileY = ny;
      return true;
    }
    return false;
  };

  if (Math.abs(dx) >= Math.abs(dy)) {
    if (!tryAxis('x')) tryAxis('y');
  } else {
    if (!tryAxis('y')) tryAxis('x');
  }
}

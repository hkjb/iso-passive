export const PAN_DRAG_THRESHOLD = 6;
const MAX_WHEEL_DELTA = 120;

/** Clamp noisy trackpad deltas to a sane range. */
export function normalizeWheelDelta(deltaY: number): number {
  if (deltaY === 0) return 0;
  const sign = Math.sign(deltaY);
  const mag = Math.min(Math.abs(deltaY), MAX_WHEEL_DELTA);
  return sign * mag;
}

export function maxWheelDelta(): number {
  return MAX_WHEEL_DELTA;
}

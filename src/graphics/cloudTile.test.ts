import { describe, expect, it } from 'vitest';
import {
  buildCloudMask,
  countCloudTiles,
  cloudThicknessAt,
} from './cloudTile';

describe('buildCloudMask', () => {
  it('is deterministic for a seed', () => {
    const a = buildCloudMask(48, 48, 4242);
    const b = buildCloudMask(48, 48, 4242);
    expect(countCloudTiles(a)).toBe(countCloudTiles(b));
    expect(countCloudTiles(a)).toBeGreaterThan(120);
  });

  it('produces contiguous blobs (most tiles have a cloud neighbor)', () => {
    const mask = buildCloudMask(48, 48, 99);
    let withNeighbor = 0;
    let total = 0;
    for (let y = 0; y < 48; y++) {
      for (let x = 0; x < 48; x++) {
        if (!mask[y]![x]) continue;
        total++;
        const hasNeighbor =
          (mask[y - 1]?.[x] ?? false) ||
          (mask[y + 1]?.[x] ?? false) ||
          (mask[y]?.[x - 1] ?? false) ||
          (mask[y]?.[x + 1] ?? false);
        if (hasNeighbor) withNeighbor++;
      }
    }
    expect(total).toBeGreaterThan(0);
    expect(withNeighbor / total).toBeGreaterThan(0.85);
  });
});

describe('cloudThicknessAt', () => {
  it('returns lift in configured range', () => {
    expect(cloudThicknessAt(3, 7)).toBeGreaterThanOrEqual(2);
    expect(cloudThicknessAt(3, 7)).toBeLessThanOrEqual(4);
  });
});

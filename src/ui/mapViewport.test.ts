import { describe, expect, it } from 'vitest';
import { RAID_BANNER, TOP_HUD } from './layout';
import { mapViewportInsets } from './mapViewport';

describe('mapViewportInsets', () => {
  it('leaves room for left status and right tool columns', () => {
    const vp = mapViewportInsets(1280, 720);
    expect(vp.left).toBeGreaterThan(260);
    expect(vp.right).toBeGreaterThan(170);
    expect(vp.width).toBeLessThan(1280 - 260 - 170);
  });

  it('starts below the top HUD band', () => {
    const vp = mapViewportInsets(1280, 720);
    expect(vp.top).toBe(TOP_HUD.stripY);
    expect(RAID_BANNER.y + RAID_BANNER.h).toBeLessThanOrEqual(TOP_HUD.stripY);
  });
});

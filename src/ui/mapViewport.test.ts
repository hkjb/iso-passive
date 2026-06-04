import { describe, expect, it } from 'vitest';
import { RAID_BANNER, SPACE, TOP_HUD, bottomChromeTopY } from './layout';
import { mapViewportInsets } from './mapViewport';

describe('mapViewportInsets', () => {
  it('uses full width so side panels overlay the map', () => {
    const vp = mapViewportInsets(1280, 720);
    expect(vp.left).toBe(0);
    expect(vp.right).toBe(0);
    expect(vp.width).toBe(1280);
  });

  it('starts below the top HUD band', () => {
    const vp = mapViewportInsets(1280, 720);
    expect(vp.top).toBe(TOP_HUD.stripY);
    expect(RAID_BANNER.y + RAID_BANNER.h).toBeLessThanOrEqual(TOP_HUD.stripY);
  });

  it('ends above bottom zoom/footer chrome for vertical balance', () => {
    const vp = mapViewportInsets(1280, 720);
    const chromeTop = bottomChromeTopY(720) - SPACE.xs;
    expect(vp.bottom).toBe(chromeTop);
    expect(vp.bottom).toBeLessThan(720);
    expect(vp.height).toBe(chromeTop - TOP_HUD.stripY);
  });
});

import { describe, expect, it } from 'vitest';
import { getMapVisualCenter } from '@/iso/coords';
import {
  expandedCameraBounds,
  scrollCenteredOnMap,
  viewEncompassesMap,
} from './cameraScroll';

describe('scrollCenteredOnMap', () => {
  it('places the map visual center in the viewport when zoomed out', () => {
    const vpW = 720;
    const vpH = 1200;
    const zoom = 0.2;
    expect(viewEncompassesMap(vpW, vpH, zoom)).toBe(true);

    const { scrollX, scrollY } = scrollCenteredOnMap(vpW, vpH, zoom);
    const viewW = vpW / zoom;
    const viewH = vpH / zoom;
    const center = getMapVisualCenter();

    expect(scrollX + viewW / 2).toBeCloseTo(center.x, 0);
    expect(scrollY + viewH / 2).toBeCloseTo(center.y, 0);

    const expanded = expandedCameraBounds(vpW, vpH, zoom);
    expect(scrollX).toBeCloseTo(expanded.x, 0);
    expect(scrollY).toBeCloseTo(expanded.y, 0);
  });
});

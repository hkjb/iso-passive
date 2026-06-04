import { describe, expect, it } from 'vitest';
import { getMapScreenBounds, getMapVisualCenter } from '@/iso/coords';
import {
  MAP_SCROLL_PADDING,
  expandedCameraBounds,
  scrollCenteredOnMap,
  scrollClampForMap,
  viewEncompassesMap,
} from '@/systems/cameraScroll';
import { normalizeWheelDelta, PAN_DRAG_THRESHOLD } from '@/utils/wheelDelta';

describe('normalizeWheelDelta', () => {
  it('preserves sign', () => {
    expect(normalizeWheelDelta(400)).toBe(120);
    expect(normalizeWheelDelta(-400)).toBe(-120);
  });

  it('passes small deltas through', () => {
    expect(normalizeWheelDelta(40)).toBe(40);
  });

  it('returns zero for zero', () => {
    expect(normalizeWheelDelta(0)).toBe(0);
  });
});

describe('PAN_DRAG_THRESHOLD', () => {
  it('is a small pixel threshold', () => {
    expect(PAN_DRAG_THRESHOLD).toBeGreaterThan(2);
    expect(PAN_DRAG_THRESHOLD).toBeLessThan(20);
  });
});

describe('expandedCameraBounds', () => {
  it('grows bounds when the view is larger than the map', () => {
    const vpW = 720;
    const vpH = 1200;
    const zoom = 0.2;
    expect(viewEncompassesMap(vpW, vpH, zoom)).toBe(true);
    const expanded = expandedCameraBounds(vpW, vpH, zoom);
    expect(expanded.width).toBeGreaterThanOrEqual(vpW / zoom);
    expect(expanded.height).toBeGreaterThanOrEqual(vpH / zoom);
    const centered = scrollCenteredOnMap(vpW, vpH, zoom);
    const visual = getMapVisualCenter();
    expect(centered.scrollX + vpW / zoom / 2).toBeCloseTo(visual.x, 0);
    expect(centered.scrollY + vpH / zoom / 2).toBeCloseTo(visual.y, 0);
  });
});

describe('scrollClampForMap', () => {
  it('centers when the view is larger than the map bounds', () => {
    const vpW = 720;
    const vpH = 1200;
    const bounds = getMapScreenBounds(MAP_SCROLL_PADDING);
    const zoom = 0.2;
    const centered = scrollCenteredOnMap(vpW, vpH, zoom);
    const { scrollX, scrollY } = scrollClampForMap(
      vpW,
      vpH,
      zoom,
      0,
      9999
    );
    expect(scrollX).toBeCloseTo(centered.scrollX, 0);
    expect(scrollY).toBeCloseTo(centered.scrollY, 0);
    const visual = getMapVisualCenter();
    expect(scrollY).toBeCloseTo(visual.y - vpH / zoom / 2, 0);
  });

  it('clamps pan when the map overflows the viewport', () => {
    const zoom = 1.2;
    const bounds = getMapScreenBounds(MAP_SCROLL_PADDING);
    const viewW = 640 / zoom;
    const viewH = 480 / zoom;
    const maxX = bounds.x + bounds.width - viewW;
    const maxY = bounds.y + bounds.height - viewH;
    const minX = bounds.x;
    const minY = bounds.y;

    const { scrollX, scrollY } = scrollClampForMap(640, 480, zoom, 1e6, 1e6);
    expect(scrollX).toBeCloseTo(maxX, 0);
    expect(scrollY).toBeCloseTo(maxY, 0);

    const centered = scrollCenteredOnMap(640, 480, zoom);
    const mid = scrollClampForMap(640, 480, zoom, centered.scrollX, centered.scrollY);
    expect(mid.scrollX).toBeCloseTo(centered.scrollX, 0);
    expect(mid.scrollY).toBeCloseTo(centered.scrollY, 0);
    const topRoom = mid.scrollY - minY;
    const bottomRoom = maxY - mid.scrollY;
    expect(Math.abs(topRoom - bottomRoom)).toBeLessThan(8);
  });
});


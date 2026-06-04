import {
  getMapScreenBounds,
  getMapVisualCenter,
  type MapBoundsPadding,
} from '@/iso/coords';

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

/** Symmetric pan margin — keeps scroll math aligned with the map visual center. */
export const MAP_SCROLL_PADDING: MapBoundsPadding = 96;

/** True when the zoomed-out view can show the whole map without panning. */
export function viewEncompassesMap(
  viewWidth: number,
  viewHeight: number,
  zoom: number,
  boundsPadding: MapBoundsPadding = MAP_SCROLL_PADDING
): boolean {
  const bounds = getMapScreenBounds(boundsPadding);
  const viewW = viewWidth / zoom;
  const viewH = viewHeight / zoom;
  return viewW >= bounds.width && viewH >= bounds.height;
}

/**
 * Phaser camera bounds for the current view. When zoomed out past the map size,
 * bounds are expanded so scroll can center the map instead of pinning top-left.
 */
export function expandedCameraBounds(
  viewWidth: number,
  viewHeight: number,
  zoom: number,
  boundsPadding: MapBoundsPadding = MAP_SCROLL_PADDING
): { x: number; y: number; width: number; height: number } {
  const bounds = getMapScreenBounds(boundsPadding);
  const viewW = viewWidth / zoom;
  const viewH = viewHeight / zoom;
  const extraW = Math.max(0, viewW - bounds.width);
  const extraH = Math.max(0, viewH - bounds.height);
  return {
    x: bounds.x - extraW / 2,
    y: bounds.y - extraH / 2,
    width: bounds.width + extraW,
    height: bounds.height + extraH,
  };
}

/**
 * Scroll that frames the map center in the viewport. When zoomed out past the map,
 * uses the same origin as {@link expandedCameraBounds} so Phaser bounds do not
 * pull the view toward a corner.
 */
export function scrollCenteredOnMap(
  viewWidth: number,
  viewHeight: number,
  zoom: number,
  boundsPadding: MapBoundsPadding = MAP_SCROLL_PADDING
): { scrollX: number; scrollY: number } {
  const viewW = viewWidth / zoom;
  const viewH = viewHeight / zoom;

  if (viewEncompassesMap(viewWidth, viewHeight, zoom, boundsPadding)) {
    const expanded = expandedCameraBounds(
      viewWidth,
      viewHeight,
      zoom,
      boundsPadding
    );
    return { scrollX: expanded.x, scrollY: expanded.y };
  }

  const center = getMapVisualCenter();
  return scrollClampForMap(
    viewWidth,
    viewHeight,
    zoom,
    center.x - viewW / 2,
    center.y - viewH / 2,
    boundsPadding
  );
}

/** Clamp scroll so pan stays over the map with configured margin on each side. */
export function scrollClampForMap(
  viewWidth: number,
  viewHeight: number,
  zoom: number,
  scrollX: number,
  scrollY: number,
  boundsPadding: MapBoundsPadding = MAP_SCROLL_PADDING
): { scrollX: number; scrollY: number } {
  const bounds = getMapScreenBounds(boundsPadding);
  const viewW = viewWidth / zoom;
  const viewH = viewHeight / zoom;

  const center = getMapVisualCenter();
  const minX = bounds.x;
  const maxX = bounds.x + bounds.width - viewW;
  const x =
    maxX >= minX ? clamp(scrollX, minX, maxX) : center.x - viewW / 2;

  const minY = bounds.y;
  const maxY = bounds.y + bounds.height - viewH;
  const y =
    maxY >= minY ? clamp(scrollY, minY, maxY) : center.y - viewH / 2;

  return { scrollX: x, scrollY: y };
}

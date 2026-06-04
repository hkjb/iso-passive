import { SCREEN_H, SCREEN_W } from './layout';
import { getInputBlockingHudRects, pointInRect } from './hudRects';
import { mapGutterRects } from './mapViewport';

/** Screen regions where map input should be ignored (HUD overlays). */
export function pointerInHudZone(
  screenX: number,
  screenY: number,
  dims?: { w: number; h: number }
): boolean {
  const w = dims?.w ?? SCREEN_W;
  const h = dims?.h ?? SCREEN_H;

  if (screenX < 0 || screenY < 0 || screenX > w || screenY > h) {
    return true;
  }

  const rects = [
    ...getInputBlockingHudRects(true, h, w),
    ...mapGutterRects(w, h),
  ];
  return rects.some((rect) => pointInRect(screenX, screenY, rect));
}

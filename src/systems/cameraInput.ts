import Phaser from 'phaser';
import { getMapScreenBounds, tileCenterScreen } from '@/iso/coords';
import {
  MAP_SCROLL_PADDING,
  expandedCameraBounds,
  scrollCenteredOnMap,
  scrollClampForMap,
  viewEncompassesMap,
} from '@/systems/cameraScroll';
import {
  maxWheelDelta,
  normalizeWheelDelta,
  PAN_DRAG_THRESHOLD,
} from '@/utils/wheelDelta';

export { normalizeWheelDelta, PAN_DRAG_THRESHOLD };

export const MIN_ZOOM = 0.38;
export const MAX_ZOOM = 1.85;
export const DEFAULT_ZOOM = MIN_ZOOM;
/** Per "notch" of wheel — applied after delta is clamped. */
const ZOOM_NOTCH = 0.08;

export function clampZoom(z: number): number {
  return Phaser.Math.Clamp(z, MIN_ZOOM, MAX_ZOOM);
}

export function zoomToSliderValue(zoom: number): number {
  return (clampZoom(zoom) - MIN_ZOOM) / (MAX_ZOOM - MIN_ZOOM);
}

export function sliderValueToZoom(t: number): number {
  return clampZoom(MIN_ZOOM + Phaser.Math.Clamp(t, 0, 1) * (MAX_ZOOM - MIN_ZOOM));
}

/** Zoom so the map fills the viewport without overscrolling into empty bounds. */
export function zoomToFitViewport(
  viewportWidth: number,
  viewportHeight: number,
  padding = 1.02
): number {
  const bounds = getMapScreenBounds(MAP_SCROLL_PADDING);
  const zx = viewportWidth / (bounds.width * padding);
  const zy = viewportHeight / (bounds.height * padding);
  return clampZoom(Math.min(zx, zy));
}

/** Sync render viewport and camera size (required for correct centering / pan math). */
export function applyCameraViewport(
  cam: Phaser.Cameras.Scene2D.Camera,
  vp: { left: number; top: number; width: number; height: number }
): void {
  cam.setViewport(vp.left, vp.top, vp.width, vp.height);
  cam.setSize(vp.width, vp.height);
}

export {
  scrollClampForMap,
  expandedCameraBounds,
  viewEncompassesMap,
} from '@/systems/cameraScroll';

/** Keep Phaser bounds in sync so zoomed-out views can center on the map. */
export function syncCameraBounds(
  cam: Phaser.Cameras.Scene2D.Camera,
  boundsPadding = MAP_SCROLL_PADDING
): void {
  const b = expandedCameraBounds(
    cam.width,
    cam.height,
    cam.zoom,
    boundsPadding
  );
  cam.setBounds(b.x, b.y, b.width, b.height);
}

/** World point currently at the center of the camera viewport. */
export function cameraViewportWorldCenter(
  cam: Phaser.Cameras.Scene2D.Camera
): { x: number; y: number } {
  const z = cam.zoom;
  return {
    x: cam.scrollX + cam.width / (2 * z),
    y: cam.scrollY + cam.height / (2 * z),
  };
}

/** Scroll values that place a world point at the viewport center. */
export function scrollForWorldCenter(
  cam: Phaser.Cameras.Scene2D.Camera,
  worldX: number,
  worldY: number
): { scrollX: number; scrollY: number } {
  const z = cam.zoom;
  return {
    scrollX: worldX - cam.width / (2 * z),
    scrollY: worldY - cam.height / (2 * z),
  };
}

export function clampCameraScroll(
  cam: Phaser.Cameras.Scene2D.Camera,
  boundsPadding = MAP_SCROLL_PADDING
): void {
  syncCameraBounds(cam, boundsPadding);
  const next = scrollClampForMap(
    cam.width,
    cam.height,
    cam.zoom,
    cam.scrollX,
    cam.scrollY,
    boundsPadding
  );
  cam.setScroll(next.scrollX, next.scrollY);
}

/** Center the map in the play viewport (symmetric pan limits on all sides). */
export function centerMapInViewport(cam: Phaser.Cameras.Scene2D.Camera): void {
  const next = scrollCenteredOnMap(cam.width, cam.height, cam.zoom);
  cam.setScroll(next.scrollX, next.scrollY);
  clampCameraScroll(cam);
}

export function setCameraZoom(cam: Phaser.Cameras.Scene2D.Camera, zoom: number): void {
  const z = clampZoom(zoom);
  const cx = cam.scrollX + cam.width / (2 * cam.zoom);
  const cy = cam.scrollY + cam.height / (2 * cam.zoom);
  cam.setZoom(z);
  syncCameraBounds(cam);
  if (viewEncompassesMap(cam.width, cam.height, z)) {
    const next = scrollCenteredOnMap(cam.width, cam.height, z);
    cam.setScroll(next.scrollX, next.scrollY);
  } else {
    cam.setScroll(cx - cam.width / (2 * z), cy - cam.height / (2 * z));
    clampCameraScroll(cam);
  }
}

export interface ScreenPointer {
  x: number;
  y: number;
}

/** Zoom in/out while keeping the viewport center fixed on the same world point. */
export function zoomCameraAtCenter(
  cam: Phaser.Cameras.Scene2D.Camera,
  deltaY: number
): void {
  const norm = normalizeWheelDelta(deltaY);
  if (norm === 0) return;

  const prevZoom = cam.zoom;
  const newZoom = clampZoom(prevZoom - (norm / maxWheelDelta()) * ZOOM_NOTCH);
  if (newZoom === prevZoom) return;

  setCameraZoom(cam, newZoom);
}

export function panCamera(
  cam: Phaser.Cameras.Scene2D.Camera,
  dx: number,
  dy: number
): void {
  cam.scrollX -= dx / cam.zoom;
  cam.scrollY -= dy / cam.zoom;
  clampCameraScroll(cam);
}

export function setPanFromDrag(
  cam: Phaser.Cameras.Scene2D.Camera,
  dragDx: number,
  dragDy: number,
  cameraStartX: number,
  cameraStartY: number
): void {
  cam.setScroll(
    cameraStartX - dragDx / cam.zoom,
    cameraStartY - dragDy / cam.zoom
  );
  clampCameraScroll(cam);
}

/** Center a tile in the camera viewport (call after `applyCameraViewport`). */
export function centerCameraOnTile(
  cam: Phaser.Cameras.Scene2D.Camera,
  tileX: number,
  tileY: number
): void {
  const { x, y } = tileCenterScreen(tileX, tileY);
  const next = scrollForWorldCenter(cam, x, y);
  cam.setScroll(next.scrollX, next.scrollY);
  clampCameraScroll(cam);
}

/** Middle mouse — immediate drag-pan (see also right-click pan below). */
export function isMiddlePanButton(pointer: Phaser.Input.Pointer): boolean {
  return pointer.middleButtonDown();
}

/** @deprecated Use {@link isMiddlePanButton} or right-click pan helpers. */
export function isPanButton(pointer: Phaser.Input.Pointer): boolean {
  return isMiddlePanButton(pointer) || pointer.rightButtonDown();
}

/** Right drag past threshold — pan without deselecting on release. */
export function shouldStartRightDragPan(
  pointer: Phaser.Input.Pointer,
  dragDx: number,
  dragDy: number
): boolean {
  return (
    pointer.rightButtonDown() &&
    !pointer.leftButtonDown() &&
    Math.hypot(dragDx, dragDy) >= PAN_DRAG_THRESHOLD
  );
}

export function shouldStartLeftDragPan(
  pointer: Phaser.Input.Pointer,
  spaceHeld: boolean,
  dragDx: number,
  dragDy: number
): boolean {
  if (!pointer.leftButtonDown()) return false;
  if (spaceHeld) return true;
  return (
    Math.hypot(dragDx, dragDy) >= PAN_DRAG_THRESHOLD
  );
}

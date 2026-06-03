import Phaser from 'phaser';
import { getMapScreenBounds, tileCenterScreen } from '@/iso/coords';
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

/** Zoom so the full map fits the play-area viewport (reduces letterboxing on tall screens). */
export function zoomToFitViewport(
  viewportWidth: number,
  viewportHeight: number,
  padding = 1.04
): number {
  const bounds = getMapScreenBounds(100);
  const zx = viewportWidth / (bounds.width * padding);
  const zy = viewportHeight / (bounds.height * padding);
  return clampZoom(Math.min(zx, zy));
}

export function setCameraZoom(cam: Phaser.Cameras.Scene2D.Camera, zoom: number): void {
  const z = clampZoom(zoom);
  const cx = cam.scrollX + cam.width / (2 * cam.zoom);
  const cy = cam.scrollY + cam.height / (2 * cam.zoom);
  cam.setZoom(z);
  cam.setScroll(cx - cam.width / (2 * z), cy - cam.height / (2 * z));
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
}

/** Center a tile in the camera viewport (call after `setViewport`). */
export function centerCameraOnTile(
  cam: Phaser.Cameras.Scene2D.Camera,
  tileX: number,
  tileY: number
): void {
  const { x, y } = tileCenterScreen(tileX, tileY);
  cam.setScroll(
    x - cam.width / (2 * cam.zoom),
    y - cam.height / (2 * cam.zoom)
  );
}

export function isPanButton(pointer: Phaser.Input.Pointer): boolean {
  return pointer.middleButtonDown() || pointer.rightButtonDown();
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

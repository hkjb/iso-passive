/** Canvas backing-store scale for crisp text (cap to limit GPU cost). */
export function canvasDisplayZoom(): number {
  if (typeof window === 'undefined') return 1;
  return Math.min(2.5, Math.max(1, window.devicePixelRatio || 1));
}

/** Inverse camera zoom so world labels stay a constant readable size on screen. */
export function worldLabelScreenScale(cameraZoom: number): number {
  return 1 / Math.max(cameraZoom, 0.01);
}

/** Canvas-generated NPC portraits registered with Phaser via addCanvas (sync). */

import type Phaser from 'phaser';

const dataUrlCache = new Map<string, string>();

function hueFromString(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360;
  return h;
}

/** Safe Phaser texture key (no spaces or special chars). */
export function portraitCacheKey(name: string, npcClass: string): string {
  const slug = `${name}_${npcClass}`.replace(/[^a-zA-Z0-9_]/g, '_');
  return `prt_${slug}`;
}

export function drawPortraitCanvas(
  ctx: CanvasRenderingContext2D,
  name: string,
  npcClass: string,
  size: number
): void {
  const hue = hueFromString(name + npcClass);
  ctx.clearRect(0, 0, size, size);

  ctx.fillStyle = `hsl(${hue}, 45%, 28%)`;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = `hsl(${hue}, 50%, 55%)`;
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, size - 2, size - 2);

  ctx.fillStyle = `hsl(${hue}, 55%, 62%)`;
  ctx.beginPath();
  ctx.arc(size / 2, size * 0.38, size * 0.22, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = `hsl(${hue}, 40%, 48%)`;
  ctx.fillRect(size * 0.28, size * 0.55, size * 0.44, size * 0.35);

  const letter = (npcClass[0] ?? '?').toUpperCase();
  ctx.fillStyle = '#f8f9fa';
  ctx.font = `bold ${Math.floor(size * 0.22)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText(letter, size / 2, size - 4);
}

export function createPortraitCanvas(
  name: string,
  npcClass: string,
  size = 48
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  drawPortraitCanvas(canvas.getContext('2d')!, name, npcClass, size);
  return canvas;
}

/** @deprecated use ensurePortraitTexture — kept for tests that read data URLs */
export function generatePortraitDataUrl(
  name: string,
  npcClass: string,
  size = 48
): string {
  const key = portraitCacheKey(name, npcClass);
  const cached = dataUrlCache.get(key);
  if (cached) return cached;
  const canvas = createPortraitCanvas(name, npcClass, size);
  const url = canvas.toDataURL();
  dataUrlCache.set(key, url);
  return url;
}

const PLACEHOLDER_KEY = 'prt_placeholder';

/** Blank portrait for HUD before first hero is shown. */
export function ensurePlaceholderPortrait(
  textures: Phaser.Textures.TextureManager
): string {
  if (textures.exists(PLACEHOLDER_KEY)) return PLACEHOLDER_KEY;
  const canvas = createPortraitCanvas('?', 'scout', 48);
  textures.addCanvas(PLACEHOLDER_KEY, canvas);
  return PLACEHOLDER_KEY;
}

/**
 * Register portrait synchronously so sprites and HUD can use it immediately.
 */
export function ensurePortraitTexture(
  textures: Phaser.Textures.TextureManager,
  name: string,
  npcClass: string,
  size = 48
): string {
  const key = portraitCacheKey(name, npcClass);
  if (textures.exists(key)) return key;

  const canvas = createPortraitCanvas(name, npcClass, size);
  textures.addCanvas(key, canvas);
  return key;
}

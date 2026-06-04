import type { TerrainType } from '@/world/terrain';

/** Vertical pixels per elevation level (the height of a tile's cliff face). */
export const ELEV_STEP = 9;

/** Render-only elevation per terrain. Higher terrain reads as raised ground. */
export function terrainElevation(type: TerrainType): number {
  switch (type) {
    case 'water':
    case 'deep_water':
      return 0;
    case 'river':
      return 1;
    case 'bridge':
    case 'road':
    case 'maru':
      return 1;
    case 'grass':
    case 'beach':
      return 1;
    case 'forest':
      return 2;
    case 'hill':
      return 3;
    case 'mountain':
      return 4;
  }
}

/** Multiply an RGB hex color by a factor (clamped) for cheap shading. */
export function shadeColor(hex: number, factor: number): number {
  const r = Math.min(255, Math.round(((hex >> 16) & 0xff) * factor));
  const g = Math.min(255, Math.round(((hex >> 8) & 0xff) * factor));
  const b = Math.min(255, Math.round((hex & 0xff) * factor));
  return (r << 16) | (g << 8) | b;
}

/** Linear blend between two RGB hex colors (t in [0,1]). */
export function mixColor(a: number, b: number, t: number): number {
  const ar = (a >> 16) & 0xff;
  const ag = (a >> 8) & 0xff;
  const ab = a & 0xff;
  const br = (b >> 16) & 0xff;
  const bg = (b >> 8) & 0xff;
  const bb = b & 0xff;
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return (r << 16) | (g << 8) | bl;
}

/** Deterministic 0..1 value per tile (stable across reloads for a given map). */
export function tileRand(x: number, y: number, salt = 0): number {
  let n = (x * 73856093) ^ (y * 19349663) ^ (salt * 83492791);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

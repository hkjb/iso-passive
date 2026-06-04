import { tileRand } from '@/graphics/terrainVisual';

/** Map wind from world seed — direction and drift speed in tile space. */
export interface WindConfig {
  /** Tile-space direction (normalized). */
  dirX: number;
  dirY: number;
  /** Tiles per second along dir. */
  speed: number;
}

export function windFromSeed(seed: number): WindConfig {
  const angle = tileRand(seed, 0, 200) * Math.PI * 2;
  const speed = 0.28 + tileRand(seed, 1, 201) * 0.38;
  const len = Math.hypot(Math.cos(angle), Math.sin(angle)) || 1;
  return {
    dirX: Math.cos(angle) / len,
    dirY: Math.sin(angle) / len,
    speed,
  };
}

/**
 * Tethara (Hoor-Ah) lore strings and light mechanics hooks.
 * Source: Tethara Agent Spec v1.0 — do not resolve §12 OPEN items here.
 */

import type { TerrainType } from './terrain';
import { inMapBounds } from '@/iso/coords';

export const ERA_LABEL = 'Hoor-Ah';

/** Kurgali-style march names — not seasonal “raids”. */
const KURGALI_MARCH_NAMES = [
  'Ash Muster',
  'Hoof Probe',
  'Border Press',
  'Dust Column',
  'Night Hooves',
  'Spear Line',
  'Salt March',
  'Glen Sweep',
] as const;

export function randomMarchName(rng: () => number = Math.random): string {
  const name = KURGALI_MARCH_NAMES[Math.floor(rng() * KURGALI_MARCH_NAMES.length)];
  return `the ${name}`;
}

const ORTH: [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/** True when any orthogonal neighbor is a ghost river (mnemonic water channel). */
export function tileTouchesGhostRiver(
  terrain: TerrainType[][],
  tileX: number,
  tileY: number
): boolean {
  for (const [dx, dy] of ORTH) {
    const nx = tileX + dx;
    const ny = tileY + dy;
    if (!inMapBounds(nx, ny)) continue;
    if (terrain[ny][nx] === 'river') return true;
  }
  return false;
}

/** Small rep bump when scouting along ghost rivers (Tier 2). */
export const GHOST_RIVER_SCOUT_REP = 1;

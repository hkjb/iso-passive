/** Shared terrain taxonomy — used by map, procgen, pathfinding, and AI. */

/** Mehara cut / invasion highway — not the old maru. */
export function isRoadTerrain(t: TerrainType): boolean {
  return t === 'road' || t === 'bridge';
}

export function isMaruTerrain(t: TerrainType): boolean {
  return t === 'maru';
}

export type TerrainType =
  | 'water'
  | 'deep_water'
  | 'river'
  | 'bridge'
  | 'grass'
  | 'beach'
  | 'forest'
  | 'hill'
  | 'mountain'
  | 'road'
  | 'maru';

import type { EnemyKind } from '@/entities/Enemy';

/** Tiles that count as land for connectivity / building (not open sea). */
export function isLandTerrain(t: TerrainType): boolean {
  return (
    t !== 'water' &&
    t !== 'deep_water' &&
    t !== 'mountain' &&
    t !== 'river'
  );
}

/** Standard units (heroes, tax collector, raiders/brutes). */
export function isWalkableTerrain(t: TerrainType): boolean {
  return isLandTerrain(t);
}

/** Wolves and scouts may cut through forest; still blocked by sea and mountains. */
export function isWalkableForEnemy(t: TerrainType, kind: EnemyKind): boolean {
  if (t === 'deep_water' || t === 'mountain') return false;
  if (t === 'water') return false;
  if (kind === 'wolf' && t === 'forest') return true;
  return isLandTerrain(t);
}

/** Movement speed multiplier while standing on forest (heroes + enemies). */
export const FOREST_MOVE_SPEED_MULT = 0.5;

/** Returns < 1 on forest for non-rangers; rangers (scout/archer) are unaffected. */
export function forestSpeedMultiplier(
  terrain: TerrainType | null,
  isRanger = false
): number {
  if (terrain !== 'forest' || isRanger) return 1;
  return FOREST_MOVE_SPEED_MULT;
}

/** Movement cost for pathfinding (lower = preferred). */
export function moveCostTerrain(t: TerrainType, kind?: EnemyKind): number {
  if (!kind) {
    switch (t) {
      case 'road':
      case 'bridge':
      case 'maru':
        return 1;
      case 'grass':
      case 'beach':
        return 2;
      case 'forest':
        return 4;
      case 'hill':
        return 3;
      default:
        return 999;
    }
  }
  // Raiders strongly prefer invasion highways (grass shortcuts are much costlier).
  switch (t) {
    case 'road':
    case 'bridge':
      return 1;
    case 'maru':
      return 5;
    case 'grass':
      return 6;
    case 'forest':
      return kind === 'wolf' ? 3 : 9;
    case 'hill':
      return 5;
    default:
      return 999;
  }
}

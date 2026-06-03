export type EnemyKind = 'raider' | 'brute' | 'wolf';

export type EnemyShape = 'square' | 'circle' | 'triangle';

export interface EnemyStats {
  /** Display name for the archetype. */
  name: string;
  /** Fill color of the enemy sprite. */
  color: number;
  /** Rendered size in pixels (width/height or diameter). */
  size: number;
  /** Sprite shape. */
  shape: EnemyShape;
  /** Outline thickness in pixels (0 = no outline). */
  outline: number;
  /** Outline color when outline > 0. */
  outlineColor: number;
  /** Multiplier applied to the raid's base HP. */
  hpMult: number;
  /** Multiplier applied to the baseline movement speed. */
  speedMult: number;
  /** Damage per second dealt to engaged heroes/NPCs. */
  dmgNpcPerSec: number;
  /** Damage per second dealt to adjacent buildings. */
  dmgBuildingPerSec: number;
}

/** Baseline movement speed (raider). Other kinds scale via speedMult. */
export const BASE_ENEMY_SPEED = 1.35;

export const ENEMY_KINDS: Record<EnemyKind, EnemyStats> = {
  raider: {
    name: 'Raider',
    color: 0xe63946,
    size: 18,
    shape: 'square',
    outline: 2,
    outlineColor: 0xff1d1d,
    hpMult: 1.0,
    speedMult: 1.0,
    dmgNpcPerSec: 32,
    dmgBuildingPerSec: 8,
  },
  brute: {
    name: 'Brute',
    color: 0x9d4edd,
    size: 24,
    shape: 'square',
    outline: 3,
    outlineColor: 0x3c096c,
    hpMult: 1.8,
    speedMult: 0.7,
    dmgNpcPerSec: 22,
    dmgBuildingPerSec: 16,
  },
  wolf: {
    name: 'Wolf',
    color: 0xf4a261,
    size: 13,
    shape: 'circle',
    outline: 2,
    outlineColor: 0xff1d1d,
    hpMult: 0.55,
    speedMult: 1.5,
    dmgNpcPerSec: 40,
    dmgBuildingPerSec: 4,
  },
};

/** Resolve final HP for a given base HP and enemy kind (rounded). */
export function resolveEnemyHp(baseHp: number, kind: EnemyKind): number {
  return Math.round(baseHp * ENEMY_KINDS[kind].hpMult);
}

/** Resolve final movement speed for a given enemy kind. */
export function resolveEnemySpeed(kind: EnemyKind): number {
  return BASE_ENEMY_SPEED * ENEMY_KINDS[kind].speedMult;
}

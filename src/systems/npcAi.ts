import type { NPC, NpcClass, NpcBehavior } from '@/entities/NPC';
import { tileDistance } from '@/entities/Tower';

export type { NpcBehavior };

export interface EnemySnapshot {
  id: string;
  tileX: number;
  tileY: number;
  hp: number;
}

const DETECT_RANGE = 8;
const MELEE_RANGE = 1.4;
const ARCHER_RANGE = 3.5;

const CLASS_DAMAGE: Record<NpcClass, number> = {
  scout: 10,
  archer: 14,
  militia: 18,
  herbalist: 0,
};

const CLASS_ATTACK_MS: Record<NpcClass, number> = {
  scout: 900,
  archer: 1100,
  militia: 1300,
  herbalist: 99999,
};

export function nearestEnemy(
  npc: NPC,
  enemies: EnemySnapshot[]
): EnemySnapshot | null {
  let best: EnemySnapshot | null = null;
  let bestDist = Infinity;
  for (const e of enemies) {
    if (e.hp <= 0) continue;
    const d = tileDistance(npc.tileX, npc.tileY, e.tileX, e.tileY);
    if (d < bestDist) {
      bestDist = d;
      best = e;
    }
  }
  return best;
}

/** Militia pull back once HP drops below this share of max (all personalities). */
export const MILITIA_FLEE_HP_RATIO = 0.28;

export function militiaHpCritical(npc: NPC): boolean {
  return npc.hp <= npc.maxHp * MILITIA_FLEE_HP_RATIO;
}

export function shouldFlee(npc: NPC, _enemy: EnemySnapshot): boolean {
  // Herbalists are support and never brawl.
  if (npc.class === 'herbalist') return true;

  // Militia hold the line with high nerve, then flee to heal when badly hurt.
  if (npc.class === 'militia') {
    return militiaHpCritical(npc);
  }

  // Other classes: personality sets nerve, not distance.
  const hurt = npc.hp <= npc.maxHp * 0.3;
  if (npc.personality === 'cautious') return true;
  if (npc.personality === 'reckless') return false;
  return hurt;
}

export function shouldEngage(npc: NPC, enemy: EnemySnapshot): boolean {
  if (npc.class === 'herbalist') return false;
  const dist = tileDistance(npc.tileX, npc.tileY, enemy.tileX, enemy.tileY);
  if (dist > DETECT_RANGE) return false;
  if (shouldFlee(npc, enemy)) return false;
  if (npc.class === 'militia') return true;
  if (npc.personality === 'reckless') return true;
  if (npc.class === 'archer') return dist <= ARCHER_RANGE + 1;
  return npc.class === 'scout';
}

export function attackRange(npc: NPC): number {
  return npc.class === 'archer' ? ARCHER_RANGE : MELEE_RANGE;
}

export function canAttack(npc: NPC, enemy: EnemySnapshot, now: number): boolean {
  if (CLASS_DAMAGE[npc.class] <= 0) return false;
  const dist = tileDistance(npc.tileX, npc.tileY, enemy.tileX, enemy.tileY);
  const range = npc.homeTowerId ? Math.max(attackRange(npc), 5) : attackRange(npc);
  if (dist > range) return false;
  return now - npc.lastAttackMs >= CLASS_ATTACK_MS[npc.class];
}

export function attackDamage(npc: NPC): number {
  let dmg = CLASS_DAMAGE[npc.class];
  if (npc.personality === 'reckless') dmg *= 1.2;
  if (npc.personality === 'cautious') dmg *= 0.85;
  return Math.round(dmg);
}

export function fleeTile(
  npc: NPC,
  enemy: EnemySnapshot,
  castle: { x: number; y: number },
  isWalkable: (x: number, y: number) => boolean
): { x: number; y: number } | null {
  const dx = npc.tileX - enemy.tileX;
  const dy = npc.tileY - enemy.tileY;
  const len = Math.hypot(dx, dy) || 1;
  const awayX = npc.tileX + (dx / len) * 4;
  const awayY = npc.tileY + (dy / len) * 4;
  const blendX = awayX * 0.55 + castle.x * 0.45;
  const blendY = awayY * 0.55 + castle.y * 0.45;
  const candidates = [
    { x: Math.round(blendX), y: Math.round(blendY) },
    { x: Math.round(awayX), y: Math.round(awayY) },
    { x: castle.x, y: castle.y },
    { x: Math.round(npc.tileX + (dx / len)), y: Math.round(npc.tileY + (dy / len)) },
  ];
  for (const c of candidates) {
    if (isWalkable(c.x, c.y)) return c;
  }
  return null;
}

export function pickWanderTile(
  npc: NPC,
  castle: { x: number; y: number },
  isWalkable: (x: number, y: number) => boolean,
  rng: () => number = Math.random
): { x: number; y: number } | null {
  return pickWanderTileNear(npc, castle, isWalkable, 7, rng);
}

/** Short strolls around an anchor (tower post, castle, etc.). */
export function pickWanderTileNear(
  npc: NPC,
  anchor: { x: number; y: number },
  isWalkable: (x: number, y: number) => boolean,
  maxRadius = 2.5,
  rng: () => number = Math.random
): { x: number; y: number } | null {
  for (let attempt = 0; attempt < 14; attempt++) {
    const angle = rng() * Math.PI * 2;
    const dist = 1 + rng() * maxRadius;
    const tx = Math.round(anchor.x + Math.cos(angle) * dist);
    const ty = Math.round(anchor.y + Math.sin(angle) * dist);
    if (!isWalkable(tx, ty)) continue;
    if (tileDistance(anchor.x, anchor.y, tx, ty) > maxRadius + 0.5) continue;
    if (tileDistance(npc.tileX, npc.tileY, tx, ty) < 1) continue;
    return { x: tx, y: ty };
  }
  return null;
}

export function nearestEnemyNear(
  npc: NPC,
  enemies: EnemySnapshot[],
  anchor: { x: number; y: number },
  maxRange: number
): EnemySnapshot | null {
  let best: EnemySnapshot | null = null;
  let bestDist = Infinity;
  for (const e of enemies) {
    if (e.hp <= 0) continue;
    const dTower = tileDistance(anchor.x, anchor.y, e.tileX, e.tileY);
    if (dTower > maxRange) continue;
    const dNpc = tileDistance(npc.tileX, npc.tileY, e.tileX, e.tileY);
    if (dNpc < bestDist) {
      bestDist = dNpc;
      best = e;
    }
  }
  return best;
}

export function behaviorLabel(behavior: NpcBehavior): string {
  switch (behavior) {
    case 'wandering':
      return 'Wandering';
    case 'to_flag':
      return 'Answering flag';
    case 'to_loot':
      return 'Collecting loot';
    case 'fleeing':
      return 'Fleeing';
    case 'engaging':
      return 'Fighting';
    case 'resting':
      return 'Resting';
    default:
      return 'Idle';
  }
}


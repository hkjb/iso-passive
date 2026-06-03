export interface Tower {
  id: string;
  tileX: number;
  tileY: number;
  range: number;
  damage: number;
  cooldownMs: number;
  lastFireMs: number;
}

let towerCounter = 0;

export const TOWER_COST = 25;
export const TOWER_RANGE = 5;
export const TOWER_DAMAGE = 15;
export const TOWER_COOLDOWN_MS = 800;

export function createTower(tileX: number, tileY: number): Tower {
  return {
    id: `tower_${++towerCounter}`,
    tileX,
    tileY,
    range: TOWER_RANGE,
    damage: TOWER_DAMAGE,
    cooldownMs: TOWER_COOLDOWN_MS,
    lastFireMs: 0,
  };
}

export function tileDistance(ax: number, ay: number, bx: number, by: number): number {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

import type { Tower } from '@/entities/Tower';
import {
  TOWER_COOLDOWN_MS,
  TOWER_DAMAGE,
  TOWER_RANGE,
} from '@/entities/Tower';
import type { NPC } from '@/entities/NPC';

export interface SelectedTowerInfo {
  label: string;
  tileX: number;
  tileY: number;
  range: number;
  damage: number;
  cooldownMs: number;
  detailLines: string[];
  defenderName: string | null;
  defenderClass: string | null;
  defenderHp: number | null;
  defenderMaxHp: number | null;
}

export function getTowerAt(
  towers: Tower[],
  tileX: number,
  tileY: number
): Tower | undefined {
  return towers.find((t) => t.tileX === tileX && t.tileY === tileY);
}

export function describeTower(
  tower: Tower,
  defender: NPC | null | undefined
): SelectedTowerInfo {
  const lines = [
    `Cut-watcher · ${tower.range} tile range`,
    `${tower.damage} harm · ${(tower.cooldownMs / 1000).toFixed(1)}s between volleys`,
    'Commands marchers off the made way',
  ];
  if (defender?.alive) {
    lines.push(`Posted: ${defender.name} holds the rim`);
  } else {
    lines.push('Posted: none — rim unwatched');
  }

  return {
    label: 'Cut-watcher',
    tileX: tower.tileX,
    tileY: tower.tileY,
    range: tower.range,
    damage: tower.damage,
    cooldownMs: tower.cooldownMs,
    detailLines: lines,
    defenderName: defender?.alive ? defender.name : null,
    defenderClass: defender?.alive ? defender.class : null,
    defenderHp: defender?.alive ? defender.hp : null,
    defenderMaxHp: defender?.alive ? defender.maxHp : null,
  };
}

export { TOWER_RANGE, TOWER_DAMAGE, TOWER_COOLDOWN_MS };

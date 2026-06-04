import type { NPC } from '@/entities/NPC';
import { ENEMY_KINDS } from '@/entities/Enemy';
import type { RaidEnemy } from '@/systems/raids';

export type MapUnitRef =
  | { kind: 'npc'; id: string }
  | { kind: 'enemy'; id: string };

export type EnemyUnitContext = 'raid' | 'poi_guard';

export interface SelectedUnitCard {
  kind: 'npc' | 'enemy';
  id: string;
  name: string;
  titleLine: string;
  statusLabel: string;
  statusColor: string;
  hp: number;
  maxHp: number;
  statLines: string[];
  portraitKey: string | null;
  portraitTint: number | null;
}

export function unitOnTile(
  tileX: number,
  tileY: number,
  unit: { tileX: number; tileY: number }
): boolean {
  return (
    Math.floor(unit.tileX) === tileX && Math.floor(unit.tileY) === tileY
  );
}

export function findUnitAtTile(
  tileX: number,
  tileY: number,
  npcs: NPC[],
  enemies: RaidEnemy[]
): MapUnitRef | null {
  const npc = npcs.find(
    (n) => n.alive && n.isActive && unitOnTile(tileX, tileY, n)
  );
  if (npc) return { kind: 'npc', id: npc.id };

  const enemy = enemies.find((e) => e.hp > 0 && unitOnTile(tileX, tileY, e));
  if (enemy) return { kind: 'enemy', id: enemy.id };

  return null;
}

export function enemyUnitContext(enemyId: string): EnemyUnitContext {
  return enemyId.startsWith('poi_guard') ? 'poi_guard' : 'raid';
}

export function describeSelectedNpc(
  npc: NPC,
  behaviorLabel: string
): SelectedUnitCard {
  const role = npc.homeTowerId ? 'Watch guard' : 'Hero';
  const titleLine = `${npc.name} · ${role} · ${npc.class}`;
  const lines = [
    `HP ${Math.ceil(npc.hp)}/${npc.maxHp}`,
    `Kills ${npc.stats.kills} · Flags ${npc.stats.flagsAnswered} · Raids ${npc.stats.raidsSurvived}`,
    `Personality: ${npc.personality}`,
  ];
  if (npc.homeTowerId) {
    lines.push('Posted at watchtower');
  }

  let statusColor = '#52b788';
  if (npc.behavior === 'fleeing' || npc.hp / npc.maxHp < 0.35) {
    statusColor = '#ef476f';
  } else if (npc.behavior === 'engaging') {
    statusColor = '#e9c46a';
  } else if (npc.behavior === 'idle') {
    statusColor = '#adb5bd';
  }

  return {
    kind: 'npc',
    id: npc.id,
    name: npc.name,
    titleLine,
    statusLabel: behaviorLabel,
    statusColor,
    hp: npc.hp,
    maxHp: npc.maxHp,
    statLines: lines,
    portraitKey: npc.portraitKey,
    portraitTint: null,
  };
}

export function describeSelectedEnemy(
  enemy: RaidEnemy,
  context: EnemyUnitContext
): SelectedUnitCard {
  const arch = ENEMY_KINDS[enemy.kind];
  const role =
    context === 'poi_guard' ? 'Site guard' : 'Raid invader';
  const statusLabel =
    context === 'poi_guard' ? 'Patrolling POI' : 'Invading';

  return {
    kind: 'enemy',
    id: enemy.id,
    name: arch.name,
    titleLine: `${arch.name} · ${enemy.kind}`,
    statusLabel,
    statusColor: '#ef476f',
    hp: enemy.hp,
    maxHp: enemy.maxHp,
    statLines: [
      `HP ${Math.ceil(enemy.hp)}/${enemy.maxHp}`,
      `Hero damage ${Math.round(enemy.dmgNpcPerSec)}/s · Buildings ${Math.round(enemy.dmgBuildingPerSec)}/s`,
      `Speed ${enemy.speed.toFixed(2)} · ${role}`,
    ],
    portraitKey: null,
    portraitTint: arch.color,
  };
}

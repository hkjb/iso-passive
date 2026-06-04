import { describe, expect, it } from 'vitest';
import { createNpc } from '@/entities/NPC';
import type { RaidEnemy } from '@/systems/raids';
import {
  describeSelectedEnemy,
  describeSelectedNpc,
  enemyUnitContext,
  findUnitAtTile,
} from './unitInspect';

describe('unitInspect', () => {
  it('prefers npc over enemy on the same tile', () => {
    const npc = createNpc('Test', 'militia', 'steady', 'prt_test', 5, 5);
    const enemy: RaidEnemy = {
      id: 'enemy_1',
      tileX: 5,
      tileY: 5,
      hp: 40,
      maxHp: 40,
      kind: 'wolf',
      dmgNpcPerSec: 10,
      dmgBuildingPerSec: 2,
      speed: 1.2,
    };
    const ref = findUnitAtTile(5, 5, [npc], [enemy]);
    expect(ref).toEqual({ kind: 'npc', id: npc.id });
  });

  it('describes raid and poi guard enemies', () => {
    const enemy: RaidEnemy = {
      id: 'poi_guard_1',
      tileX: 1,
      tileY: 1,
      hp: 20,
      maxHp: 28,
      kind: 'raider',
      dmgNpcPerSec: 20,
      dmgBuildingPerSec: 0,
      speed: 1,
    };
    expect(enemyUnitContext(enemy.id)).toBe('poi_guard');
    const card = describeSelectedEnemy(enemy, 'poi_guard');
    expect(card.titleLine).toContain('Raider');
    expect(card.statLines.some((l) => l.includes('Site guard'))).toBe(true);
  });

  it('includes npc career stats', () => {
    const npc = createNpc('Ari', 'scout', 'cautious', 'prt_ari', 2, 3);
    npc.stats.kills = 4;
    const card = describeSelectedNpc(npc, 'Exploring');
    expect(card.portraitKey).toBe('prt_ari');
    expect(card.statLines[1]).toContain('Kills 4');
  });
});

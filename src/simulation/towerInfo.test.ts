import { describe, expect, it } from 'vitest';
import { createTower } from '@/entities/Tower';
import { createNpc } from '@/entities/NPC';
import { describeTower } from './towerInfo';

describe('towerInfo', () => {
  it('describes tower stats and defender', () => {
    const tower = createTower(10, 12);
    const defender = createNpc(
      'Guard',
      'militia',
      'steady',
      'portrait_test',
      11,
      12,
      null,
      true,
      tower.id
    );
    const info = describeTower(tower, defender);
    expect(info.range).toBeGreaterThan(0);
    expect(info.detailLines.some((l) => l.includes('Cut-watcher'))).toBe(true);
    expect(info.detailLines.some((l) => l.includes('Posted'))).toBe(true);
  });
});

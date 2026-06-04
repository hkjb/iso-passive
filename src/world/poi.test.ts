import { describe, expect, it } from 'vitest';
import { applyPoiDiscoveryReward } from './poi';
import type { TerrainType } from './terrain';

function grid(fill: TerrainType): TerrainType[][] {
  return Array.from({ length: 5 }, () => Array(5).fill(fill));
}

describe('applyPoiDiscoveryReward', () => {
  it('adds reputation when a site touches a ghost river', () => {
    const terrain = grid('grass');
    terrain[2][2] = 'river';
    const reward = applyPoiDiscoveryReward('shrine', terrain, 3, 2);
    expect(reward.ghostRiverBonus).toBe(true);
    expect(reward.reputation).toBe(4);
    expect(reward.toast).toContain('ghost river');
  });

  it('cairn discovery favors morale over reputation', () => {
    const terrain = grid('grass');
    const reward = applyPoiDiscoveryReward('cairn', terrain, 1, 1);
    expect(reward.morale).toBeGreaterThan(0);
    expect(reward.reputation).toBe(0);
  });
});

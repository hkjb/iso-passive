import { describe, expect, it } from 'vitest';
import { createBuilding } from '@/entities/Building';
import { createResources } from '@/simulation/resources';
import { createReputation } from '@/simulation/reputation';
import { GUILD_BUILD_COST } from '@/simulation/guild';
import { prestigeSlotsFromReputation } from '@/simulation/prestige';
import { taxGoldForBuilding } from '@/simulation/tax';
import { tickPopulation } from '@/simulation/growth';
import { createMorale } from '@/simulation/morale';
import { updateReputationFromRaid } from '@/simulation/reputation';
import { TOWER_COST } from '@/entities/Tower';

/** Headless check that core progression milestones are reachable. */
describe('progression loop (simulated)', () => {
  it('starting gold can afford first guild hall', () => {
    const resources = createResources();
    expect(resources.gold).toBeGreaterThanOrEqual(GUILD_BUILD_COST);
  });

  it('tax income still funds upgrades after hall placement', () => {
    const resources = createResources();
    resources.gold -= GUILD_BUILD_COST;
    let trips = 0;
    while (resources.gold < 20 && trips < 20) {
      resources.gold += taxGoldForBuilding('farm');
      trips++;
    }
    expect(trips).toBeLessThan(15);
    expect(resources.gold).toBeGreaterThanOrEqual(20);
  });

  it('starting reputation unlocks one hero slot after a decent raid', () => {
    const rep = createReputation();
    expect(prestigeSlotsFromReputation(rep)).toBe(1);
    updateReputationFromRaid(
      rep,
      { enemyKills: 2, killSpeed: 0.5, buildingsDamaged: 0, casualties: 0 },
      'test raid'
    );
    expect(prestigeSlotsFromReputation(rep)).toBeGreaterThanOrEqual(1);
  });

  it('tower and second hall are affordable after sustained tax + time', () => {
    const resources = createResources();
    const buildings = [
      createBuilding('castle', 24, 24),
      createBuilding('farm', 25, 24),
      createBuilding('house', 26, 24),
    ];
    const morale = createMorale();
    for (let t = 0; t < 120; t++) {
      tickPopulation(resources, buildings, 1000, morale);
      resources.gold += taxGoldForBuilding('farm');
      resources.gold += taxGoldForBuilding('house');
    }
    expect(resources.gold).toBeGreaterThan(GUILD_BUILD_COST + TOWER_COST);
  });
});

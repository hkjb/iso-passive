import { describe, expect, it } from 'vitest';
import { createBuilding } from '@/entities/Building';
import { createResources } from '@/simulation/resources';
import { tickPopulation } from '@/simulation/growth';
import { createMorale } from '@/simulation/morale';
import { taxGoldForBuilding } from '@/simulation/tax';

/** Headless economy: markets are late-game; tax on farms/houses is primary early income. */
describe('economy playtest (simulated)', () => {
  it('market gold alone is zero until a market exists', () => {
    const resources = createResources();
    const buildings = [
      createBuilding('castle', 24, 24),
      createBuilding('farm', 25, 24),
    ];
    tickPopulation(resources, buildings, 60_000, createMorale());
    expect(resources.gold).toBe(60);
  });

  it('tax targets pay meaningful gold per visit', () => {
    expect(taxGoldForBuilding('farm')).toBeGreaterThanOrEqual(4);
    expect(taxGoldForBuilding('house')).toBeGreaterThan(taxGoldForBuilding('farm'));
  });
});

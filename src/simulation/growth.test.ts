import { describe, expect, it } from 'vitest';
import { createBuilding } from '@/entities/Building';
import { createResources } from '@/simulation/resources';
import {
  nextGrowthBuilding,
  popCapacityFromBuildings,
  tickPopulation,
} from './growth';
import { createMorale } from './morale';

describe('settlement growth', () => {
  it('requests first house before a second farm', () => {
    const resources = createResources();
    resources.population = 3;
    const buildings = [
      createBuilding('castle', 10, 10),
      createBuilding('farm', 12, 10),
    ];
    expect(nextGrowthBuilding(resources, buildings)).toBe('house');
  });

  it('does not cap population below first house milestone with two farms', () => {
    const buildings = [
      createBuilding('castle', 10, 10),
      createBuilding('farm', 12, 10),
      createBuilding('farm', 8, 10),
    ];
    expect(popCapacityFromBuildings(buildings)).toBe(3);
    const resources = createResources();
    resources.population = 2.9;
    tickPopulation(resources, buildings, 60_000, createMorale());
    expect(Math.floor(resources.population)).toBeGreaterThanOrEqual(3);
    expect(nextGrowthBuilding(resources, buildings)).toBe('house');
  });

  it('allows second farm after the first house', () => {
    const resources = createResources();
    resources.population = 4;
    const buildings = [
      createBuilding('castle', 10, 10),
      createBuilding('farm', 12, 10),
      createBuilding('house', 10, 12),
    ];
    expect(nextGrowthBuilding(resources, buildings)).toBe('farm');
  });
});

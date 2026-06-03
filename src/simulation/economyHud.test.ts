import { describe, expect, it } from 'vitest';
import { createBuilding } from '@/entities/Building';
import { estimateGoldIncomePerMin } from './economyHud';

describe('estimateGoldIncomePerMin', () => {
  it('includes tax targets in the estimate', () => {
    const buildings = [
      createBuilding('castle', 0, 0),
      createBuilding('farm', 1, 0),
      createBuilding('house', 2, 0),
    ];
    expect(estimateGoldIncomePerMin(buildings)).toBeGreaterThan(0);
  });
});

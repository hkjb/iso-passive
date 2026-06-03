import { describe, expect, it } from 'vitest';
import { createBuilding } from '@/entities/Building';
import { createResources } from './resources';
import { describeBuilding, getBuildingAt } from './buildingInfo';

describe('buildingInfo', () => {
  it('finds building on tile', () => {
    const farm = createBuilding('farm', 10, 12);
    expect(getBuildingAt([farm], 10, 12)).toBe(farm);
    expect(getBuildingAt([farm], 10, 13)).toBeUndefined();
  });

  it('includes tax and hp for farms', () => {
    const farm = createBuilding('farm', 5, 5);
    farm.hp = 40;
    const info = describeBuilding(farm, createResources(), [farm]);
    expect(info.detailLines.some((l) => l.includes('+5g'))).toBe(true);
    expect(info.hp).toBe(40);
    expect(info.maxHp).toBe(60);
  });
});

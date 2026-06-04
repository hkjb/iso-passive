import { describe, expect, it } from 'vitest';
import { moveCostTerrain } from './terrain';

describe('maru vs cut movement', () => {
  it('heroes prefer maru like the cut', () => {
    expect(moveCostTerrain('maru')).toBe(moveCostTerrain('road'));
  });

  it('marchers prefer the cut over maru over grass', () => {
    expect(moveCostTerrain('road', 'raider')).toBeLessThan(
      moveCostTerrain('maru', 'raider')
    );
    expect(moveCostTerrain('maru', 'raider')).toBeLessThan(
      moveCostTerrain('grass', 'raider')
    );
  });
});

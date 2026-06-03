import { describe, expect, it } from 'vitest';
import {
  createMorale,
  flagResponseMultiplier,
  moraleEconomyMultiplier,
  moraleLabel,
} from './morale';

describe('morale', () => {
  it('labels tiers', () => {
    expect(moraleLabel(80)).toBe('High spirits');
    expect(moraleLabel(40)).toBe('Uneasy');
  });

  it('scales economy with morale', () => {
    const low = createMorale();
    low.value = 0;
    const high = createMorale();
    high.value = 100;
    expect(moraleEconomyMultiplier(low)).toBeLessThan(moraleEconomyMultiplier(high));
  });

  it('speeds flag response when morale is high', () => {
    const low = createMorale();
    low.value = 20;
    const high = createMorale();
    high.value = 90;
    expect(flagResponseMultiplier(high)).toBeGreaterThan(
      flagResponseMultiplier(low)
    );
  });
});

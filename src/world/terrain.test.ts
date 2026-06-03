import { describe, expect, it } from 'vitest';
import {
  FOREST_MOVE_SPEED_MULT,
  forestSpeedMultiplier,
} from './terrain';
import { isRangerNpcClass } from '@/simulation/guildHalls';

describe('forestSpeedMultiplier', () => {
  it('slows non-rangers on forest', () => {
    expect(forestSpeedMultiplier('forest')).toBe(FOREST_MOVE_SPEED_MULT);
    expect(forestSpeedMultiplier('grass')).toBe(1);
    expect(forestSpeedMultiplier(null)).toBe(1);
  });

  it('does not slow rangers on forest', () => {
    expect(forestSpeedMultiplier('forest', true)).toBe(1);
  });
});

describe('isRangerNpcClass', () => {
  it('includes scout and archer only', () => {
    expect(isRangerNpcClass('scout')).toBe(true);
    expect(isRangerNpcClass('archer')).toBe(true);
    expect(isRangerNpcClass('militia')).toBe(false);
    expect(isRangerNpcClass('herbalist')).toBe(false);
  });
});

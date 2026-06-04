import { describe, expect, it } from 'vitest';
import {
  ELEV_STEP,
  shadeColor,
  terrainElevation,
  tileRand,
} from './terrainVisual';

describe('terrainVisual', () => {
  it('orders elevation water < river < grass/beach < forest < hill < mountain', () => {
    expect(terrainElevation('water')).toBe(0);
    expect(terrainElevation('river')).toBe(1);
    expect(terrainElevation('river')).toBeLessThanOrEqual(
      terrainElevation('grass')
    );
    expect(terrainElevation('beach')).toBe(terrainElevation('grass'));
    expect(terrainElevation('maru')).toBe(terrainElevation('road'));
    expect(terrainElevation('grass')).toBeLessThan(terrainElevation('forest'));
    expect(terrainElevation('forest')).toBeLessThan(terrainElevation('hill'));
    expect(terrainElevation('hill')).toBeLessThan(terrainElevation('mountain'));
    expect(ELEV_STEP).toBeGreaterThan(0);
  });

  it('darkens and lightens colors within byte range', () => {
    const c = 0x808080;
    const dark = shadeColor(c, 0.5);
    const light = shadeColor(c, 1.5);
    expect((dark >> 16) & 0xff).toBe(64);
    expect((light >> 16) & 0xff).toBe(192);
    expect(shadeColor(0xffffff, 2)).toBe(0xffffff);
  });

  it('tileRand is deterministic and in [0,1)', () => {
    const a = tileRand(3, 7, 1);
    const b = tileRand(3, 7, 1);
    expect(a).toBe(b);
    expect(a).toBeGreaterThanOrEqual(0);
    expect(a).toBeLessThan(1);
    expect(tileRand(3, 7, 2)).not.toBe(a);
  });
});

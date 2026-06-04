import { describe, expect, it } from 'vitest';
import {
  canvasDisplayZoom,
  worldLabelScreenScale,
} from './textQualityScale';

describe('textQuality', () => {
  it('shrinks world labels when camera zooms in', () => {
    expect(worldLabelScreenScale(1)).toBe(1);
    expect(worldLabelScreenScale(2)).toBe(0.5);
    expect(worldLabelScreenScale(0.5)).toBe(2);
  });

  it('caps canvas display zoom', () => {
    expect(canvasDisplayZoom()).toBeGreaterThanOrEqual(1);
    expect(canvasDisplayZoom()).toBeLessThanOrEqual(2.5);
  });
});

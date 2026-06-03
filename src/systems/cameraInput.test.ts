import { describe, expect, it } from 'vitest';
import { normalizeWheelDelta, PAN_DRAG_THRESHOLD } from '@/utils/wheelDelta';

describe('normalizeWheelDelta', () => {
  it('preserves sign', () => {
    expect(normalizeWheelDelta(400)).toBe(120);
    expect(normalizeWheelDelta(-400)).toBe(-120);
  });

  it('passes small deltas through', () => {
    expect(normalizeWheelDelta(40)).toBe(40);
  });

  it('returns zero for zero', () => {
    expect(normalizeWheelDelta(0)).toBe(0);
  });
});

describe('PAN_DRAG_THRESHOLD', () => {
  it('is a small pixel threshold', () => {
    expect(PAN_DRAG_THRESHOLD).toBeGreaterThan(2);
    expect(PAN_DRAG_THRESHOLD).toBeLessThan(20);
  });
});


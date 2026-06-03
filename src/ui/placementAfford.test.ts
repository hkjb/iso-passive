import { describe, expect, it } from 'vitest';
import { canAffordPlacementMode } from './placementAfford';

describe('placementAfford', () => {
  it('flags cost gold', () => {
    expect(canAffordPlacementMode('explore', 7, 25, 55)).toBe(false);
    expect(canAffordPlacementMode('explore', 8, 25, 55)).toBe(true);
    expect(canAffordPlacementMode('hunt', 11, 25, 55)).toBe(false);
    expect(canAffordPlacementMode('hunt', 12, 25, 55)).toBe(true);
  });

  it('blocks tower and guild when broke', () => {
    expect(canAffordPlacementMode('tower', 10, 25, 55)).toBe(false);
    expect(canAffordPlacementMode('guild_ranger', 54, 25, 55)).toBe(false);
  });

  it('allows paid modes at exact cost', () => {
    expect(canAffordPlacementMode('tower', 25, 25, 55)).toBe(true);
    expect(canAffordPlacementMode('guild_wizard', 55, 25, 55)).toBe(true);
  });
});

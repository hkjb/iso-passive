/** Town morale — flag response, economy, and UI. */

export interface MoraleState {
  value: number; // 0–100
}

export function createMorale(): MoraleState {
  return { value: 70 };
}

export function adjustMorale(morale: MoraleState, delta: number): void {
  morale.value = Math.max(0, Math.min(100, morale.value + delta));
}

/** Flag response delay multiplier: lower morale = slower response. */
export function flagResponseMultiplier(morale: MoraleState): number {
  return 0.5 + (morale.value / 100) * 1.5;
}

/** Base flag delay (ms) before personality + morale adjustments. */
export function flagResponseDelayMs(
  personality: 'cautious' | 'reckless' | 'steady',
  morale: MoraleState
): number {
  const base =
    personality === 'cautious' ? 1200 : personality === 'reckless' ? 200 : 600;
  return base / flagResponseMultiplier(morale);
}

/** Gold and population growth scale with morale (0.65× – 1.15×). */
export function moraleEconomyMultiplier(morale: MoraleState): number {
  return 0.65 + (morale.value / 100) * 0.5;
}

export function moraleLabel(value: number): string {
  if (value >= 75) return 'High spirits';
  if (value >= 50) return 'Steady';
  if (value >= 30) return 'Uneasy';
  return 'Despair';
}

export function moraleBarColor(value: number): number {
  if (value >= 75) return 0x06d6a0;
  if (value >= 50) return 0xa8dadc;
  if (value >= 30) return 0xe9c46a;
  return 0xef476f;
}

export function applyRaidMoraleHit(
  morale: MoraleState,
  casualties: number,
  buildingsDamaged: number
): void {
  morale.value = Math.max(0, morale.value - casualties * 8 - buildingsDamaged * 4);
}

export function applyRaidMoraleBoost(morale: MoraleState, kills: number): void {
  morale.value = Math.min(100, morale.value + kills * 2);
}

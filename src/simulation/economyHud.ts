import type { Building } from '@/entities/Building';
import { isTaxTarget } from './tax';
import { marketGoldPerSec } from './growth';
import type { MoraleState } from './morale';

/** Rough tax-collector throughput for HUD income estimate. */
const TAX_GOLD_PER_VISIT_EST = 6;
const TAX_CYCLE_SEC_EST = 14;

export function estimateGoldIncomePerSec(
  buildings: Building[],
  morale?: MoraleState
): number {
  const perSec = marketGoldPerSec(buildings, morale);
  const targets = buildings.filter((b) => isTaxTarget(b.type)).length;
  const taxPerSec =
    targets > 0 ? (targets * TAX_GOLD_PER_VISIT_EST) / TAX_CYCLE_SEC_EST : 0;
  return Math.round((perSec + taxPerSec) * 10) / 10;
}

/** @deprecated Use estimateGoldIncomePerSec — kept for tests migrating from per-min. */
export function estimateGoldIncomePerMin(
  buildings: Building[],
  morale?: MoraleState
): number {
  return Math.round(estimateGoldIncomePerSec(buildings, morale) * 60);
}

import type { BuildingType } from '@/entities/Building';

export const TAX_COLLECT_RADIUS = 14;

export const TAX_GOLD: Partial<Record<BuildingType, number>> = {
  house: 8,
  farm: 5,
  market: 12,
};

export function isTaxTarget(type: BuildingType): boolean {
  return type in TAX_GOLD;
}

export function taxGoldForBuilding(type: BuildingType): number {
  return TAX_GOLD[type] ?? 0;
}

export function manhattan(
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

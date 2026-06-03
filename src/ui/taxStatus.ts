import type { TaxCollectorStatus } from '@/systems/taxCollectorLogic';

/** One-line town HUD copy for the tax collector. */
export function taxCollectorHudLine(tax: TaxCollectorStatus): string {
  switch (tax.state) {
    case 'idle_castle':
      return 'Tax collector at castle';
    case 'sheltering':
      return 'Tax collector sheltering';
    case 'to_target':
      return `Tax collector → ${tax.targetLabel ?? 'building'}`;
    case 'collecting':
      return `Tax collector at ${tax.targetLabel ?? 'building'}`;
    case 'return_castle':
      return 'Tax collector returning';
    case 'wandering':
      return 'Tax collector on his rounds';
    default:
      return 'Tax collector';
  }
}

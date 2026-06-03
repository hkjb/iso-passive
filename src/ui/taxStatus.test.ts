import { describe, expect, it } from 'vitest';
import { taxCollectorHudLine } from './taxStatus';
import type { TaxCollectorStatus } from '@/systems/taxCollectorLogic';

function status(
  partial: Partial<TaxCollectorStatus>
): TaxCollectorStatus {
  return {
    state: 'idle_castle',
    lastCollected: 0,
    totalCollected: 0,
    targetLabel: null,
    hiddenInCastle: true,
    ...partial,
  };
}

describe('taxCollectorHudLine', () => {
  it('describes idle and travel states', () => {
    expect(taxCollectorHudLine(status({ state: 'idle_castle' }))).toContain(
      'castle'
    );
    expect(
      taxCollectorHudLine(
        status({ state: 'to_target', targetLabel: 'farm', hiddenInCastle: false })
      )
    ).toContain('farm');
  });
});

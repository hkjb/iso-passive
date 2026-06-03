import type { SimUpdatePayload } from '@/events/gameEvents';
import { populationGrowthHint } from '@/simulation/growth';

/** Avoid misleading +0.0g/sec when net change is below display granularity. */
export function formatGoldHudSubline(data: SimUpdatePayload): string {
  const sites = `Sites ${data.poisFound}/${data.poisTotal}`;
  const pop = Math.floor(data.resources.population);
  const cap = data.resources.populationCapacity;
  const popHint = populationGrowthHint(data.resources, data.buildings);
  const popPart = popHint
    ? `Pop ${pop}/${cap} (${popHint})`
    : `Pop ${pop}/${cap}`;
  const net = data.goldNetPerSec;
  const estPerSec = data.goldIncomePerSec;

  if (Math.abs(net) >= 0.05) {
    const sign = net >= 0 ? '+' : '';
    return `${sign}${net.toFixed(1)}g/sec net · ${popPart} · ${sites}`;
  }

  const estPerMin = estPerSec * 60;
  if (estPerMin >= 0.05) {
    return `+${estPerMin.toFixed(1)}g/min est · ${popPart} · ${sites}`;
  }

  return `${popPart} · ${sites}`;
}

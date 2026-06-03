import type { Building, BuildingType } from '@/entities/Building';

import type { Resources } from './resources';

import { moraleEconomyMultiplier, type MoraleState } from './morale';

import { isGuildHallType } from './guildHalls';



/** Housing cap only — farms feed growth rate, not headroom. */

export function popCapacityFromBuildings(buildings: Building[]): number {

  let cap = 3;

  for (const b of buildings) {

    if (b.type === 'house') cap += 4;

    if (isGuildHallType(b.type)) cap += 1;

  }

  return cap;

}



/** Auto-sprawl only — guild halls are player/autopilot-built. */

export function nextGrowthBuilding(

  resources: Resources,

  buildings: Pick<Building, 'type'>[]

): BuildingType | null {

  const pop = Math.floor(resources.population);

  const farms = buildings.filter((b) => b.type === 'farm').length;

  const houses = buildings.filter((b) => b.type === 'house').length;

  const markets = buildings.filter((b) => b.type === 'market').length;



  if (houses < 1 && pop >= 3) return 'house';

  if (farms < 2 && pop >= 4 && houses >= 1) return 'farm';

  if (markets < 1 && pop >= 6 && houses >= 1) return 'market';

  if (houses < 2 && pop >= 8) return 'house';

  if (farms < 3 && pop >= 10 && houses >= 1) return 'farm';

  if (markets < 2 && pop >= 12) return 'market';

  if (houses < 3 && pop >= 14) return 'house';

  if (houses < 4 && pop >= 18) return 'house';



  return null;

}



export function marketGoldPerSec(

  buildings: Building[],

  morale?: MoraleState

): number {

  const markets = buildings.filter((b) => b.type === 'market').length;

  const base = markets * 0.14;

  return morale ? base * moraleEconomyMultiplier(morale) : base;

}



/** 0–0.35 discount from markets (also lowers tower costs). */

export function marketDiscount(buildings: Building[]): number {

  const markets = buildings.filter((b) => b.type === 'market').length;

  return Math.min(0.35, markets * 0.1);

}



export function tickPopulation(

  resources: Resources,

  buildings: Building[],

  deltaMs: number,

  morale?: MoraleState

): void {

  resources.populationCapacity = popCapacityFromBuildings(buildings);

  const farms = buildings.filter((b) => b.type === 'farm').length;

  if (farms === 0) return;



  const econ = morale ? moraleEconomyMultiplier(morale) : 1;

  const growthPerSec = 0.04 * farms * econ;

  if (resources.population < resources.populationCapacity) {

    resources.population = Math.min(

      resources.populationCapacity,

      resources.population + growthPerSec * (deltaMs / 1000)

    );

  }



  resources.gold += marketGoldPerSec(buildings, morale) * (deltaMs / 1000);

}



export function growthMilestoneHint(

  resources: Resources,

  buildings: Building[]

): string {

  const next = nextGrowthBuilding(resources, buildings);

  if (!next) return 'Tax collector visits farms & homes · sprawl near castle';

  const pop = Math.ceil(resources.population);

  const need =

    next === 'farm' ? 4 : next === 'house' ? 3 : 6;

  return `Growing ${next.replace('_', ' ')} at pop ${need} (${pop})`;

}

/** Short nudge for the population HUD line when growth is blocked. */
export function populationGrowthHint(
  resources: Resources,
  buildings: Pick<Building, 'type'>[]
): string | null {
  const pop = Math.floor(resources.population);
  const cap = resources.populationCapacity;
  const farms = buildings.filter((b) => b.type === 'farm').length;
  const houses = buildings.filter((b) => b.type === 'house').length;

  if (farms < 1) return 'needs Farm to grow';
  if (pop >= cap) {
    const next = nextGrowthBuilding(resources, buildings);
    if (next === 'house') return 'needs House to grow';
    if (next === 'farm') return 'needs Farm at higher pop';
    if (houses < 1) return 'needs House for cap';
    return 'at housing cap';
  }
  return null;
}



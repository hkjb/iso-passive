export interface Resources {
  gold: number;
  population: number;
  populationCapacity: number;
}

export function createResources(): Resources {
  return {
    gold: 60,
    population: 2,
    populationCapacity: 7,
  };
}

export function canAfford(resources: Resources, cost: number): boolean {
  return resources.gold >= cost;
}

export function spendGold(resources: Resources, amount: number): boolean {
  if (!canAfford(resources, amount)) return false;
  resources.gold -= amount;
  return true;
}

import type { Building } from '@/entities/Building';
import { createBuilding } from '@/entities/Building';
import type { Resources } from '@/simulation/resources';
import { nextGrowthBuilding, tickPopulation } from '@/simulation/growth';
import type { MoraleState } from '@/simulation/morale';
import type { Tower } from '@/entities/Tower';
import type { MapSystem } from './map';
import type { BuildingSystem } from './buildings';

export class SettlementSystem {
  private growthCooldownMs = 0;

  constructor(
    private map: MapSystem,
    private buildingSystem: BuildingSystem,
    private castleTile: { x: number; y: number }
  ) {}

  update(
    deltaMs: number,
    resources: Resources,
    buildings: Building[],
    _towers: Tower[],
    morale?: MoraleState
  ): Building | null {
    tickPopulation(resources, buildings, deltaMs, morale);

    this.growthCooldownMs -= deltaMs;
    if (this.growthCooldownMs > 0) return null;

    const nextType = nextGrowthBuilding(resources, buildings);
    if (!nextType) return null;

    const tile = this.findSprawlTile(buildings);
    if (!tile) return null;

    const building = createBuilding(nextType, tile.x, tile.y);
    buildings.push(building);
    this.buildingSystem.spawn(building, true);
    this.growthCooldownMs = 6000;
    return building;
  }

  private findSprawlTile(
    buildings: Building[]
  ): { x: number; y: number } | null {
    const occupied = new Set(buildings.map((b) => `${b.tileX},${b.tileY}`));
    const townBuildings = buildings.filter((b) =>
      ['farm', 'house', 'market'].includes(b.type)
    );
    const anchors: { x: number; y: number }[] = [
      this.castleTile,
      ...townBuildings.map((b) => ({ x: b.tileX, y: b.tileY })),
    ];

    for (const center of anchors) {
      for (let radius = 1; radius < 8; radius++) {
        for (let dy = -radius; dy <= radius; dy++) {
          for (let dx = -radius; dx <= radius; dx++) {
            if (Math.abs(dx) !== radius && Math.abs(dy) !== radius) continue;
            const tx = center.x + dx;
            const ty = center.y + dy;
            if (occupied.has(`${tx},${ty}`)) continue;
            if (!this.map.canBuildAt(tx, ty)) continue;
            if (minBuildingDistance(tx, ty, buildings) < 3) continue;
            return { x: tx, y: ty };
          }
        }
      }
    }
    return null;
  }
}

function minBuildingDistance(
  tileX: number,
  tileY: number,
  buildings: { tileX: number; tileY: number }[]
): number {
  let min = Infinity;
  for (const b of buildings) {
    const d =
      Math.abs(b.tileX - tileX) + Math.abs(b.tileY - tileY);
    min = Math.min(min, d);
  }
  return min;
}

import type { Building } from '@/entities/Building';
import { createBuilding } from '@/entities/Building';
import type { Resources } from '@/simulation/resources';
import {
  GUILD_BUILD_COST,
  heroesPerGuildLevel,
  tryUpgradeGuild,
  canUpgradeGuild,
} from '@/simulation/guild';
import {
  GUILD_HALL_LABELS,
  isGuildHallType,
  type GuildHallType,
} from '@/simulation/guildHalls';
import { canAfford, spendGold } from '@/simulation/resources';
import type { MapSystem } from './map';
import type { BuildingSystem } from './buildings';
import type { NpcSystem } from './npcs';

export class GuildSystem {
  constructor(
    private map: MapSystem,
    private buildingSystem: BuildingSystem,
    private npcSystem: NpcSystem
  ) {}

  tryPlaceHall(
    resources: Resources,
    buildings: Building[],
    tileX: number,
    tileY: number,
    hallType: GuildHallType
  ): Building | null {
    if (!canAfford(resources, GUILD_BUILD_COST)) return null;
    if (!this.map.canBuildAt(tileX, tileY)) return null;
    if (buildings.some((b) => b.tileX === tileX && b.tileY === tileY)) return null;

    if (!spendGold(resources, GUILD_BUILD_COST)) return null;

    const hall = createBuilding(hallType, tileX, tileY);
    buildings.push(hall);
    this.buildingSystem.spawn(hall, true);
    return hall;
  }

  tryUpgradeHall(
    resources: Resources,
    buildings: Building[],
    tileX: number,
    tileY: number
  ): boolean {
    const hall = this.getHallAt(buildings, tileX, tileY);
    if (!hall || !canUpgradeGuild(hall, resources)) return false;
    if (!tryUpgradeGuild(hall, resources)) return false;

    this.buildingSystem.refreshGuild(hall);
    const staffed = this.npcSystem
      .getNpcs()
      .filter((n) => n.alive && n.homeGuildId === hall.id).length;
    const want = heroesPerGuildLevel(hall.guildLevel ?? 1);
    for (let i = staffed; i < want; i++) {
      this.recruitForHall(hall);
    }
    return true;
  }

  recruitForHall(hall: Building): boolean {
    if (!isGuildHallType(hall.type)) return false;
    const staffed = this.npcSystem
      .getNpcs()
      .filter((n) => n.alive && n.homeGuildId === hall.id).length;
    const cap = heroesPerGuildLevel(hall.guildLevel ?? 1);
    if (staffed >= cap) return false;

    const offsets = [
      { x: 0.5, y: 0.5 },
      { x: 1.5, y: 0.5 },
      { x: 0.5, y: 1.5 },
    ];
    const off = offsets[staffed % offsets.length];
    this.npcSystem.spawnAtGuild(
      hall.tileX + off.x,
      hall.tileY + off.y,
      hall,
      false
    );
    return true;
  }

  getHallAt(buildings: Building[], tileX: number, tileY: number): Building | undefined {
    return buildings.find(
      (b) => isGuildHallType(b.type) && b.tileX === tileX && b.tileY === tileY
    );
  }

  getUpgradeCost(hall: Building): number | null {
    const level = hall.guildLevel ?? 1;
    if (level >= 3) return null;
    return level === 1 ? 75 : 120;
  }

  hallLabel(hall: Building): string {
    if (!isGuildHallType(hall.type)) return 'Hall';
    return GUILD_HALL_LABELS[hall.type];
  }
}

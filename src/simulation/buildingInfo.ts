import type { Building, BuildingType } from '@/entities/Building';
import { isTaxTarget, taxGoldForBuilding } from './tax';
import { isGuildHallType, GUILD_HALL_LABELS, type GuildHallType } from './guildHalls';
import {
  canUpgradeGuild,
  guildUpgradeCost,
  heroesPerGuildLevel,
} from './guild';
import type { Resources } from './resources';
import { popCapacityFromBuildings } from './growth';

export interface SelectedBuildingInfo {
  label: string;
  type: BuildingType;
  tileX: number;
  tileY: number;
  hp: number;
  maxHp: number;
  detailLines: string[];
  isGuildHall: boolean;
  guildLevel: number | null;
  upgradeCost: number | null;
  canUpgrade: boolean;
}

const DISPLAY_NAMES: Record<BuildingType, string> = {
  castle: 'Hold fastness',
  farm: 'Gath field',
  house: 'Hearth stead',
  market: 'Gat-ket stall',
  guild_ranger: 'Scout lodge',
  guild_wizard: 'Lector post',
  guild_warrior: 'Militia hall',
  barracks: 'Barracks',
  graveyard: 'Ost yard',
};

export function buildingDisplayName(type: BuildingType): string {
  return DISPLAY_NAMES[type] ?? type;
}

export function getBuildingAt(
  buildings: Building[],
  tileX: number,
  tileY: number
): Building | undefined {
  return buildings.find((b) => b.tileX === tileX && b.tileY === tileY);
}

export function describeBuilding(
  building: Building,
  resources: Resources,
  allBuildings: Building[],
  fallenCount = 0
): SelectedBuildingInfo {
  const lines: string[] = [];
  const isGuildHall = isGuildHallType(building.type);

  if (building.type === 'graveyard') {
    lines.push(
      fallenCount > 0
        ? `${fallenCount} name${fallenCount === 1 ? '' : 's'} in the bone record`
        : 'No names in the yard yet'
    );
    lines.push('Death returns to ground — the record accumulates');
  }

  if (isTaxTarget(building.type)) {
    lines.push(`Tax visit: +${taxGoldForBuilding(building.type)}g`);
  }
  if (building.type === 'farm') {
    lines.push('Feeds population growth');
  }
  if (building.type === 'house') {
    lines.push('Pop capacity +4');
  }
  if (building.type === 'market') {
    lines.push('Passive gold & tower discount');
  }
  if (building.type === 'castle') {
    lines.push(`Town hub · cap ${popCapacityFromBuildings(allBuildings)}`);
  }
  if (isGuildHall) {
    const level = building.guildLevel ?? 1;
    const heroes = heroesPerGuildLevel(level);
    lines.push(`Recruits ${heroes} hero${heroes === 1 ? '' : 'es'} per tier`);
    if (building.type === 'guild_wizard') {
      lines.push('Herbalists heal nearby allies');
    }
    const cost = guildUpgradeCost(level);
    if (cost !== null) {
      lines.push(`Upgrade → Lv${level + 1} for ${cost}g`);
    } else {
      lines.push('Hall at max level');
    }
  }

  const upgradeCost = isGuildHall
    ? guildUpgradeCost(building.guildLevel ?? 1)
    : null;

  return {
    label: isGuildHall
      ? GUILD_HALL_LABELS[building.type as GuildHallType]
      : buildingDisplayName(building.type),
    type: building.type,
    tileX: building.tileX,
    tileY: building.tileY,
    hp: building.hp,
    maxHp: building.maxHp,
    detailLines: lines,
    isGuildHall,
    guildLevel: isGuildHall ? (building.guildLevel ?? 1) : null,
    upgradeCost,
    canUpgrade: isGuildHall && canUpgradeGuild(building, resources),
  };
}

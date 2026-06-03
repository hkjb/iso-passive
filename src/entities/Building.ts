export type BuildingType =
  | 'castle'
  | 'farm'
  | 'house'
  | 'market'
  | 'guild_ranger'
  | 'guild_wizard'
  | 'guild_warrior'
  | 'barracks'
  | 'graveyard';

export interface Building {
  id: string;
  type: BuildingType;
  tileX: number;
  tileY: number;
  hp: number;
  maxHp: number;
  /** Guild hall tier — higher tiers recruit more heroes. */
  guildLevel?: number;
}

let buildingCounter = 0;

const DEFAULT_HP: Record<BuildingType, number> = {
  castle: 200,
  farm: 60,
  house: 80,
  market: 70,
  guild_ranger: 100,
  guild_wizard: 90,
  guild_warrior: 110,
  barracks: 90,
  graveyard: 120,
};

export function createBuilding(
  type: BuildingType,
  tileX: number,
  tileY: number,
  maxHp?: number
): Building {
  const building: Building = {
    id: `bld_${++buildingCounter}`,
    type,
    tileX,
    tileY,
    hp: maxHp ?? DEFAULT_HP[type],
    maxHp: maxHp ?? DEFAULT_HP[type],
  };
  if (
    type === 'guild_ranger' ||
    type === 'guild_wizard' ||
    type === 'guild_warrior'
  ) {
    building.guildLevel = 1;
  }
  return building;
}

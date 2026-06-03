import type { BuildingType } from '@/entities/Building';
import type { NpcClass, Personality } from '@/entities/NPC';

export type GuildHallType = 'guild_ranger' | 'guild_wizard' | 'guild_warrior';

export const GUILD_HALL_TYPES: GuildHallType[] = [
  'guild_ranger',
  'guild_wizard',
  'guild_warrior',
];

export const GUILD_HALL_LABELS: Record<GuildHallType, string> = {
  guild_ranger: 'Ranger hall',
  guild_wizard: 'Wizard hall',
  guild_warrior: 'Warrior hall',
};

const CLASS_POOL: Record<GuildHallType, NpcClass[]> = {
  guild_ranger: ['scout', 'archer'],
  guild_wizard: ['herbalist'],
  guild_warrior: ['militia'],
};

export function isGuildHallType(type: BuildingType): type is GuildHallType {
  return (GUILD_HALL_TYPES as string[]).includes(type);
}

/** Scout and archer — trained in forests via the ranger hall. */
export function isRangerNpcClass(cls: NpcClass): boolean {
  return cls === 'scout' || cls === 'archer';
}

export function recruitClassForHall(
  hallType: GuildHallType,
  recruitIndex: number
): NpcClass {
  const pool = CLASS_POOL[hallType];
  return pool[recruitIndex % pool.length];
}

/**
 * Heroes you pay to recruit shouldn't immediately run away. Warrior-hall
 * militia use reckless nerve (class AI still flees when badly wounded).
 */
export function recruitPersonalityForHall(hallType: GuildHallType): Personality {
  switch (hallType) {
    case 'guild_warrior':
      return 'reckless';
    case 'guild_ranger':
      return 'steady';
    case 'guild_wizard':
      return 'steady';
  }
}

export function hallAccentColor(type: GuildHallType): number {
  switch (type) {
    case 'guild_ranger':
      return 0x2d6a4f;
    case 'guild_wizard':
      return 0x5a189a;
    case 'guild_warrior':
      return 0x9d0208;
  }
}

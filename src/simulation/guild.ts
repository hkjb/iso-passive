import type { Building } from '@/entities/Building';
import type { Resources } from './resources';
import { canAfford, spendGold } from './resources';
import { isGuildHallType } from './guildHalls';

export const GUILD_BUILD_COST = 55;
export const GUILD_UPGRADE_COST: Record<number, number> = {
  2: 75,
  3: 120,
};
export const GUILD_MAX_LEVEL = 3;

export function heroesPerGuildLevel(level: number): number {
  return Math.min(GUILD_MAX_LEVEL, Math.max(0, level));
}

export function totalGuildHeroCapacity(buildings: Building[]): number {
  let cap = 0;
  for (const b of buildings) {
    if (isGuildHallType(b.type)) {
      cap += heroesPerGuildLevel(b.guildLevel ?? 1);
    }
  }
  return cap;
}

export function guildUpgradeCost(currentLevel: number): number | null {
  const next = currentLevel + 1;
  return GUILD_UPGRADE_COST[next] ?? null;
}

export function canUpgradeGuild(guild: Building, resources: Resources): boolean {
  if (!isGuildHallType(guild.type)) return false;
  const level = guild.guildLevel ?? 1;
  if (level >= GUILD_MAX_LEVEL) return false;
  const cost = guildUpgradeCost(level);
  return cost !== null && canAfford(resources, cost);
}

export function tryUpgradeGuild(
  guild: Building,
  resources: Resources
): boolean {
  const level = guild.guildLevel ?? 1;
  const cost = guildUpgradeCost(level);
  if (cost === null || !spendGold(resources, cost)) return false;
  guild.guildLevel = level + 1;
  return true;
}

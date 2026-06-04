import type { PlacementMode } from '@/systems/map';
import { FLAG_PLACE_COST } from '@/simulation/flagCosts';
import { GUILD_BUILD_COST } from '@/simulation/guild';

function isGuildPlacementMode(
  mode: PlacementMode
): mode is 'guild_ranger' | 'guild_wizard' | 'guild_warrior' {
  return (
    mode === 'guild_ranger' ||
    mode === 'guild_wizard' ||
    mode === 'guild_warrior'
  );
}

const GUILD_LABELS: Record<
  'guild_ranger' | 'guild_wizard' | 'guild_warrior',
  string
> = {
  guild_ranger: 'Ranger hall',
  guild_wizard: 'Wizard hall',
  guild_warrior: 'Warrior hall',
};

export function canAffordPlacementMode(
  mode: PlacementMode,
  gold: number,
  towerCost: number,
  guildBuildCost: number
): boolean {
  switch (mode) {
    case 'none':
      return true;
    case 'explore':
      return gold >= FLAG_PLACE_COST.explore;
    case 'hunt':
      return gold >= FLAG_PLACE_COST.hunt;
    case 'tower':
      return gold >= towerCost;
    default:
      if (isGuildPlacementMode(mode)) return gold >= guildBuildCost;
      return true;
  }
}

export function placementAffordMessage(
  mode: PlacementMode,
  towerCost: number,
  guildBuildCost: number = GUILD_BUILD_COST
): string {
  if (mode === 'tower') return `Tower costs ${towerCost}g`;
  if (mode === 'explore') return `Explore flag costs ${FLAG_PLACE_COST.explore}g`;
  if (mode === 'hunt') return `Hunt flag costs ${FLAG_PLACE_COST.hunt}g`;
  if (isGuildPlacementMode(mode)) {
    return `${GUILD_LABELS[mode]} costs ${guildBuildCost}g`;
  }
  return 'Cannot use this tool';
}

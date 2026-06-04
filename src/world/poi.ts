import type { TerrainType } from './terrain';
import { tileTouchesGhostRiver } from './tethara';

export type PoiKind = 'relic' | 'shrine' | 'cairn';

export interface WorldPoi {
  id: string;
  kind: PoiKind;
  tileX: number;
  tileY: number;
  /** Set when a hero reaches the site (explore/hunt flag led them there). */
  discovered: boolean;
}

export const POI_LABELS: Record<PoiKind, string> = {
  relic: 'Mnemon trace',
  shrine: 'Varath cairn-shrine',
  cairn: 'Ost-cairn',
};

/** Short map tags (avoid truncated labels). */
export const POI_MAP_TAGS: Record<PoiKind, string> = {
  relic: 'Mnemon',
  shrine: 'Shrine',
  cairn: 'Ost-cairn',
};

export interface PoiDiscoveryReward {
  gold: number;
  reputation: number;
  morale: number;
  toast: string;
}

/** Tier 2: fiction-aligned rewards (gold kept meaningful for economy). */
export const POI_DISCOVERY_REWARD: Record<PoiKind, PoiDiscoveryReward> = {
  cairn: {
    gold: 8,
    reputation: 0,
    morale: 5,
    toast: 'Ost-cairn opened — bone remembers the fallen',
  },
  shrine: {
    gold: 10,
    reputation: 3,
    morale: 0,
    toast: 'Shrine acknowledged — Varath-ward calm',
  },
  relic: {
    gold: 18,
    reputation: 0,
    morale: 0,
    toast: 'Mnemon trace — ground-metal sang once',
  },
};

/** @deprecated Use POI_DISCOVERY_REWARD */
export const POI_REWARD_GOLD: Record<PoiKind, number> = {
  relic: POI_DISCOVERY_REWARD.relic.gold,
  shrine: POI_DISCOVERY_REWARD.shrine.gold,
  cairn: POI_DISCOVERY_REWARD.cairn.gold,
};

export function applyPoiDiscoveryReward(
  kind: PoiKind,
  terrain: TerrainType[][],
  tileX: number,
  tileY: number
): PoiDiscoveryReward & { ghostRiverBonus: boolean } {
  const base = { ...POI_DISCOVERY_REWARD[kind] };
  const ghostRiverBonus = tileTouchesGhostRiver(terrain, tileX, tileY);
  if (ghostRiverBonus) {
    return {
      ...base,
      reputation: base.reputation + 1,
      ghostRiverBonus: true,
      toast: `${base.toast} · ghost river carried the word`,
    };
  }
  return { ...base, ghostRiverBonus: false };
}

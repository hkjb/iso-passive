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
  relic: 'Ancient relic',
  shrine: 'Old shrine',
  cairn: 'Hero\'s cairn',
};

/** Short map tags (avoid truncated "Old" from first word of POI_LABELS). */
export const POI_MAP_TAGS: Record<PoiKind, string> = {
  relic: 'Relic',
  shrine: 'Shrine',
  cairn: 'Cairn',
};

export const POI_REWARD_GOLD: Record<PoiKind, number> = {
  relic: 18,
  shrine: 12,
  cairn: 10,
};

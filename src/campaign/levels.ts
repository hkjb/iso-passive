export type CampaignLevel = {
  id: number;
  name: string;
  seed: number;
  blurb: string;
};

/** Ten hand-picked seeds — Hoor-Ah marches, rising pressure per map. */
export const CAMPAIGN_LEVELS: readonly CampaignLevel[] = [
  {
    id: 1,
    name: 'Ur-Gath Glen',
    seed: 4242,
    blurb: 'A cattle-quiet heartland — learn the Cut before the hooves come.',
  },
  {
    id: 2,
    name: 'Sunrise Maru',
    seed: 99,
    blurb: 'Kurgali probe along the eastern made way.',
  },
  {
    id: 3,
    name: 'Keth-Ford',
    seed: 2026,
    blurb: 'Hold the ghost-river crossing before the flood season.',
  },
  {
    id: 4,
    name: 'Ost-Barrow',
    seed: 1337,
    blurb: 'Bone-quiet fields that shout when marched.',
  },
  {
    id: 5,
    name: 'An-Pass',
    seed: 7777,
    blurb: 'A narrow vale — every cut-watcher counts.',
  },
  {
    id: 6,
    name: 'Kel-Shore',
    seed: 31415,
    blurb: 'Salt wind and long invasion arms from the sea.',
  },
  {
    id: 7,
    name: 'Twin Marat',
    seed: 55055,
    blurb: 'Marsh ghost rivers and skirmish swarms.',
  },
  {
    id: 8,
    name: 'High Anvar',
    seed: 9001,
    blurb: 'Steep ground — major musters arrive fast.',
  },
  {
    id: 9,
    name: 'Last Hearth',
    seed: 42,
    blurb: 'Scarce timber, precious stone — hold the hub.',
  },
  {
    id: 10,
    name: 'Final Rath',
    seed: 8675,
    blurb: 'Survive the war host at the border rim.',
  },
] as const;

export const CAMPAIGN_LEVEL_COUNT = CAMPAIGN_LEVELS.length;

export function getCampaignLevel(id: number): CampaignLevel {
  const level = CAMPAIGN_LEVELS.find((l) => l.id === id);
  if (!level) {
    throw new Error(`Unknown campaign level ${id}`);
  }
  return level;
}

export function nextCampaignLevelId(id: number): number | null {
  return id < CAMPAIGN_LEVEL_COUNT ? id + 1 : null;
}

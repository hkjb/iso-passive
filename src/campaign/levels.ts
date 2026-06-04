export type CampaignLevel = {
  id: number;
  name: string;
  seed: number;
  blurb: string;
};

/** Ten hand-picked seeds — difficulty rises with raid scaling on each map. */
export const CAMPAIGN_LEVELS: readonly CampaignLevel[] = [
  { id: 1, name: 'First Glen', seed: 4242, blurb: 'A gentle heartland to learn the ropes.' },
  { id: 2, name: 'East Road', seed: 99, blurb: 'Invaders probe from the sunrise marches.' },
  { id: 3, name: 'River Ford', seed: 2026, blurb: 'Hold the crossing before the flood.' },
  { id: 4, name: 'Old Barrow', seed: 1337, blurb: 'Grave-quiet fields, loud when raided.' },
  { id: 5, name: 'Iron Pass', seed: 7777, blurb: 'A narrow vale — every tower counts.' },
  { id: 6, name: 'Piety Coast', seed: 31415, blurb: 'Salt wind and long invasion fronts.' },
  { id: 7, name: 'Twin Fens', seed: 55055, blurb: 'Marsh roads and skirmish swarms.' },
  { id: 8, name: 'High Crown', seed: 9001, blurb: 'Steep ground, swift major assaults.' },
  { id: 9, name: 'Last Hearth', seed: 42, blurb: 'Scarce wood, precious walls.' },
  { id: 10, name: 'Final Gate', seed: 8675, blurb: 'Survive the war host at the border.' },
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

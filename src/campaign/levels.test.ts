import { describe, expect, it } from 'vitest';
import { generateWorld } from '@/systems/procgen';
import {
  CAMPAIGN_LEVELS,
  CAMPAIGN_LEVEL_COUNT,
  getCampaignLevel,
  nextCampaignLevelId,
} from './levels';

describe('campaign levels', () => {
  it('defines ten unique seeds', () => {
    expect(CAMPAIGN_LEVEL_COUNT).toBe(10);
    const seeds = CAMPAIGN_LEVELS.map((l) => l.seed);
    expect(new Set(seeds).size).toBe(10);
  });

  it('chains level ids for victory flow', () => {
    expect(nextCampaignLevelId(1)).toBe(2);
    expect(nextCampaignLevelId(10)).toBeNull();
    expect(getCampaignLevel(5).seed).toBe(7777);
  });

  it('generates a valid world for every campaign seed', () => {
    for (const level of CAMPAIGN_LEVELS) {
      const world = generateWorld(level.seed);
      expect(world.invasionFronts.length).toBeGreaterThan(0);
      expect(world.castleTile).toBeDefined();
    }
  });
});

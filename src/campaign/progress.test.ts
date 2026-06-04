// @vitest-environment happy-dom

import { beforeEach, describe, expect, it } from 'vitest';
import {
  completeCampaignLevel,
  isCampaignLevelCompleted,
  isCampaignLevelUnlocked,
  loadCampaignProgress,
  resetCampaignProgress,
} from './progress';

describe('campaign progress', () => {
  beforeEach(() => {
    resetCampaignProgress();
  });

  it('starts with only level 1 unlocked', () => {
    const p = loadCampaignProgress();
    expect(p.unlockedThrough).toBe(1);
    expect(isCampaignLevelUnlocked(1, p)).toBe(true);
    expect(isCampaignLevelUnlocked(2, p)).toBe(false);
  });

  it('unlocks the next level after completion', () => {
    completeCampaignLevel(1);
    const p = loadCampaignProgress();
    expect(p.unlockedThrough).toBe(2);
    expect(isCampaignLevelCompleted(1, p)).toBe(true);
    expect(isCampaignLevelUnlocked(2, p)).toBe(true);
  });

  it('does not shrink unlock progress', () => {
    completeCampaignLevel(3);
    completeCampaignLevel(1);
    expect(loadCampaignProgress().unlockedThrough).toBe(4);
  });
});

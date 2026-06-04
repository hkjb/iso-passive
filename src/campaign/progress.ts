import { CAMPAIGN_LEVEL_COUNT } from './levels';

const STORAGE_KEY = 'passive-campaign-v1';

export type CampaignProgress = {
  /** Highest level the player may start (1–10). */
  unlockedThrough: number;
};

export function defaultProgress(): CampaignProgress {
  return { unlockedThrough: 1 };
}

export function loadCampaignProgress(): CampaignProgress {
  if (typeof localStorage === 'undefined') {
    return defaultProgress();
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultProgress();
    const parsed = JSON.parse(raw) as Partial<CampaignProgress>;
    const unlocked = Math.floor(Number(parsed.unlockedThrough) || 1);
    return {
      unlockedThrough: Math.min(
        CAMPAIGN_LEVEL_COUNT,
        Math.max(1, unlocked)
      ),
    };
  } catch {
    return defaultProgress();
  }
}

export function saveCampaignProgress(progress: CampaignProgress): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
}

export function isCampaignLevelUnlocked(
  levelId: number,
  progress = loadCampaignProgress()
): boolean {
  return levelId >= 1 && levelId <= progress.unlockedThrough;
}

/** Levels strictly before the unlock frontier are cleared. */
export function isCampaignLevelCompleted(
  levelId: number,
  progress = loadCampaignProgress()
): boolean {
  return levelId < progress.unlockedThrough;
}

/** Mark a level beaten and unlock the next. */
export function completeCampaignLevel(levelId: number): CampaignProgress {
  const cur = loadCampaignProgress();
  const nextUnlock = Math.min(CAMPAIGN_LEVEL_COUNT, levelId + 1);
  const progress: CampaignProgress = {
    unlockedThrough: Math.max(cur.unlockedThrough, nextUnlock),
  };
  saveCampaignProgress(progress);
  return progress;
}

export function resetCampaignProgress(): CampaignProgress {
  const progress = defaultProgress();
  saveCampaignProgress(progress);
  return progress;
}

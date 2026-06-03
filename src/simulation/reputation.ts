/** Visible reputation derived from raid outcomes. */

export interface RaidMetrics {
  killSpeed: number; // kills per second during raid
  buildingsDamaged: number;
  casualties: number;
  enemyKills: number;
}

export interface ReputationState {
  value: number; // 0–100, shown to player
  lastRaidName: string | null;
}

export function createReputation(): ReputationState {
  return { value: 38, lastRaidName: null };
}

export function updateReputationFromRaid(
  rep: ReputationState,
  metrics: RaidMetrics,
  raidName: string
): void {
  rep.lastRaidName = raidName;
  let delta = 0;
  delta += metrics.enemyKills * 2;
  delta += metrics.killSpeed * 5;
  delta -= metrics.buildingsDamaged * 6;
  delta -= metrics.casualties * 10;
  rep.value = Math.max(0, Math.min(100, rep.value + delta));
}

/** Reputation floor that keeps at least one hero slot. */
export const REPUTATION_RECOVERY_FLOOR = 30;

/**
 * Between raids, reputation drifts back up toward a floor so a single bad raid
 * can't permanently strip your last hero. Higher tiers (50/70) still require
 * winning raids — recovery only protects the bottom rung.
 */
export function tickReputationRecovery(
  rep: ReputationState,
  deltaMs: number,
  floor = REPUTATION_RECOVERY_FLOOR,
  ratePerSec = 0.5
): void {
  if (rep.value >= floor) return;
  rep.value = Math.min(floor, rep.value + ratePerSec * (deltaMs / 1000));
}

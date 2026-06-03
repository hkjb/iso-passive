import type { ReputationState } from './reputation';

/** Active hero slots unlocked by reputation (prestige). */
export function prestigeSlotsFromReputation(rep: ReputationState): number {
  if (rep.value >= 70) return 3;
  if (rep.value >= 50) return 2;
  if (rep.value >= 30) return 1;
  return 0;
}

export function prestigeLabel(slots: number): string {
  if (slots >= 3) return 'Renowned';
  if (slots >= 2) return 'Respected';
  if (slots >= 1) return 'Known';
  return 'Unknown';
}

export function nextPrestigeThreshold(slots: number): number | null {
  if (slots < 1) return 30;
  if (slots < 2) return 50;
  if (slots < 3) return 70;
  return null;
}

export function nextPrestigeTierName(slots: number): string | null {
  if (slots < 1) return 'Known';
  if (slots < 2) return 'Respected';
  if (slots < 3) return 'Renowned';
  return null;
}

/** Two-line reputation tier block for the status panel. */
export function reputationTierLines(rep: ReputationState): {
  line1: string;
  line2: string;
} {
  const slots = prestigeSlotsFromReputation(rep);
  const tier = prestigeLabel(slots);
  const next = nextPrestigeThreshold(slots);
  const nextName = nextPrestigeTierName(slots);
  if (!next || !nextName) {
    return { line1: `★ ${tier}`, line2: 'Hero slots maxed' };
  }
  return {
    line1: `★ ${tier} → ${nextName}`,
    line2: `${Math.round(rep.value)} / ${next} rep`,
  };
}

/** @deprecated Use reputationTierLines — kept for callers migrating. */
export function reputationTierHud(rep: ReputationState): string {
  const { line1, line2 } = reputationTierLines(rep);
  return `${line1}\n${line2}`;
}

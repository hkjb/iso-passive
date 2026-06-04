import type { SimUpdatePayload } from '@/events/gameEvents';

export type RaidBannerSeverity = 'info' | 'warn' | 'danger';

export interface RaidBannerView {
  text: string;
  severity: RaidBannerSeverity;
  /** Stay visible until raid phase ends (no auto-dismiss timer). */
  persistWhileRaid: boolean;
}

/** Stable id for a raid HUD phase — used to honor user dismiss until the phase changes. */
export function raidBannerKey(data: Pick<
  SimUpdatePayload,
  'raidTelegraphing' | 'raidActive' | 'raidName' | 'raidIsMajor'
>): string | null {
  const name = data.raidName ?? 'Raid';
  if (data.raidTelegraphing && !data.raidActive) {
    return `telegraph:${name}`;
  }
  if (data.raidActive) {
    return `active:${name}:${data.raidIsMajor ? 'major' : 'skirmish'}`;
  }
  return null;
}

export function buildRaidBannerView(
  data: Pick<
    SimUpdatePayload,
    | 'raidTelegraphing'
    | 'raidActive'
    | 'raidName'
    | 'raidFront'
    | 'raidIsMajor'
    | 'enemyCount'
  >
): RaidBannerView | null {
  if (data.raidTelegraphing && !data.raidActive) {
    return {
      text: `⚠ ${data.raidName ?? 'Raid'} — major assault · ${data.raidFront ?? '?'}`,
      severity: 'warn',
      persistWhileRaid: false,
    };
  }
  if (data.raidActive) {
    const kind = data.raidIsMajor ? 'MAJOR' : 'Skirmish';
    return {
      text: `⚔ ${data.raidName ?? 'Raid'} — ${kind} · ${data.enemyCount} foes · ${data.raidFront ?? '?'}`,
      severity: 'danger',
      persistWhileRaid: true,
    };
  }
  return null;
}

/** Remembers which raid phases the player dismissed so sim polling does not reopen them. */
export class RaidBannerController {
  private suppressedKeys = new Set<string>();
  private visibleKey: string | null = null;

  getVisibleKey(): string | null {
    return this.visibleKey;
  }

  dismiss(key: string | null): void {
    if (key) this.suppressedKeys.add(key);
    this.visibleKey = null;
  }

  /**
   * Returns banner content when it should be shown, or null to hide.
   * Clears suppressions when returning to peace so the next raid can notify.
   */
  resolve(
    data: Pick<
      SimUpdatePayload,
      | 'raidTelegraphing'
      | 'raidActive'
      | 'raidName'
      | 'raidFront'
      | 'raidIsMajor'
      | 'enemyCount'
    >
  ): RaidBannerView | null {
    const key = raidBannerKey(data);
    if (!key) {
      this.suppressedKeys.clear();
      this.visibleKey = null;
      return null;
    }
    if (this.suppressedKeys.has(key)) {
      this.visibleKey = null;
      return null;
    }
    this.visibleKey = key;
    return buildRaidBannerView(data);
  }

  /** Immediate telegraph from event (before next sim tick). */
  resolveTelegraph(payload: {
    name: string;
    front: string;
    ms: number;
  }): RaidBannerView | null {
    const key = `telegraph:${payload.name}`;
    if (this.suppressedKeys.has(key)) return null;
    this.visibleKey = key;
    return {
      text: `Assault in ${Math.ceil(payload.ms / 1000)}s — ${payload.name} from ${payload.front}`,
      severity: 'warn',
      persistWhileRaid: false,
    };
  }
}

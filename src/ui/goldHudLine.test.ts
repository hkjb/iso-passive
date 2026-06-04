import { describe, expect, it } from 'vitest';
import { formatGoldHudSubline } from './goldHudLine';
import type { SimUpdatePayload } from '@/events/gameEvents';

function basePayload(overrides: Partial<SimUpdatePayload> = {}): SimUpdatePayload {
  return {
    resources: { gold: 10, population: 5, populationCapacity: 10 },
    tax: { active: false, target: null, progress: 0 },
    reputation: { value: 0, tier: 'unknown' },
    morale: { value: 50, label: 'Steady', economyMult: 1, flagDelayMs: 0 },
    memorials: [],
    npcs: [],
    buildings: [],
    raidActive: false,
    raidTelegraphing: false,
    raidName: null,
    raidFront: null,
    raidIsMajor: false,
    enemyCount: 0,
    peaceProgress: { skirmishes: 0, untilMajor: 3 },
    growthHint: null,
    placementMode: 'none',
    invasionFronts: [],
    prestigeSlots: 1,
    fieldableSlots: 1,
    dormantHeroes: 0,
    nextPrestige: 30,
    marketDiscount: 0,
    towerCost: 25,
    guildBuildCost: 55,
    selectedBuilding: null,
    selectedTower: null,
    selectedTile: null,
    selectedTileInfo: null,
    selectedUnit: null,
    autopilotEnabled: false,
    gameOver: false,
    campaign: null,
    worldSeed: 1,
    zoomLevel: 0.38,
    poisFound: 0,
    poisTotal: 7,
    debugLine: '',
    goldIncomePerSec: 0.5,
    goldNetPerSec: 0,
    houseCount: 1,
    simMinute: 0,
    ...overrides,
  } as SimUpdatePayload;
}

describe('formatGoldHudSubline', () => {
  it('shows estimated per-minute income when net is near zero', () => {
    const line = formatGoldHudSubline(
      basePayload({ goldNetPerSec: 0.02, goldIncomePerSec: 0.5 })
    );
    expect(line).toContain('+30.0g/min est');
    expect(line).toContain('Pop 5/10');
    expect(line).not.toContain('+0.0g/sec');
  });

  it('shows signed net per second when change is meaningful', () => {
    const line = formatGoldHudSubline(
      basePayload({ goldNetPerSec: -0.4, goldIncomePerSec: 0.2 })
    );
    expect(line).toContain('-0.4g/sec net');
  });
});

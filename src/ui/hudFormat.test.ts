import { describe, expect, it } from 'vitest';
import { formatEventLogBlock, buildHudEventLines } from './hudFormat';
import type { SimUpdatePayload } from '@/events/gameEvents';

function basePayload(overrides: Partial<SimUpdatePayload> = {}): SimUpdatePayload {
  return {
    resources: { gold: 10, population: 5, populationCapacity: 10 },
    tax: { active: false, target: null, progress: 0 },
    reputation: { value: 0, lastRaidName: null },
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
    growthHint: 'Tax collector visits the market district weekly',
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
    goldIncomePerSec: 0,
    goldNetPerSec: 0,
    houseCount: 1,
    simMinute: 1,
    ...overrides,
  } as SimUpdatePayload;
}

describe('formatEventLogBlock', () => {
  it('truncates at word boundaries with an ellipsis', () => {
    const lines = buildHudEventLines(basePayload());
    const block = formatEventLogBlock(lines, 1);
    for (const line of block.split('\n')) {
      expect(line.endsWith('…') || !line.includes('…')).toBe(true);
      expect(line).not.toMatch(/…\w/);
    }
  });
});

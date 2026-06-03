import { describe, expect, it } from 'vitest';
import { createBuilding } from '@/entities/Building';
import { createTower } from '@/entities/Tower';
import { manhattan } from '@/simulation/tax';
import type { TerrainType } from '@/world/terrain';
import {
  invasionHighwayTiles,
  pickGuildHallSite,
  pickGuildHallType,
  planAutopilotSpend,
  pickTowerSite,
} from './autopilot';

function mockMap(
  buildable: (x: number, y: number) => boolean,
  fronts: ('north' | 'south')[] = ['north'],
  terrain: (x: number, y: number) => TerrainType = () => 'grass'
) {
  return {
    canBuildAt: buildable,
    getTerrainAt: (x: number, y: number) => terrain(x, y),
    getInvasionFronts: () => fronts,
    getFrontSpawnTiles: (f: 'north' | 'south') =>
      f === 'north' ? [{ x: 20, y: 5 }] : [{ x: 20, y: 40 }],
  };
}

describe('autopilot placement', () => {
  it('picks a tower site away from castle on buildable tiles', () => {
    const castle = createBuilding('castle', 24, 24);
    const ctx = {
      map: mockMap((x, y) => x > 2 && y > 2),
      buildings: [castle],
      towers: [] as ReturnType<typeof createTower>[],
      castleTile: { x: 24, y: 24 },
    };
    const site = pickTowerSite(ctx);
    expect(site).not.toBeNull();
    expect(manhattan(site!.x, site!.y, 24, 24)).toBeGreaterThanOrEqual(3);
  });

  it('balances guild hall types', () => {
    const buildings = [
      createBuilding('castle', 24, 24),
      createBuilding('guild_ranger', 26, 24),
      createBuilding('guild_ranger', 28, 24),
    ];
    expect(pickGuildHallType(buildings)).toBe('guild_warrior');
  });

  it('builds a tower before any guild hall', () => {
    const castle = createBuilding('castle', 24, 24);
    const ctx = {
      map: mockMap(() => true),
      buildings: [castle],
      towers: [] as ReturnType<typeof createTower>[],
      castleTile: { x: 24, y: 24 },
    };
    expect(planAutopilotSpend(ctx, 200)?.action).toBe('tower');
    expect(planAutopilotSpend(ctx, 10)).toBeNull();
  });

  it('recruits a combat hall once a tower covers the town and housing exists', () => {
    const castle = createBuilding('castle', 24, 24);
    const ctx = {
      map: mockMap(() => true),
      buildings: [castle, createBuilding('house', 26, 24)],
      towers: [createTower(20, 20)],
      castleTile: { x: 24, y: 24 },
    };
    const plan = planAutopilotSpend(ctx, 200);
    expect(plan?.action).toBe('guild');
    expect(plan?.hallType).toBe('guild_warrior');
  });

  it('does not spam towers before any homes exist', () => {
    const castle = createBuilding('castle', 24, 24);
    const ctx = {
      map: mockMap(() => true),
      buildings: [castle],
      towers: [createTower(20, 20), createTower(22, 20)],
      castleTile: { x: 24, y: 24 },
    };
    expect(planAutopilotSpend(ctx, 200)).toBeNull();
  });

  it('keeps towers ahead of halls for lane coverage', () => {
    const castle = createBuilding('castle', 24, 24);
    const ctx = {
      map: mockMap(() => true),
      buildings: [castle, createBuilding('guild_warrior', 26, 24)],
      towers: [createTower(20, 20)],
      castleTile: { x: 24, y: 24 },
    };
    expect(planAutopilotSpend(ctx, 200)?.action).toBe('tower');
  });

  it('finds guild hall site near castle', () => {
    const castle = createBuilding('castle', 24, 24);
    const ctx = {
      map: mockMap(() => true),
      buildings: [castle],
      towers: [],
      castleTile: { x: 24, y: 24 },
    };
    const site = pickGuildHallSite(ctx, 'guild_warrior');
    expect(site).not.toBeNull();
    const d =
      Math.abs(site!.x - 24) + Math.abs(site!.y - 24);
    expect(d).toBeGreaterThanOrEqual(2);
    expect(d).toBeLessThanOrEqual(10);
  });

  it('prefers invasion highway road for towers over off-road grass', () => {
    const castle = createBuilding('castle', 24, 24);
    const roadKeys = new Set<string>();
    for (let y = 5; y <= 24; y++) roadKeys.add(`20,${y}`);
    for (let x = 20; x <= 24; x++) roadKeys.add(`${x},24`);
    const terrain = (x: number, y: number): TerrainType =>
      roadKeys.has(`${x},${y}`) ? 'road' : 'grass';
    const ctx = {
      map: mockMap((x, y) => x >= 2 && y >= 2, ['north'], terrain),
      buildings: [castle],
      towers: [] as ReturnType<typeof createTower>[],
      castleTile: { x: 24, y: 24 },
    };
    const highways = invasionHighwayTiles(ctx);
    expect(highways.length).toBeGreaterThan(0);

    const site = pickTowerSite(ctx);
    expect(site).not.toBeNull();
    expect(roadKeys.has(`${site!.x},${site!.y}`)).toBe(true);
    expect(manhattan(site!.x, site!.y, 24, 24)).toBeGreaterThanOrEqual(4);
  });
});

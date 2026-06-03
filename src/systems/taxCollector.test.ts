import { describe, expect, it } from 'vitest';
import { createBuilding } from '@/entities/Building';
import { createResources } from '@/simulation/resources';
import { findTilePath } from '@/utils/pathfinding';
import {
  approachTileForBuilding,
  gateTileNearCastle,
} from './taxCollectorPath';
import { TaxCollectorLogic } from './taxCollectorLogic';

function mockMap(walkable: (x: number, y: number) => boolean) {
  return {
    isWalkable: walkable,
    getTerrainAt: () => 'grass' as const,
  };
}

describe('taxCollector path targets', () => {
  it('gate tile is walkable and beside the castle, not on the castle', () => {
    const castle = { x: 24, y: 24 };
    const tiles = new Set(['24,24']);
    const map = mockMap(() => true);

    const gate = gateTileNearCastle(map, tiles, castle);
    const gateKey = `${Math.floor(gate.x)},${Math.floor(gate.y)}`;
    expect(gateKey).not.toBe('24,24');
    expect(tiles.has(gateKey)).toBe(false);
  });

  it('approach tile is adjacent to farm, not on the farm tile', () => {
    const farm = createBuilding('farm', 26, 24);
    const tiles = new Set(['24,24', '26,24']);
    const map = mockMap(() => true);

    const spot = approachTileForBuilding(map, tiles, farm, 24.5, 25.5);
    expect(spot).not.toBeNull();
    const sx = Math.floor(spot!.x);
    const sy = Math.floor(spot!.y);
    expect(`${sx},${sy}`).not.toBe('26,24');
    expect(Math.max(Math.abs(sx - farm.tileX), Math.abs(sy - farm.tileY))).toBe(
      1
    );
  });

  it('logic walks from gate on tax trip', () => {
    const castle = createBuilding('castle', 24, 24);
    const farm = createBuilding('farm', 26, 24);
    const buildings = [castle, farm];
    const map = mockMap(() => true);
    const logic = new TaxCollectorLogic(map, { x: 24, y: 24 }, buildings);
    for (let i = 0; i < 40; i++) {
      logic.update(200, buildings, { x: 24, y: 24 }, createResources());
      if (logic.getStatus().state === 'to_target') {
        const sx = logic.tileX;
        const sy = logic.tileY;
        for (let j = 0; j < 8; j++) {
          logic.update(120, buildings, { x: 24, y: 24 }, createResources());
        }
        expect(Math.hypot(logic.tileX - sx, logic.tileY - sy)).toBeGreaterThan(
          0.15
        );
        return;
      }
    }
    expect.fail('expected tax trip');
  });

  it('BFS reaches farm approach from typical castle home', () => {
    const buildingTiles = new Set(['24,24', '26,24']);
    const canWalk = (x: number, y: number) =>
      !buildingTiles.has(`${x},${y}`);
    const path = findTilePath(24, 25, 25, 24, canWalk);
    expect(path.length).toBeGreaterThan(0);
  });
});

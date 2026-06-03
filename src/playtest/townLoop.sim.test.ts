import { describe, expect, it } from 'vitest';
import { createBuilding } from '@/entities/Building';
import { createResources } from '@/simulation/resources';
import { TaxCollectorLogic } from '@/systems/taxCollectorLogic';
import { gateTileNearCastle } from '@/systems/taxCollectorPath';
import { prestigeSlotsFromReputation } from '@/simulation/prestige';
import { createReputation, updateReputationFromRaid } from '@/simulation/reputation';
import { taxGoldForBuilding } from '@/simulation/tax';

function openMap(walkable = true) {
  return {
    isWalkable: () => walkable,
    getTerrainAt: () => 'grass' as const,
  };
}

function starterTown() {
  const castle = createBuilding('castle', 24, 24);
  const farm = createBuilding('farm', 26, 24);
  const house = createBuilding('house', 24, 26);
  return { castle, buildings: [castle, farm, house] };
}

/**
 * Headless playtest: ~5 min of sim time at 60fps steps.
 * Run with: npm run playtest
 */
describe('town loop playtest (headless)', () => {
  it('tax collector completes a full round trip and earns gold', () => {
    const { castle, buildings } = starterTown();
    const resources = createResources();
    const startGold = resources.gold;
    const logic = new TaxCollectorLogic(openMap(), {
      x: castle.tileX,
      y: castle.tileY,
    }, buildings);

    const castleTile = { x: castle.tileX, y: castle.tileY };
    const statesSeen = new Set<string>();
    let stuckMs = 0;
    let lastState = logic.getStatus().state;

    for (let frame = 0; frame < 6000; frame++) {
      logic.update(16, buildings, castleTile, resources);
      const status = logic.getStatus();
      statesSeen.add(status.state);

      if (status.state === lastState) {
        stuckMs += 16;
      } else {
        stuckMs = 0;
        lastState = status.state;
      }
      expect(stuckMs).toBeLessThan(15_000);

      if (logic.totalCollected >= 2) break;
    }

    expect(statesSeen.has('to_target')).toBe(true);
    expect(statesSeen.has('collecting')).toBe(true);
    expect(statesSeen.has('idle_castle')).toBe(true);
    expect(logic.totalCollected).toBeGreaterThanOrEqual(1);
    expect(resources.gold).toBeGreaterThan(startGold);
  });

  it('tax collector hides at gate when idle', () => {
    const { castle, buildings } = starterTown();
    const logic = new TaxCollectorLogic(openMap(), {
      x: castle.tileX,
      y: castle.tileY,
    }, buildings);

    expect(logic.getStatus().hiddenInCastle).toBe(true);
    const gate = gateTileNearCastle(openMap(), new Set(buildings.map((b) => `${b.tileX},${b.tileY}`)), {
      x: castle.tileX,
      y: castle.tileY,
    });
    expect(Math.hypot(logic.tileX - gate.x, logic.tileY - gate.y)).toBeLessThan(0.1);
  });

  it('tax collector leaves gate before pathing', () => {
    const { castle, buildings } = starterTown();
    const logic = new TaxCollectorLogic(openMap(), {
      x: castle.tileX,
      y: castle.tileY,
    }, buildings);

    const castleTile = { x: castle.tileX, y: castle.tileY };
    const resources = createResources();
    for (let i = 0; i < 200; i++) {
      logic.update(100, buildings, castleTile, resources);
      if (logic.getStatus().state === 'to_target') {
        const sx = logic.tileX;
        const sy = logic.tileY;
        for (let j = 0; j < 10; j++) {
          logic.update(120, buildings, castleTile, resources);
        }
        expect(Math.hypot(logic.tileX - sx, logic.tileY - sy)).toBeGreaterThan(
          0.15
        );
        return;
      }
    }
    expect.fail('never left castle on tax run');
  });

  it('shelters during raid then resumes', () => {
    const { castle, buildings } = starterTown();
    const resources = createResources();
    const logic = new TaxCollectorLogic(openMap(), {
      x: castle.tileX,
      y: castle.tileY,
    }, buildings);
    const castleTile = { x: castle.tileX, y: castle.tileY };

    logic.setRaidActive(true, castleTile);
    logic.update(16, buildings, castleTile, resources);
    expect(logic.getStatus().state).toBe('sheltering');
    expect(logic.getStatus().hiddenInCastle).toBe(true);

    logic.setRaidActive(false, castleTile);
    for (let i = 0; i < 800; i++) {
      logic.update(16, buildings, castleTile, resources);
    }
    expect([
      'return_castle',
      'idle_castle',
      'to_target',
      'collecting',
      'wandering',
    ]).toContain(logic.getStatus().state);
  });

  it('prestige and tax income sustain early build order', () => {
    const resources = createResources();
    const rep = createReputation();
    resources.gold -= 55;
    let trips = 0;
    while (resources.gold < 25 && trips < 25) {
      resources.gold += taxGoldForBuilding('farm');
      trips++;
    }
    updateReputationFromRaid(
      rep,
      { enemyKills: 3, killSpeed: 0.4, buildingsDamaged: 0, casualties: 0 },
      'Bandit Clash'
    );
    expect(prestigeSlotsFromReputation(rep)).toBeGreaterThanOrEqual(1);
    expect(trips).toBeLessThan(20);
    expect(resources.gold).toBeGreaterThanOrEqual(25);
  });
});

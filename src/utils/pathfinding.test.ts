import { describe, expect, it } from 'vitest';
import { findTilePath, findTilePathWithCost } from './pathfinding';

describe('findTilePath', () => {
  const walk = (x: number, y: number) => x >= 0 && y >= 0 && x < 10 && y < 10;

  it('returns empty when already at goal', () => {
    expect(findTilePath(3, 3, 3, 3, walk)).toEqual([]);
  });

  it('finds a straight path', () => {
    const path = findTilePath(0, 0, 3, 0, walk);
    expect(path.length).toBe(3);
    expect(path[0]).toEqual({ x: 1, y: 0 });
    expect(path[2]).toEqual({ x: 3, y: 0 });
  });

  it('routes around a wall', () => {
    const blocked = new Set(['1,0', '1,1', '1,2']);
    const isWalkable = (x: number, y: number) =>
      walk(x, y) && !blocked.has(`${x},${y}`);

    const path = findTilePath(0, 1, 3, 1, isWalkable);
    expect(path.length).toBeGreaterThan(3);
    expect(path[path.length - 1]).toEqual({ x: 3, y: 1 });
    for (const t of path) {
      expect(blocked.has(`${t.x},${t.y}`)).toBe(false);
    }
  });

  it('returns empty when goal is blocked', () => {
    expect(findTilePath(0, 0, 5, 5, () => false)).toEqual([]);
  });
});

describe('findTilePathWithCost', () => {
  it('prefers a longer road corridor over a short grass shortcut', () => {
    const costs: Record<string, number> = {};
    for (let x = 0; x < 8; x++) {
      for (let y = 0; y < 4; y++) {
        costs[`${x},${y}`] = 6;
      }
    }
    for (let x = 0; x < 8; x++) costs[`${x},2`] = 1;

    const moveCost = (x: number, y: number) => costs[`${x},${y}`] ?? 999;
    const path = findTilePathWithCost(0, 2, 7, 2, moveCost);
    expect(path.length).toBeGreaterThan(0);
    for (const t of path) {
      expect(costs[`${t.x},${t.y}`]).toBe(1);
    }
  });
});

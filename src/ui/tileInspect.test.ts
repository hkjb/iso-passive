import { describe, expect, it } from 'vitest';
import { describeSelectedTile, terrainCaption } from './tileInspect';

describe('tileInspect', () => {
  it('describes grass with a hero and flag', () => {
    const info = describeSelectedTile({
      tileX: 4,
      tileY: 9,
      terrain: 'grass',
      reachable: true,
      invasionFront: null,
      flag: 'explore',
      poi: null,
      heroes: [{ name: 'Aldric', class: 'warrior' }],
      enemyCount: 0,
      taxCollectorHere: false,
    });
    expect(info.title).toBe('Grasslands');
    expect(info.detailLines.some((l) => l.includes('Explore flag'))).toBe(true);
    expect(info.detailLines.some((l) => l.includes('Aldric'))).toBe(true);
    expect(info.detailLines.at(-1)).toBe('Tile 4, 9');
  });

  it('notes unreachable build tiles', () => {
    const info = describeSelectedTile({
      tileX: 1,
      tileY: 1,
      terrain: 'grass',
      reachable: false,
      invasionFront: null,
      flag: null,
      poi: null,
      heroes: [],
      enemyCount: 0,
      taxCollectorHere: false,
    });
    expect(info.detailLines.join(' ')).toContain('Isolated');
    expect(info.detailLines.some((l) => l.includes('invasion routes'))).toBe(
      true
    );
  });

  it('formats water without build hint', () => {
    expect(terrainCaption('deep_water', false)).toContain('Open sea');
    const info = describeSelectedTile({
      tileX: 0,
      tileY: 0,
      terrain: 'deep_water',
      reachable: false,
      invasionFront: null,
      flag: null,
      poi: null,
      heroes: [],
      enemyCount: 0,
      taxCollectorHere: false,
    });
    expect(info.detailLines.some((l) => l.includes('Cannot build'))).toBe(
      true
    );
  });
});

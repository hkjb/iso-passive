import type { TerrainType } from '@/world/terrain';
import { isLandTerrain, isWalkableTerrain } from '@/world/terrain';
import type { PoiKind } from '@/world/poi';
import { POI_LABELS } from '@/world/poi';
import type { FlagType } from '@/systems/flags';

export interface SelectedTileInfo {
  title: string;
  detailLines: string[];
}

export interface TileInspectInput {
  tileX: number;
  tileY: number;
  terrain: TerrainType | null;
  reachable: boolean;
  invasionFront: string | null;
  flag: FlagType | null;
  poi: { kind: PoiKind; discovered: boolean } | null;
  heroes: { name: string; class: string }[];
  enemyCount: number;
  taxCollectorHere: boolean;
}

const TERRAIN_LABELS: Record<TerrainType, string> = {
  grass: 'Open grass',
  beach: 'Coastal sand',
  forest: 'Forest',
  hill: 'Hills',
  mountain: 'Mountains',
  water: 'Shallow water',
  deep_water: 'Open sea',
  river: 'Ghost river',
  road: 'The Cut',
  maru: 'Old maru',
  bridge: 'Ford bridge',
};

const TERRAIN_HINTS: Partial<Record<TerrainType, string>> = {
  grass: 'Unsettled ground',
  beach: 'Sandy shore',
  forest: 'Slows movement; wolves pass through',
  hill: 'Higher ground',
  mountain: 'Impassable',
  water: 'Not walkable',
  deep_water: 'Offshore — still being read below',
  river: 'Mnemonic channel — water remembers',
  road: 'Made way — Kurgali hooves prefer this',
  maru: 'Desire path — ground still knows feet',
  bridge: 'Crossing over ghost water',
};

export function terrainDisplayName(terrain: TerrainType): string {
  return TERRAIN_LABELS[terrain] ?? terrain;
}

export function terrainCaption(
  terrain: TerrainType,
  reachable: boolean
): string {
  return terrainDetailParts(terrain, reachable).join(' · ');
}

/** Terrain blurb without repeating the display name (used under the title). */
export function terrainDetailParts(
  terrain: TerrainType,
  reachable: boolean
): string[] {
  const parts: string[] = [];
  const hint = TERRAIN_HINTS[terrain];
  if (hint) parts.push(hint);
  if (isWalkableTerrain(terrain)) {
    parts.push(
      reachable
        ? 'Linked to the Cut from town'
        : 'Isolated from the Cut'
    );
  }
  return parts;
}

const FLAG_LABELS: Record<FlagType, string> = {
  explore: 'Scout flag — heroes take the route here',
  hunt: 'Hunt flag — heroes drive game from here',
};

export function describeSelectedTile(input: TileInspectInput): SelectedTileInfo {
  const { terrain } = input;
  if (!terrain) {
    return {
      title: 'Off map',
      detailLines: ['Beyond the known marches'],
    };
  }

  const detailLines: string[] = [...terrainDetailParts(terrain, input.reachable)];

  if (!isLandTerrain(terrain)) {
    detailLines.push('Cannot build here');
  } else if (!input.reachable) {
    detailLines.push('Buildings must link to the Cut');
  }

  if (input.invasionFront) {
    detailLines.push(`Kurgali march · ${input.invasionFront}`);
  }

  if (input.poi) {
    detailLines.push(
      input.poi.discovered
        ? `${POI_LABELS[input.poi.kind]} · read`
        : `${POI_LABELS[input.poi.kind]} · not yet opened`
    );
  }

  if (input.flag) {
    detailLines.push(FLAG_LABELS[input.flag]);
    if (terrain === 'river' || input.flag === 'explore') {
      detailLines.push('Ghost rivers carry scout word farther');
    }
  }

  if (input.taxCollectorHere) {
    detailLines.push('Tithe-walker is here');
  }

  for (const h of input.heroes) {
    detailLines.push(`Company: ${h.name} · ${h.class}`);
  }

  if (input.enemyCount > 0) {
    detailLines.push(
      input.enemyCount === 1
        ? '1 marcher on this tile'
        : `${input.enemyCount} marchers on this tile`
    );
  }

  detailLines.push(`Tile ${input.tileX}, ${input.tileY}`);

  return {
    title: terrainDisplayName(terrain),
    detailLines,
  };
}

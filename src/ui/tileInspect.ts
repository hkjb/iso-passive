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
  grass: 'Grasslands',
  beach: 'Beach',
  forest: 'Forest',
  hill: 'Hills',
  mountain: 'Mountains',
  water: 'Shallow water',
  deep_water: 'Deep water',
  river: 'River',
  road: 'Road',
  bridge: 'Bridge',
};

const TERRAIN_HINTS: Partial<Record<TerrainType, string>> = {
  grass: 'Open ground',
  beach: 'Sandy shore',
  forest: 'Slows movement; wolves pass through',
  hill: 'Higher ground',
  mountain: 'Impassable',
  water: 'Not walkable',
  deep_water: 'Open sea',
  river: 'Not walkable',
  road: 'Invasion highway',
  bridge: 'River crossing',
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
      reachable ? 'Connected to town routes' : 'Isolated from town routes'
    );
  }
  return parts;
}

const FLAG_LABELS: Record<FlagType, string> = {
  explore: 'Explore flag — heroes scout this tile',
  hunt: 'Hunt flag — heroes hunt here',
};

export function describeSelectedTile(input: TileInspectInput): SelectedTileInfo {
  const { terrain } = input;
  if (!terrain) {
    return {
      title: 'Off map',
      detailLines: ['Click inside the kingdom'],
    };
  }

  const detailLines: string[] = [...terrainDetailParts(terrain, input.reachable)];

  if (!isLandTerrain(terrain)) {
    detailLines.push('Cannot build here');
  } else if (!input.reachable) {
    detailLines.push('Buildings must connect to invasion routes');
  }

  if (input.invasionFront) {
    detailLines.push(`Invasion front · ${input.invasionFront}`);
  }

  if (input.poi) {
    detailLines.push(
      input.poi.discovered
        ? `${POI_LABELS[input.poi.kind]} · discovered`
        : `${POI_LABELS[input.poi.kind]} · undiscovered site`
    );
  }

  if (input.flag) {
    detailLines.push(FLAG_LABELS[input.flag]);
  }

  if (input.taxCollectorHere) {
    detailLines.push('Tax collector is here');
  }

  for (const h of input.heroes) {
    detailLines.push(`Hero: ${h.name} · ${h.class}`);
  }

  if (input.enemyCount > 0) {
    detailLines.push(
      input.enemyCount === 1
        ? '1 enemy on this tile'
        : `${input.enemyCount} enemies on this tile`
    );
  }

  detailLines.push(`Tile ${input.tileX}, ${input.tileY}`);

  return {
    title: terrainDisplayName(terrain),
    detailLines,
  };
}

import Phaser from 'phaser';
import {
  MAP_WIDTH,
  MAP_HEIGHT,
  TILE_WIDTH,
  TILE_HEIGHT,
  isoToScreen,
  screenToIso,
  inMapBounds,
} from '@/iso/coords';
import { isoDepth } from '@/iso/depth';
import {
  ELEV_STEP,
  mixColor,
  shadeColor,
  terrainElevation,
  tileRand,
} from '@/graphics/terrainVisual';
import {
  computeReachableFromEdges,
  findEdgeSpawnTiles,
  findFrontSpawnTiles,
  type RaidFront,
} from '@/utils/terrainConnectivity';
export type PlacementMode =
  | 'none'
  | 'explore'
  | 'hunt'
  | 'tower'
  | 'guild_ranger'
  | 'guild_wizard'
  | 'guild_warrior';

export function isGuildPlacementMode(
  mode: PlacementMode
): mode is 'guild_ranger' | 'guild_wizard' | 'guild_warrior' {
  return (
    mode === 'guild_ranger' ||
    mode === 'guild_wizard' ||
    mode === 'guild_warrior'
  );
}

export type { TerrainType } from '@/world/terrain';
import type { TerrainType } from '@/world/terrain';
import { isWalkableTerrain } from '@/world/terrain';

const TERRAIN_COLORS: Record<TerrainType, number> = {
  water: 0x3d6a93,
  deep_water: 0x1e3a52,
  river: 0x2a5f8a,
  bridge: 0x8b7355,
  road: 0x9a8b72,
  grass: 0x5a9355,
  forest: 0x3a6b48,
  hill: 0x8a8160,
  mountain: 0x6f6a66,
};

const TREE_TRUNK = 0x5b3b28;
const TREE_CANOPY = 0x2f6b3c;
const TREE_CANOPY_HI = 0x3f8a4e;
const ROCK_COLOR = 0x9aa0a8;
const ROCK_SHADE = 0x6b7178;
const WATER_FOAM = 0x8fc7e6;
const SHORE_SAND = 0xceb785;
const MOUNTAIN_ROCK = 0x8d8782;
const MOUNTAIN_SNOW = 0xeef2f5;
const MAX_TERRAIN_ELEV = terrainElevation('mountain');

export class MapSystem {
  private terrain: TerrainType[][] = [];
  private heights: number[][] | null = null;
  private seaLevel = 0;
  private townReachable: boolean[][] = [];
  private edgeSpawnTiles: { x: number; y: number }[] = [];
  private invasionFronts: RaidFront[] = [];
  private container: Phaser.GameObjects.Container;
  private highlight?: Phaser.GameObjects.Graphics;
  private hoverHighlight?: Phaser.GameObjects.Graphics;
  private placementPreview?: Phaser.GameObjects.Graphics;
  private raidFrontTint?: Phaser.GameObjects.Graphics;
  private selectedTile: { x: number; y: number } | null = null;
  private hoverTile: { x: number; y: number } | null = null;
  private tintPulse?: Phaser.Tweens.Tween;

  constructor(
    private scene: Phaser.Scene,
    terrain: TerrainType[][],
    townReachable?: boolean[][],
    invasionFronts?: RaidFront[],
    heights?: number[][],
    seaLevel?: number
  ) {
    this.terrain = terrain;
    this.heights = heights ?? null;
    this.seaLevel = seaLevel ?? 0;
    this.townReachable = townReachable ?? computeReachableFromEdges(terrain);
    this.invasionFronts = invasionFronts ?? [];
    this.edgeSpawnTiles = findEdgeSpawnTiles(terrain, this.townReachable);
    this.container = scene.add.container(0, 0);
    this.drawTerrain();
    this.highlight = scene.add.graphics();
    this.hoverHighlight = scene.add.graphics();
    this.placementPreview = scene.add.graphics();
    this.raidFrontTint = scene.add.graphics();
    this.container.add(this.raidFrontTint);
    this.container.add(this.hoverHighlight);
    this.container.add(this.highlight);
    this.container.add(this.placementPreview);
  }

  showRaidFrontTint(front: RaidFront, isMajor: boolean): void {
    if (!this.raidFrontTint) return;
    this.clearRaidFrontTint();

    const tiles = findFrontSpawnTiles(this.terrain, this.townReachable, front);
    const fillColor = isMajor ? 0xef476f : 0xff9f1c;
    const alpha = isMajor ? 0.42 : 0.22;

    for (const t of tiles) {
      const { x, y } = this.tileTopScreen(t.x, t.y);
      this.raidFrontTint.fillStyle(fillColor, alpha);
      this.raidFrontTint.lineStyle(2, fillColor, 0.75);
      this.drawDiamond(this.raidFrontTint, x, y, TILE_WIDTH, TILE_HEIGHT);
      this.raidFrontTint.fillPath();
      this.raidFrontTint.strokePath();
    }

    this.tintPulse?.stop();
    this.raidFrontTint.alpha = 1;
    this.tintPulse = this.scene.tweens.add({
      targets: this.raidFrontTint,
      alpha: { from: 1, to: isMajor ? 0.35 : 0.55 },
      duration: isMajor ? 420 : 320,
      yoyo: true,
      repeat: isMajor ? 5 : 3,
    });
  }

  /** Brief pulse on the invasion tile when a raid starts. */
  flashEventTile(tileX: number, tileY: number, isMajor: boolean): void {
    if (!inMapBounds(tileX, tileY)) return;
    const { x, y } = this.tileTopScreen(tileX, tileY);
    const ring = this.scene.add.graphics();
    ring.setDepth(isoDepth(tileX, tileY) + 2000);
    const color = isMajor ? 0xef476f : 0xff9f1c;
    ring.lineStyle(3, color, 1);
    ring.fillStyle(color, 0.35);
    this.drawDiamond(ring, x, y, TILE_WIDTH + 4, TILE_HEIGHT + 4);
    ring.fillPath();
    ring.strokePath();
    this.scene.tweens.add({
      targets: ring,
      alpha: { from: 1, to: 0 },
      duration: 700,
      yoyo: true,
      repeat: 2,
      onComplete: () => ring.destroy(),
    });
  }

  clearRaidFrontTint(): void {
    this.tintPulse?.stop();
    this.tintPulse = undefined;
    this.raidFrontTint?.clear();
    if (this.raidFrontTint) this.raidFrontTint.alpha = 1;
  }

  getTerrain(): TerrainType[][] {
    return this.terrain;
  }

  getTerrainAt(tileX: number, tileY: number): TerrainType | null {
    if (!inMapBounds(tileX, tileY)) return null;
    return this.terrain[tileY][tileX];
  }

  isWalkable(tileX: number, tileY: number): boolean {
    const t = this.getTerrainAt(tileX, tileY);
    return t !== null && isWalkableTerrain(t);
  }

  /** Settlement / build tiles must connect to the invasion frontier. */
  isReachable(tileX: number, tileY: number): boolean {
    if (!inMapBounds(tileX, tileY)) return false;
    return this.townReachable[tileY][tileX] && this.isWalkable(tileX, tileY);
  }

  canBuildAt(tileX: number, tileY: number): boolean {
    return this.isReachable(tileX, tileY);
  }

  getEdgeSpawnTiles(): { x: number; y: number }[] {
    return this.edgeSpawnTiles;
  }

  getInvasionFronts(): RaidFront[] {
    return this.invasionFronts;
  }

  getFrontSpawnTiles(front: RaidFront): { x: number; y: number }[] {
    return findFrontSpawnTiles(this.terrain, this.townReachable, front);
  }

  getPlacementValidity(tileX: number, tileY: number, mode: PlacementMode): 'valid' | 'blocked' | 'water' | 'out' {
    if (!inMapBounds(tileX, tileY)) return 'out';
    if (!this.isWalkable(tileX, tileY)) return 'water';
    if (
      mode === 'tower' ||
      mode === 'explore' ||
      mode === 'hunt' ||
      isGuildPlacementMode(mode)
    ) {
      return this.canBuildAt(tileX, tileY) ? 'valid' : 'blocked';
    }
    return 'valid';
  }

  showPlacementPreview(tileX: number, tileY: number, mode: PlacementMode): void {
    if (!this.placementPreview || mode === 'none') {
      this.clearPlacementPreview();
      return;
    }
    if (!inMapBounds(tileX, tileY)) {
      this.clearPlacementPreview();
      return;
    }
    const validity = this.getPlacementValidity(tileX, tileY, mode);
    const colors = {
      valid: { line: 0x06d6a0, fill: 0x06d6a0 },
      blocked: { line: 0xef476f, fill: 0xef476f },
      water: { line: 0x3d5a80, fill: 0x3d5a80 },
      out: { line: 0x495057, fill: 0x495057 },
    };
    const c = colors[validity];
    this.placementPreview.clear();
    const { x, y } = this.tileTopScreen(tileX, tileY);
    this.placementPreview.lineStyle(2, c.line, 0.9);
    this.placementPreview.fillStyle(c.fill, validity === 'valid' ? 0.28 : 0.15);
    this.drawDiamond(this.placementPreview, x, y, TILE_WIDTH, TILE_HEIGHT);
    this.placementPreview.fillPath();
    this.placementPreview.strokePath();
  }

  clearPlacementPreview(): void {
    this.placementPreview?.clear();
  }

  getSelectedTile(): { x: number; y: number } | null {
    return this.selectedTile;
  }

  setSelectedTile(
    tileX: number,
    tileY: number,
    options?: { isBuilding?: boolean }
  ): void {
    if (!inMapBounds(tileX, tileY)) return;
    this.selectedTile = { x: tileX, y: tileY };
    this.drawHighlight(tileX, tileY, options?.isBuilding ?? false);
  }

  clearSelectedTile(): void {
    this.selectedTile = null;
    this.highlight?.clear();
  }

  /** Elevation level for a tile (render-only); out-of-bounds reads as 0. */
  private elevationAt(tileX: number, tileY: number): number {
    if (!inMapBounds(tileX, tileY)) return 0;
    return terrainElevation(this.terrain[tileY][tileX]);
  }

  /** Screen center of a tile's top face, accounting for elevation. */
  private tileTopScreen(tileX: number, tileY: number): { x: number; y: number } {
    const { x, y } = isoToScreen(tileX, tileY);
    return { x, y: y - this.elevationAt(tileX, tileY) * ELEV_STEP };
  }

  /**
   * Whole map painted into one Graphics (was 2,304 separate objects): cliff
   * faces for elevation, shaded + slightly varied tops, shoreline foam, and
   * scattered trees/rocks — all in back-to-front isometric order.
   */
  private drawTerrain(): void {
    const g = this.scene.add.graphics();

    type Cell = { tx: number; ty: number; depth: number };
    const cells: Cell[] = [];
    for (let ty = 0; ty < MAP_HEIGHT; ty++) {
      for (let tx = 0; tx < MAP_WIDTH; tx++) {
        cells.push({ tx, ty, depth: isoDepth(tx, ty) });
      }
    }
    cells.sort((a, b) => a.depth - b.depth);

    const hw = TILE_WIDTH / 2;
    const hh = TILE_HEIGHT / 2;

    for (const { tx, ty } of cells) {
      const terrain = this.terrain[ty][tx];
      const base = isoToScreen(tx, ty);
      const elev = terrainElevation(terrain);
      const topY = base.y - elev * ELEV_STEP;
      const faceH = elev * ELEV_STEP;
      const baseColor = TERRAIN_COLORS[terrain];

      if (faceH > 0) {
        this.drawTileFaces(g, base.x, topY, hw, hh, faceH, baseColor);
      }
      this.drawTileTop(g, tx, ty, base.x, topY, hw, hh, terrain, baseColor);
      this.drawTileDecor(g, tx, ty, base.x, topY, terrain);
    }

    this.container.add(g);
  }

  private drawTileFaces(
    g: Phaser.GameObjects.Graphics,
    cx: number,
    topY: number,
    hw: number,
    hh: number,
    faceH: number,
    baseColor: number
  ): void {
    // Left (south-west) face — darkest.
    g.fillStyle(shadeColor(baseColor, 0.55), 1);
    g.beginPath();
    g.moveTo(cx - hw, topY);
    g.lineTo(cx, topY + hh);
    g.lineTo(cx, topY + hh + faceH);
    g.lineTo(cx - hw, topY + faceH);
    g.closePath();
    g.fillPath();

    // Right (south-east) face — mid-dark.
    g.fillStyle(shadeColor(baseColor, 0.72), 1);
    g.beginPath();
    g.moveTo(cx + hw, topY);
    g.lineTo(cx, topY + hh);
    g.lineTo(cx, topY + hh + faceH);
    g.lineTo(cx + hw, topY + faceH);
    g.closePath();
    g.fillPath();
  }

  private drawTileTop(
    g: Phaser.GameObjects.Graphics,
    tx: number,
    ty: number,
    cx: number,
    topY: number,
    hw: number,
    hh: number,
    terrain: TerrainType,
    baseColor: number
  ): void {
    const variance = 0.92 + tileRand(tx, ty, 1) * 0.16;
    let color = shadeColor(baseColor, variance);
    // Land at the waterline gets a sandy beach tint so the shore reads as a
    // natural transition instead of a hard cliff dropped into the sea.
    if (
      terrain !== 'water' &&
      terrain !== 'deep_water' &&
      terrain !== 'river' &&
      this.isShoreLand(tx, ty)
    ) {
      color = mixColor(color, SHORE_SAND, 0.45);
    }
    if (terrain === 'water') {
      color = mixColor(color, 0x5a9fc8, 0.22);
    }
    if (terrain === 'deep_water') {
      color = mixColor(color, 0x0f2233, 0.35);
    }
    if (terrain === 'river') {
      color = mixColor(color, 0x4a90c2, 0.25);
    }
    if (terrain === 'grass' && this.heights) {
      const h = this.heights[ty][tx];
      if (h < this.seaLevel + 0.13) {
        color = shadeColor(color, 0.82);
      } else if (h > this.seaLevel + 0.3) {
        color = shadeColor(color, 1.06);
      }
    }
    if (terrain === 'hill') {
      color = shadeColor(color, 0.94 + tileRand(tx, ty, 5) * 0.12);
    }
    g.fillStyle(color, 1);
    g.lineStyle(1, 0x000000, 0.12);
    this.drawDiamond(g, cx, topY, TILE_WIDTH, TILE_HEIGHT);
    g.fillPath();
    g.strokePath();

    // Sunlit top-left edge highlight for a touch of form.
    g.lineStyle(1, shadeColor(baseColor, 1.25), 0.5);
    g.beginPath();
    g.moveTo(cx - hw, topY);
    g.lineTo(cx, topY - hh);
    g.strokePath();

    if (terrain === 'water' || terrain === 'river') {
      this.drawShoreline(g, tx, ty, cx, topY, hw, hh);
    }
    if (terrain === 'road') {
      const onBorder = this.isMapBorderTile(tx, ty);
      if (onBorder) {
        g.fillStyle(0x4a3f32, 0.55);
        g.fillRect(cx - hw * 0.55, topY - 2, hw * 1.1, 5);
        g.lineStyle(2, 0x2f261c, 0.75);
        g.beginPath();
        g.moveTo(cx - hw * 0.5, topY + 1);
        g.lineTo(cx + hw * 0.5, topY + 1);
        g.strokePath();
      } else {
        g.lineStyle(2, 0x6b5d45, 0.35);
        g.beginPath();
        g.moveTo(cx - hw * 0.4, topY);
        g.lineTo(cx + hw * 0.4, topY);
        g.strokePath();
      }
    }
    if (terrain === 'bridge') {
      g.lineStyle(2, 0x5c4a32, 0.5);
      for (let i = -1; i <= 1; i++) {
        g.beginPath();
        g.moveTo(cx - hw * 0.5, topY + i * 4);
        g.lineTo(cx + hw * 0.5, topY + i * 4);
        g.strokePath();
      }
    }
  }

  private isMapBorderTile(tx: number, ty: number): boolean {
    return tx === 0 || ty === 0 || tx === MAP_WIDTH - 1 || ty === MAP_HEIGHT - 1;
  }

  /** A land tile is "shore" when any orthogonal neighbor is open water. */
  private isShoreLand(tx: number, ty: number): boolean {
    const isWater = (x: number, y: number) => {
      if (!inMapBounds(x, y)) return false;
      const t = this.terrain[y][x];
      return t === 'water' || t === 'deep_water';
    };
    return (
      isWater(tx + 1, ty) ||
      isWater(tx - 1, ty) ||
      isWater(tx, ty + 1) ||
      isWater(tx, ty - 1)
    );
  }

  private drawShoreline(
    g: Phaser.GameObjects.Graphics,
    tx: number,
    ty: number,
    cx: number,
    topY: number,
    hw: number,
    hh: number
  ): void {
    const wet = (x: number, y: number) => {
      if (!inMapBounds(x, y)) return true;
      const t = this.terrain[y][x];
      return t === 'water' || t === 'deep_water' || t === 'river';
    };
    const landN = !wet(tx, ty - 1) || !wet(tx - 1, ty);
    if (!landN) return;
    g.lineStyle(1.5, WATER_FOAM, 0.5);
    g.beginPath();
    g.moveTo(cx - hw, topY);
    g.lineTo(cx, topY - hh);
    g.lineTo(cx + hw, topY);
    g.strokePath();
  }

  private drawTileDecor(
    g: Phaser.GameObjects.Graphics,
    tx: number,
    ty: number,
    cx: number,
    topY: number,
    terrain: TerrainType
  ): void {
    if (terrain === 'forest') {
      const edge =
        this.countTerrainNeighbors(tx, ty, 'forest') < 5 ||
        this.countTerrainNeighbors(tx, ty, 'grass') > 0;
      const count = edge
        ? 1 + Math.floor(tileRand(tx, ty, 2) * 1.2)
        : 1 + Math.floor(tileRand(tx, ty, 2) * 2.5);
      for (let i = 0; i < count; i++) {
        const ox = (tileRand(tx, ty, 10 + i) - 0.5) * TILE_WIDTH * 0.5;
        const oy = (tileRand(tx, ty, 20 + i) - 0.5) * TILE_HEIGHT * 0.4;
        if (edge) this.drawSparseTree(g, cx + ox, topY + oy);
        else this.drawTree(g, cx + ox, topY + oy);
      }
    } else if (terrain === 'hill') {
      if (tileRand(tx, ty, 3) > 0.45) {
        const ox = (tileRand(tx, ty, 11) - 0.5) * TILE_WIDTH * 0.4;
        this.drawRock(g, cx + ox, topY + 2);
      }
    } else if (terrain === 'grass') {
      if (tileRand(tx, ty, 4) > 0.7) {
        g.lineStyle(1, shadeColor(TERRAIN_COLORS.grass, 0.7), 0.6);
        const ox = (tileRand(tx, ty, 12) - 0.5) * TILE_WIDTH * 0.4;
        g.beginPath();
        g.moveTo(cx + ox, topY + 2);
        g.lineTo(cx + ox, topY - 3);
        g.strokePath();
      }
    } else if (terrain === 'mountain') {
      this.drawMountainPeak(g, tx, ty, cx, topY);
    }
  }

  private drawMountainPeak(
    g: Phaser.GameObjects.Graphics,
    tx: number,
    ty: number,
    cx: number,
    topY: number
  ): void {
    const peakH = 20 + tileRand(tx, ty, 5) * 10;
    const baseY = topY + 4;
    const apexY = baseY - peakH;
    const snowY = apexY + peakH * 0.42;
    // Rock body.
    g.fillStyle(shadeColor(MOUNTAIN_ROCK, 0.7), 1);
    g.fillTriangle(cx - 11, baseY, cx + 11, baseY, cx + 2, apexY);
    g.fillStyle(MOUNTAIN_ROCK, 1);
    g.fillTriangle(cx - 11, baseY, cx + 4, baseY, cx - 2, apexY);
    // Snow cap.
    g.fillStyle(MOUNTAIN_SNOW, 1);
    g.fillTriangle(cx - 4.5, snowY, cx + 6, snowY, cx + 2, apexY);
  }

  private drawTree(g: Phaser.GameObjects.Graphics, x: number, y: number): void {
    g.fillStyle(TREE_TRUNK, 1);
    g.fillRect(x - 1, y - 3, 2, 5);
    g.fillStyle(TREE_CANOPY, 1);
    g.fillTriangle(x - 5, y - 2, x + 5, y - 2, x, y - 14);
    g.fillStyle(TREE_CANOPY_HI, 1);
    g.fillTriangle(x - 3.5, y - 5, x + 3.5, y - 5, x, y - 14);
  }

  private countTerrainNeighbors(tx: number, ty: number, type: TerrainType): number {
    let n = 0;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = tx + dx;
      const ny = ty + dy;
      if (!inMapBounds(nx, ny)) continue;
      if (this.terrain[ny][nx] === type) n++;
    }
    return n;
  }

  private drawSparseTree(g: Phaser.GameObjects.Graphics, x: number, y: number): void {
    g.fillStyle(TREE_TRUNK, 1);
    g.fillRect(x - 1, y - 2, 2, 4);
    g.fillStyle(0x4a8a58, 1);
    g.fillCircle(x, y - 5, 4);
    g.fillStyle(0x5fa06e, 0.9);
    g.fillCircle(x - 2, y - 4, 2.5);
  }

  private drawRock(g: Phaser.GameObjects.Graphics, x: number, y: number): void {
    g.fillStyle(ROCK_SHADE, 1);
    g.lineStyle(1, 0x5c636a, 0.7);
    g.beginPath();
    g.moveTo(x - 6, y + 1);
    g.lineTo(x - 2, y - 7);
    g.lineTo(x + 5, y - 4);
    g.lineTo(x + 4, y + 2);
    g.closePath();
    g.fillPath();
    g.strokePath();
    g.fillStyle(ROCK_COLOR, 1);
    g.fillTriangle(x - 4, y, x + 1, y, x - 1, y - 5);
  }

  private drawDiamond(
    g: Phaser.GameObjects.Graphics,
    cx: number,
    cy: number,
    w: number,
    h: number
  ): void {
    const hw = w / 2;
    const hh = h / 2;
    g.beginPath();
    g.moveTo(cx, cy + hh);
    g.lineTo(cx + hw, cy);
    g.lineTo(cx, cy - hh);
    g.lineTo(cx - hw, cy);
    g.closePath();
  }

  /**
   * Soft diamond drawn under whatever map element the cursor is over (building,
   * tower, hero, enemy…). Kept separate from the selection highlight so hovering
   * never disturbs the current selection.
   */
  setHoverTile(tileX: number, tileY: number): void {
    if (this.hoverTile?.x === tileX && this.hoverTile?.y === tileY) return;
    this.hoverTile = { x: tileX, y: tileY };
    if (!this.hoverHighlight) return;
    this.hoverHighlight.clear();
    if (!inMapBounds(tileX, tileY)) return;
    const { x, y } = this.tileTopScreen(tileX, tileY);
    this.hoverHighlight.lineStyle(1, 0xadb5bd, 0.65);
    this.drawDiamond(this.hoverHighlight, x, y, TILE_WIDTH, TILE_HEIGHT);
    this.hoverHighlight.strokePath();
  }

  clearHoverTile(): void {
    if (!this.hoverTile) return;
    this.hoverTile = null;
    this.hoverHighlight?.clear();
  }

  private drawHighlight(tileX: number, tileY: number, isBuilding: boolean): void {
    if (!this.highlight) return;
    this.highlight.clear();
    const { x, y } = this.tileTopScreen(tileX, tileY);
    const line = isBuilding ? 0x06d6a0 : 0xffd166;
    const fill = isBuilding ? 0x06d6a0 : 0xffd166;
    this.highlight.lineStyle(2, line, 1);
    this.highlight.fillStyle(fill, isBuilding ? 0.32 : 0.2);
    this.drawDiamond(this.highlight, x, y, TILE_WIDTH, TILE_HEIGHT);
    this.highlight.fillPath();
    this.highlight.strokePath();
  }

  /** Depth for placing sprites at tile center. */
  depthAt(tileX: number, tileY: number): number {
    return isoDepth(tileX, tileY) * 10 + 5;
  }

  /**
   * Screen position for an entity at tile coordinates, where the visual center
   * of cell (tx,ty) is the cell-center coordinate (tx+0.5, ty+0.5). Lands the
   * entity on the diamond's middle (elevation-aware) instead of its front
   * corner, so mobile units, buildings, and decals all share one anchor.
   */
  /**
   * Screen point → tile, accounting for the fact that diamonds are drawn
   * centered on `isoToScreen` and raised by elevation. We test elevation
   * levels tallest-first and accept the first whose terrain elevation matches,
   * so clicking a raised tile's top selects that tile (not the valley behind
   * it). Rounding (not flooring) is correct because the integer tile maps to
   * the diamond's center.
   */
  screenToTile(screenX: number, screenY: number): { x: number; y: number } {
    let fallback = { x: 0, y: 0 };
    for (let e = MAX_TERRAIN_ELEV; e >= 0; e--) {
      const iso = screenToIso(screenX, screenY + e * ELEV_STEP);
      const tx = Math.round(iso.x);
      const ty = Math.round(iso.y);
      if (e === 0) fallback = { x: tx, y: ty };
      if (!inMapBounds(tx, ty)) continue;
      if (terrainElevation(this.terrain[ty][tx]) === e) {
        return { x: tx, y: ty };
      }
    }
    return fallback;
  }

  worldPositionAt(tileX: number, tileY: number): { x: number; y: number } {
    const p = isoToScreen(tileX, tileY);
    const elev = this.elevationAt(Math.floor(tileX), Math.floor(tileY));
    return { x: p.x, y: p.y - TILE_HEIGHT / 2 - elev * ELEV_STEP };
  }

  getContainer(): Phaser.GameObjects.Container {
    return this.container;
  }
}

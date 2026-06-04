import Phaser from 'phaser';
import {
  createWorldLabel,
  syncContainerLabels,
} from '@/graphics/textQuality';
import type { MapSystem } from './map';
import type { WorldPoi } from '@/world/poi';
import { POI_MAP_TAGS } from '@/world/poi';

const POI_COLORS: Record<WorldPoi['kind'], number> = {
  relic: 0xffd166,
  shrine: 0xb8c0ff,
  cairn: 0xadb5bd,
};

export class PoiSystem {
  private sprites = new Map<string, Phaser.GameObjects.Container>();

  constructor(
    private scene: Phaser.Scene,
    private map: MapSystem
  ) {}

  spawnAll(pois: WorldPoi[]): void {
    this.clear();
    for (const p of pois) this.renderPoi(p);
  }

  getPois(): WorldPoi[] {
    return [...this.poiList];
  }

  private poiList: WorldPoi[] = [];

  setPois(pois: WorldPoi[]): void {
    this.poiList = pois.map((p) => ({ ...p }));
    this.spawnAll(this.poiList);
  }

  getUndiscovered(): WorldPoi[] {
    return this.poiList.filter((p) => !p.discovered);
  }

  getAt(tileX: number, tileY: number): WorldPoi | undefined {
    return this.poiList.find((p) => p.tileX === tileX && p.tileY === tileY);
  }

  discover(poiId: string): WorldPoi | undefined {
    const p = this.poiList.find((x) => x.id === poiId);
    if (!p || p.discovered) return undefined;
    p.discovered = true;
    const sprite = this.sprites.get(poiId);
    if (sprite) {
      sprite.destroy();
      this.sprites.delete(poiId);
      this.renderPoi(p);
    }
    return p;
  }

  private renderPoi(poi: WorldPoi): void {
    const pos = this.map.worldPositionAt(poi.tileX, poi.tileY);
    const container = this.scene.add.container(pos.x, pos.y);
    const discovered = poi.discovered;
    const marker = this.scene.add.graphics();
    if (discovered) {
      marker.fillStyle(POI_COLORS[poi.kind], 0.35);
      marker.fillCircle(0, -4, 9);
      marker.fillStyle(POI_COLORS[poi.kind], 0.95);
      marker.fillRect(-3, -2, 6, 10);
    } else {
      const glow = this.scene.add.graphics();
      glow.fillStyle(0xe9c46a, 0.22);
      glow.fillCircle(0, -2, 14);
      container.add(glow);
      this.scene.tweens.add({
        targets: glow,
        alpha: { from: 0.35, to: 0.85 },
        duration: 900,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      marker.fillStyle(0x5c7cfa, 0.9);
      marker.fillRect(-6, -6, 12, 12);
      marker.lineStyle(2, 0xe9c46a, 1);
      marker.strokeRect(-6, -6, 12, 12);
      marker.fillStyle(0xe9c46a, 1);
      marker.fillTriangle(0, -14, -4, -8, 4, -8);
    }
    const label = createWorldLabel(
      this.scene,
      0,
      -22,
      discovered ? POI_MAP_TAGS[poi.kind] : '?',
      {
        fontSize: '9px',
        color: discovered ? '#f8f9fa' : '#e9c46a',
        strokeThickness: discovered ? 2 : 0,
      }
    )
      .setOrigin(0.5, 1)
      .setAlpha(discovered ? 0.75 : 0.9);
    container.add([marker, label]);
    container.setAlpha(discovered ? 1 : 0.95);
    container.setDepth(this.map.depthAt(poi.tileX, poi.tileY) + 2);
    this.sprites.set(poi.id, container);
  }

  syncWorldLabels(cameraZoom: number): void {
    for (const container of this.sprites.values()) {
      syncContainerLabels(container, cameraZoom);
    }
  }

  clear(): void {
    for (const s of this.sprites.values()) s.destroy();
    this.sprites.clear();
  }
}

import Phaser from 'phaser';
import {
  createWorldLabel,
  syncContainerLabels,
} from '@/graphics/textQuality';
import type { MapSystem } from './map';
import type { Resources } from '@/simulation/resources';

export interface LootDrop {
  id: string;
  tileX: number;
  tileY: number;
  gold: number;
}

const PICKUP_RANGE = 0.45;
const LOOT_DETECT_RANGE = 10;

let lootCounter = 0;

export class LootDropSystem {
  private drops: LootDrop[] = [];
  private sprites = new Map<string, Phaser.GameObjects.Container>();

  constructor(
    private scene: Phaser.Scene,
    private map: MapSystem
  ) {}

  spawn(tileX: number, tileY: number, gold: number): void {
    const drop: LootDrop = {
      id: `loot_${++lootCounter}`,
      tileX,
      tileY,
      gold,
    };
    this.drops.push(drop);
    this.renderDrop(drop);
  }

  getDrops(): LootDrop[] {
    return this.drops;
  }

  /** Nearest loot within range for pickup AI. */
  nearestLoot(
    tileX: number,
    tileY: number,
    maxRange = LOOT_DETECT_RANGE
  ): LootDrop | null {
    let best: LootDrop | null = null;
    let bestD = maxRange;
    for (const d of this.drops) {
      const dist =
        Math.abs(d.tileX - tileX) + Math.abs(d.tileY - tileY);
      if (dist < bestD) {
        bestD = dist;
        best = d;
      }
    }
    return best;
  }

  tryPickup(tileX: number, tileY: number, resources: Resources): number {
    const drop = this.drops.find(
      (d) =>
        Math.abs(d.tileX - tileX) < PICKUP_RANGE &&
        Math.abs(d.tileY - tileY) < PICKUP_RANGE
    );
    if (!drop) return 0;
    resources.gold += drop.gold;
    const amount = drop.gold;
    this.removeDrop(drop.id);
    return amount;
  }

  syncWorldLabels(cameraZoom: number): void {
    for (const container of this.sprites.values()) {
      syncContainerLabels(container, cameraZoom);
    }
  }

  private removeDrop(id: string): void {
    this.drops = this.drops.filter((d) => d.id !== id);
    const sprite = this.sprites.get(id);
    sprite?.destroy();
    this.sprites.delete(id);
  }

  private renderDrop(drop: LootDrop): void {
    const pos = this.map.worldPositionAt(drop.tileX, drop.tileY);
    const container = this.scene.add.container(pos.x, pos.y);
    const coin = this.scene.add.circle(0, -4, 7, 0xffd166);
    coin.setStrokeStyle(2, 0xca8a04);
    const label = this.scene.add
      .text(0, -6, `${drop.gold}g`, {
        fontSize: '10px',
        color: '#1a1a2e',
        fontStyle: 'bold',
      })
      .setOrigin(0.5, 0.5);
    container.add([coin, label]);
    container.setDepth(
      this.map.depthAt(Math.floor(drop.tileX), Math.floor(drop.tileY)) + 4
    );
    this.sprites.set(drop.id, container);
    this.scene.tweens.add({
      targets: container,
      y: pos.y - 6,
      duration: 600,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }
}

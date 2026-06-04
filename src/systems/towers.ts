import Phaser from 'phaser';
import { createTower, tileDistance, TOWER_COST, type Tower } from '@/entities/Tower';
import type { MapSystem } from './map';
import type { CombatVfx } from './combatVfx';
import type { Resources } from '@/simulation/resources';
import { canAfford, spendGold } from '@/simulation/resources';
import type { NpcSystem } from './npcs';
import { addTowerArt } from '@/graphics/settlementArt';
import { createWorldLabel, syncContainerLabels } from '@/graphics/textQuality';

const TOWER_BODY = { w: 26, h: 38 };

export class TowerSystem {
  private towers: Tower[] = [];
  private sprites = new Map<string, Phaser.GameObjects.Container>();
  private combatVfx?: CombatVfx;

  constructor(
    private scene: Phaser.Scene,
    private map: MapSystem,
    private npcSystem?: NpcSystem
  ) {}

  setCombatVfx(vfx: CombatVfx): void {
    this.combatVfx = vfx;
  }

  getTowers(): Tower[] {
    return this.towers;
  }

  getEffectiveCost(baseCost: number, marketDiscount: number): number {
    return Math.max(5, Math.floor(baseCost * (1 - marketDiscount)));
  }

  tryPlace(
    resources: Resources,
    tileX: number,
    tileY: number,
    marketDiscount = 0
  ): Tower | null {
    const cost = this.getEffectiveCost(TOWER_COST, marketDiscount);
    if (!this.map.canBuildAt(tileX, tileY)) return null;
    if (!canAfford(resources, cost)) return null;
    if (this.towers.some((t) => t.tileX === tileX && t.tileY === tileY)) {
      return null;
    }
    if (!spendGold(resources, cost)) return null;

    const tower = createTower(tileX, tileY);
    this.towers.push(tower);
    this.renderTower(tower);
    this.npcSystem?.spawnTowerDefender(tower);
    return tower;
  }

  /** Returns damage dealt to target if in range and off cooldown. */
  tryFire(tower: Tower, targetTileX: number, targetTileY: number, now: number): number {
    const dist = tileDistance(tower.tileX, tower.tileY, targetTileX, targetTileY);
    if (dist > tower.range) return 0;
    if (now - tower.lastFireMs < tower.cooldownMs) return 0;
    tower.lastFireMs = now;
    this.combatVfx?.showTowerShot(
      tower.tileX,
      tower.tileY,
      targetTileX,
      targetTileY,
      tower.damage
    );
    return tower.damage;
  }

  private renderTower(tower: Tower): void {
    const pos = this.map.worldPositionAt(tower.tileX, tower.tileY);
    const container = this.scene.add.container(pos.x, pos.y);
    const { w, h } = TOWER_BODY;
    addTowerArt(this.scene, container, w, h, tower.tileX, tower.tileY);
    const label = createWorldLabel(
      this.scene,
      0,
      -h - 8,
      'Watchtower'
    ).setOrigin(0.5, 1);
    container.add(label);
    container.setDepth(this.map.depthAt(tower.tileX, tower.tileY) + 2);
    this.sprites.set(tower.id, container);
  }

  syncWorldLabels(cameraZoom: number): void {
    for (const container of this.sprites.values()) {
      syncContainerLabels(container, cameraZoom);
    }
  }
}

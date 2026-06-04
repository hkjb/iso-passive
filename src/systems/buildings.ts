import Phaser from 'phaser';
import type { Building, BuildingType } from '@/entities/Building';
import { buildingDisplayName } from '@/simulation/buildingInfo';
import {
  hallAccentColor,
  isGuildHallType,
  type GuildHallType,
} from '@/simulation/guildHalls';
import {
  addBarracksArt,
  addCastleArt,
  addFarmArt,
  addGraveyardArt,
  addHouseArt,
  addMarketArt,
  SETTLEMENT,
} from '@/graphics/settlementArt';
import { createWorldLabel, syncContainerLabels } from '@/graphics/textQuality';
import type { CombatVfx } from './combatVfx';
import type { MapSystem } from './map';

const BUILDING_COLORS: Record<BuildingType, number> = {
  castle: SETTLEMENT.stoneMid,
  house: SETTLEMENT.stoneLight,
  barracks: 0x4a4e69,
  farm: SETTLEMENT.farmGreen,
  market: 0xe9c46a,
  guild_ranger: 0x52b788,
  guild_wizard: 0x7b6cf6,
  guild_warrior: 0xc1121f,
  graveyard: 0x4a5340,
};

const BUILDING_SIZE: Record<BuildingType, { w: number; h: number }> = {
  castle: { w: 38, h: 46 },
  house: { w: 28, h: 28 },
  barracks: { w: 30, h: 32 },
  farm: { w: 28, h: 24 },
  market: { w: 32, h: 30 },
  guild_ranger: { w: 32, h: 36 },
  guild_wizard: { w: 32, h: 38 },
  guild_warrior: { w: 34, h: 38 },
  graveyard: { w: 34, h: 24 },
};

export class BuildingSystem {
  private sprites = new Map<string, Phaser.GameObjects.Container>();
  private nameTags = new Map<string, Phaser.GameObjects.Text>();
  private hpBars = new Map<string, Phaser.GameObjects.Graphics>();
  private combatVfx?: CombatVfx;
  private graveyardCount = 0;

  constructor(
    private scene: Phaser.Scene,
    private map: MapSystem
  ) {}

  setCombatVfx(vfx: CombatVfx): void {
    this.combatVfx = vfx;
  }

  spawnAll(buildings: Building[]): void {
    for (const b of buildings) {
      this.spawn(b);
    }
  }

  spawn(building: Building, animate = false): void {
    const pos = this.map.worldPositionAt(building.tileX, building.tileY);
    const container = this.scene.add.container(pos.x, pos.y);
    const { w, h } = BUILDING_SIZE[building.type];

    const tx = building.tileX;
    const ty = building.tileY;

    if (building.type === 'castle') {
      addCastleArt(this.scene, container, w, h, tx, ty);
    } else if (building.type === 'house') {
      addHouseArt(this.scene, container, w, h, tx, ty);
    } else if (building.type === 'farm') {
      addFarmArt(this.scene, container, w, h, tx, ty);
    } else if (building.type === 'graveyard') {
      addGraveyardArt(this.scene, container, w, h, this.graveyardCount);
    } else if (building.type === 'market') {
      addMarketArt(this.scene, container, w, h, tx, ty);
    } else if (building.type === 'barracks') {
      addBarracksArt(this.scene, container, w, h, tx, ty);
    } else {
      const color = BUILDING_COLORS[building.type];
      const body = this.scene.add.rectangle(0, 0, w, h, color);
      body.setStrokeStyle(SETTLEMENT.stroke, SETTLEMENT.outline);
      body.setOrigin(0.5, 1);
      container.add(body);
    }

    if (isGuildHallType(building.type)) {
      this.addGuildDecor(container, building.type, h, building.guildLevel ?? 1);
    }

    container.setDepth(this.map.depthAt(building.tileX, building.tileY) + 2);
    this.sprites.set(building.id, container);

    const tag = createWorldLabel(
      this.scene,
      0,
      -h - 8,
      buildingDisplayName(building.type)
    ).setOrigin(0.5, 1);
    container.add(tag);
    this.nameTags.set(building.id, tag);

    const hpGfx = this.scene.add.graphics();
    this.hpBars.set(building.id, hpGfx);
    this.refreshHpBar(building);

    if (animate) {
      this.playConstructionTween(container);
    }
  }

  private addGuildDecor(
    container: Phaser.GameObjects.Container,
    type: GuildHallType,
    h: number,
    level: number
  ): void {
    const accent = hallAccentColor(type);
    const banner = this.scene.add
      .rectangle(0, -h - 4, 8, 14, accent)
      .setOrigin(0.5, 1);
    container.add(banner);

    if (type === 'guild_ranger') {
      const bow = this.scene.add
        .triangle(12, -h + 6, 0, 0, 10, 5, 0, 10, 0x95d5b2)
        .setOrigin(0.5, 0.5);
      container.add(bow);
    }
    if (type === 'guild_wizard') {
      const orb = this.scene.add
        .circle(-12, -h + 8, 6, 0xe0aaff, 0.9)
        .setStrokeStyle(1, 0xffffff);
      container.add(orb);
    }
    if (type === 'guild_warrior') {
      const shield = this.scene.add
        .rectangle(12, -h + 10, 10, 14, 0x4a4e69)
        .setOrigin(0.5, 1);
      container.add(shield);
    }

    if (level > 1) {
      const star = createWorldLabel(
        this.scene,
        0,
        -h - 18,
        '★'.repeat(level),
        {
          fontSize: '10px',
          color: '#ffd166',
          strokeThickness: 0,
        }
      ).setOrigin(0.5, 0.5);
      container.add(star);
    }
  }

  refreshGuild(building: Building): void {
    const old = this.sprites.get(building.id);
    old?.destroy();
    this.sprites.delete(building.id);
    this.nameTags.delete(building.id);
    this.hpBars.get(building.id)?.destroy();
    this.hpBars.delete(building.id);
    this.spawn(building, true);
  }

  private playConstructionTween(container: Phaser.GameObjects.Container): void {
    container.setScale(0.3);
    container.setAlpha(0);
    this.scene.tweens.add({
      targets: container,
      scale: 1,
      alpha: 1,
      duration: 420,
      ease: 'Back.easeOut',
    });
  }

  damageBuilding(building: Building, amount: number): void {
    if (amount <= 0) return;
    building.hp = Math.max(0, building.hp - amount);
    this.refreshHpBar(building);
    const dealt = Math.round(amount);
    if (dealt >= 1 && building.hp < building.maxHp) {
      this.combatVfx?.showDamageNumber(
        building.tileX,
        building.tileY,
        `-${dealt}`,
        '#ef476f',
        12
      );
    }
  }

  syncHpBars(buildings: Building[]): void {
    for (const b of buildings) {
      this.refreshHpBar(b);
    }
  }

  /** Update the number of tombstones shown on the graveyard. */
  setGraveyardCount(buildings: Building[], count: number): void {
    if (count === this.graveyardCount) return;
    this.graveyardCount = count;
    const grave = buildings.find((b) => b.type === 'graveyard');
    if (!grave) return;
    this.sprites.get(grave.id)?.destroy();
    this.sprites.delete(grave.id);
    this.nameTags.delete(grave.id);
    this.hpBars.get(grave.id)?.destroy();
    this.hpBars.delete(grave.id);
    this.spawn(grave);
  }

  refreshHpBar(building: Building): void {
    const bar = this.hpBars.get(building.id);
    if (!bar) return;
    if (building.hp >= building.maxHp) {
      bar.clear();
      return;
    }
    this.combatVfx?.drawHpBar(
      bar,
      building.tileX,
      building.tileY,
      building.hp,
      building.maxHp
    );
  }

  /** Hide or de-prioritize overlapping labels at low zoom. */
  syncLabels(zoom: number, buildings: Building[]): void {
    const LABEL_ZOOM_MIN = 0.72;
    const priority: Partial<Record<BuildingType, number>> = {
      castle: 0,
      guild_ranger: 1,
      guild_wizard: 1,
      guild_warrior: 1,
      market: 2,
      barracks: 2,
      farm: 4,
      house: 4,
      graveyard: 5,
    };

    const entries = buildings
      .filter((b) => this.nameTags.has(b.id))
      .map((b) => {
        const pos = this.map.worldPositionAt(b.tileX, b.tileY);
        return {
          id: b.id,
          x: pos.x,
          y: pos.y,
          p: priority[b.type] ?? 3,
        };
      });

    const hidden = new Set<string>();
    if (zoom < LABEL_ZOOM_MIN) {
      for (const e of entries) {
        if (e.p >= 4) hidden.add(e.id);
      }
    }

    entries.sort((a, b) => a.p - b.p);
    for (let i = 0; i < entries.length; i++) {
      if (hidden.has(entries[i].id)) continue;
      for (let j = i + 1; j < entries.length; j++) {
        if (hidden.has(entries[j].id)) continue;
        const dx = entries[i].x - entries[j].x;
        const dy = entries[i].y - entries[j].y;
        if (dx * dx + dy * dy < 45 * 45) hidden.add(entries[j].id);
      }
    }

    for (const container of this.sprites.values()) {
      syncContainerLabels(container, zoom);
    }

    for (const [id, tag] of this.nameTags) {
      const hide = hidden.has(id);
      tag.setVisible(!hide);
      if (!hide) tag.setAlpha(1);
    }
  }
}

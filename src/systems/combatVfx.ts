import Phaser from 'phaser';
import type { NpcClass } from '@/entities/NPC';
import type { MapSystem } from './map';

const HERO_ATTACK_COLOR: Record<NpcClass, number> = {
  scout: 0xa8dadc,
  archer: 0x06d6a0,
  militia: 0xef476f,
  herbalist: 0xb5179e,
};

export class CombatVfx {
  constructor(
    private scene: Phaser.Scene,
    private map: MapSystem
  ) {}

  showDamageNumber(
    tileX: number,
    tileY: number,
    text: string,
    color: string,
    rise = 22
  ): void {
    const pos = this.map.worldPositionAt(tileX, tileY);
    const label = this.scene.add
      .text(pos.x, pos.y - 24, text, {
        fontSize: '13px',
        color,
        fontStyle: 'bold',
        stroke: '#1a1a2e',
        strokeThickness: 2,
      })
      .setOrigin(0.5, 1)
      .setDepth(2500);
    this.scene.tweens.add({
      targets: label,
      y: pos.y - 24 - rise,
      alpha: 0,
      duration: 650,
      ease: 'Quad.easeOut',
      onComplete: () => label.destroy(),
    });
  }

  showHeroAttack(
    fromTileX: number,
    fromTileY: number,
    toTileX: number,
    toTileY: number,
    damage: number,
    npcClass: NpcClass
  ): void {
    const from = this.map.worldPositionAt(fromTileX, fromTileY);
    const to = this.map.worldPositionAt(toTileX, toTileY);
    const color = HERO_ATTACK_COLOR[npcClass] ?? 0xffffff;

    const g = this.scene.add.graphics().setDepth(2400);
    g.lineStyle(3, color, 0.95);
    g.beginPath();
    g.moveTo(from.x, from.y - 8);
    g.lineTo(to.x, to.y - 8);
    g.strokePath();

    if (npcClass === 'archer' || npcClass === 'scout') {
      const bolt = this.scene.add
        .triangle(to.x, to.y - 10, 0, 0, 8, 4, 0, 8, color)
        .setDepth(2401);
      this.scene.tweens.add({
        targets: bolt,
        alpha: 0,
        duration: 200,
        onComplete: () => bolt.destroy(),
      });
    } else {
      const flash = this.scene.add
        .circle(to.x, to.y - 8, 10, color, 0.45)
        .setDepth(2401);
      this.scene.tweens.add({
        targets: flash,
        scale: 1.6,
        alpha: 0,
        duration: 180,
        onComplete: () => flash.destroy(),
      });
    }

    this.scene.time.delayedCall(120, () => g.destroy());
    this.showDamageNumber(toTileX, toTileY, `-${damage}`, '#ff6b6b', 16);
  }

  showTowerShot(
    towerTileX: number,
    towerTileY: number,
    targetTileX: number,
    targetTileY: number,
    damage: number
  ): void {
    const from = this.map.worldPositionAt(towerTileX, towerTileY);
    const to = this.map.worldPositionAt(targetTileX, targetTileY);

    const g = this.scene.add.graphics().setDepth(2390);
    g.lineStyle(4, 0xffd166, 1);
    g.beginPath();
    g.moveTo(from.x, from.y - 16);
    g.lineTo(to.x, to.y - 8);
    g.strokePath();

    const head = this.scene.add
      .circle(to.x, to.y - 8, 6, 0xffd166, 0.9)
      .setDepth(2391);
    this.scene.tweens.add({
      targets: head,
      scale: 2,
      alpha: 0,
      duration: 200,
      onComplete: () => head.destroy(),
    });
    this.scene.time.delayedCall(100, () => g.destroy());
    this.showDamageNumber(targetTileX, targetTileY, `-${damage}`, '#ffd166', 14);
  }

  showNpcHit(npcTileX: number, npcTileY: number, damage: number): void {
    this.showDamageNumber(
      npcTileX,
      npcTileY,
      `-${Math.ceil(damage)}`,
      '#ef476f',
      18
    );
    const pos = this.map.worldPositionAt(npcTileX, npcTileY);
    const flash = this.scene.add
      .rectangle(pos.x, pos.y - 8, 34, 34, 0xef476f, 0.35)
      .setDepth(2380);
    this.scene.tweens.add({
      targets: flash,
      alpha: 0,
      duration: 220,
      onComplete: () => flash.destroy(),
    });
  }

  drawHpBar(
    graphics: Phaser.GameObjects.Graphics,
    tileX: number,
    tileY: number,
    hp: number,
    maxHp: number
  ): void {
    const pos = this.map.worldPositionAt(tileX, tileY);
    const w = 30;
    const h = 4;
    const x = pos.x - w / 2;
    const y = pos.y - 38;
    const pct = Phaser.Math.Clamp(hp / maxHp, 0, 1);
    graphics.clear();
    graphics.fillStyle(0x1a1a2e, 0.85);
    graphics.fillRoundedRect(x, y, w, h, 2);
    const color = pct > 0.5 ? 0x06d6a0 : pct > 0.25 ? 0xe9c46a : 0xef476f;
    graphics.fillStyle(color, 1);
    graphics.fillRoundedRect(x, y, w * pct, h, 2);
    graphics.setDepth(
      this.map.depthAt(Math.floor(tileX), Math.floor(tileY)) + 7
    );
  }
}

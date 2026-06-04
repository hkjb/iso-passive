import Phaser from 'phaser';

import {
  configureWorldLabelText,
  createWorldLabel,
  floatingLabelTextStyle,
  primeWorldLabelText,
  syncContainerLabels,
} from '@/graphics/textQuality';
import type { Building } from '@/entities/Building';

import type { Resources } from '@/simulation/resources';

import type { MapSystem } from './map';

import {

  TaxCollectorLogic,

  type TaxCollectorStatus,

  type TaxState,

} from './taxCollectorLogic';



export type { TaxCollectorStatus, TaxState };

export { TaxCollectorLogic };

export {

  gateTileNearCastle,

  approachTileForBuilding,

} from './taxCollectorPath';

export class TaxCollectorSystem {

  private logic: TaxCollectorLogic;

  private sprite!: Phaser.GameObjects.Container;

  private coinBurst?: Phaser.GameObjects.Text;

  private displayX = 0;

  private displayY = 0;



  constructor(

    private scene: Phaser.Scene,

    private map: MapSystem,

    castleTile: { x: number; y: number },

    buildings: Building[] = []

  ) {

    this.logic = new TaxCollectorLogic(map, castleTile, buildings);

    this.displayX = this.logic.tileX;

    this.displayY = this.logic.tileY;

    this.logic.onCollected = (gold, tx, ty) => this.flashCollection(gold, tx, ty);

    this.renderSprite();

    this.syncSprite(true);

  }



  getStatus(): TaxCollectorStatus {

    return this.logic.getStatus();

  }

  getTilePosition(): { x: number; y: number } {
    return { x: this.displayX, y: this.displayY };
  }

  syncWorldLabels(cameraZoom: number): void {
    if (!this.sprite) return;
    syncContainerLabels(this.sprite, cameraZoom);
    if (this.coinBurst) {
      configureWorldLabelText(this.coinBurst, cameraZoom);
    }
  }



  setRaidActive(active: boolean, castleTile: { x: number; y: number }): void {

    this.logic.setRaidActive(active, castleTile);

  }



  update(

    deltaMs: number,

    buildings: Building[],

    castleTile: { x: number; y: number },

    resources: Resources

  ): void {

    this.logic.update(deltaMs, buildings, castleTile, resources);

    const status = this.logic.getStatus();

    if (status.hiddenInCastle) {

      this.displayX = this.logic.tileX;

      this.displayY = this.logic.tileY;

      if (this.sprite.visible) {

        this.sprite.setVisible(false);

        this.lastSyncKey = '';

      }

      return;

    }



    const t = 1 - Math.exp(-deltaMs / 95);

    this.displayX += (this.logic.tileX - this.displayX) * t;

    this.displayY += (this.logic.tileY - this.displayY) * t;

    this.syncSprite(true);

  }



  private renderSprite(): void {

    const pos = this.map.worldPositionAt(this.displayX, this.displayY);

    this.sprite = this.scene.add.container(pos.x, pos.y);

    const body = this.scene.add.circle(0, -8, 11, 0xffd166);

    body.setStrokeStyle(2, 0xca8a04);

    const icon = createWorldLabel(this.scene, 0, -10, '¤', {
      fontSize: '14px',
      color: '#1a1a2e',
      strokeThickness: 0,
    }).setOrigin(0.5, 0.5);

    const label = createWorldLabel(
      this.scene,
      0,
      -30,
      'Tax collector'
    ).setOrigin(0.5, 1);

    this.sprite.add([body, icon, label]);

  }



  private lastSyncKey = '';



  private syncSprite(forcePosition = false): void {

    const status = this.logic.getStatus();

    const tx = Math.floor(this.displayX);

    const ty = Math.floor(this.displayY);

    const key = `${status.state}|${tx}|${ty}`;

    if (!forcePosition && key === this.lastSyncKey) return;

    this.lastSyncKey = key;



    const pos = this.map.worldPositionAt(this.displayX, this.displayY);

    this.sprite.setPosition(pos.x, pos.y);

    this.sprite.setDepth(this.map.depthAt(tx, ty) + 12);

    this.sprite.setVisible(true);

    this.sprite.setAlpha(1);

    this.sprite.setScale(1);

  }



  private flashCollection(gold: number, tileX: number, tileY: number): void {

    this.coinBurst?.destroy();

    const pos = this.map.worldPositionAt(tileX, tileY);

    const zoom = this.scene.cameras.main.zoom;
    this.coinBurst = this.scene.add
      .text(pos.x, pos.y - 28, `+${gold}g`, floatingLabelTextStyle({
        color: '#ffd166',
        stroke: '#22223b',
      }))
      .setOrigin(0.5, 1)
      .setDepth(2000);
    primeWorldLabelText(this.coinBurst);
    configureWorldLabelText(this.coinBurst, zoom);

    this.scene.tweens.add({

      targets: this.coinBurst,

      y: pos.y - 48,

      alpha: 0,

      duration: 900,

      onComplete: () => {

        this.coinBurst?.destroy();

        this.coinBurst = undefined;

      },

    });

  }

}



import Phaser from 'phaser';
import type { MapSystem } from './map';

export type FlagType = 'explore' | 'hunt';

export interface PlacedFlag {
  id: string;
  type: FlagType;
  tileX: number;
  tileY: number;
}

let flagCounter = 0;

const FLAG_COLORS: Record<FlagType, number> = {
  explore: 0x06d6a0,
  hunt: 0xef476f,
};

export class FlagSystem {
  private flags: PlacedFlag[] = [];
  private sprites = new Map<string, Phaser.GameObjects.Container>();

  constructor(
    private scene: Phaser.Scene,
    private map: MapSystem
  ) {}

  place(type: FlagType, tileX: number, tileY: number): PlacedFlag | null {
    if (!this.map.canBuildAt(tileX, tileY)) return null;
    const flag: PlacedFlag = {
      id: `flag_${++flagCounter}`,
      type,
      tileX,
      tileY,
    };
    this.flags.push(flag);
    this.renderFlag(flag);
    return flag;
  }

  getAt(tileX: number, tileY: number): PlacedFlag | undefined {
    return this.flags.find((f) => f.tileX === tileX && f.tileY === tileY);
  }

  removeAt(tileX: number, tileY: number): PlacedFlag | null {
    const idx = this.flags.findIndex(
      (f) => f.tileX === tileX && f.tileY === tileY
    );
    if (idx < 0) return null;
    const [flag] = this.flags.splice(idx, 1);
    this.sprites.get(flag.id)?.destroy();
    this.sprites.delete(flag.id);
    return flag;
  }

  /** Relocate a flag; returns false if destination blocked or missing flag. */
  move(flagId: string, tileX: number, tileY: number): boolean {
    const flag = this.flags.find((f) => f.id === flagId);
    if (!flag || !this.map.canBuildAt(tileX, tileY)) return false;
    if (this.getAt(tileX, tileY) && this.getAt(tileX, tileY)!.id !== flagId) {
      return false;
    }
    this.sprites.get(flag.id)?.destroy();
    this.sprites.delete(flag.id);
    flag.tileX = tileX;
    flag.tileY = tileY;
    this.renderFlag(flag);
    return true;
  }

  getActiveFlags(): PlacedFlag[] {
    return this.flags.filter((f) => this.sprites.has(f.id));
  }

  getLatestOfType(type: FlagType): PlacedFlag | undefined {
    const ofType = this.flags.filter((f) => f.type === type);
    return ofType[ofType.length - 1];
  }

  private renderFlag(flag: PlacedFlag): void {
    const pos = this.map.worldPositionAt(flag.tileX + 0.5, flag.tileY + 0.5);
    const container = this.scene.add.container(pos.x, pos.y);
    const pole = this.scene.add.rectangle(0, -4, 3, 20, 0x5c4d3c).setOrigin(0.5, 1);
    const cloth = this.scene.add.triangle(
      5, -18, 0, 0, 12, 4, 0, 8,
      FLAG_COLORS[flag.type]
    );
    container.add([pole, cloth]);
    container.setDepth(this.map.depthAt(flag.tileX, flag.tileY) + 3);
    this.sprites.set(flag.id, container);
  }
}

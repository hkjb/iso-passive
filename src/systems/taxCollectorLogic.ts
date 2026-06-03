import type { Building } from '@/entities/Building';
import type { Resources } from '@/simulation/resources';
import {
  isTaxTarget,
  manhattan,
  TAX_COLLECT_RADIUS,
  taxGoldForBuilding,
} from '@/simulation/tax';
import { findTilePath, smoothTilePath } from '@/utils/pathfinding';
import { moveToward } from '@/utils/gridMovement';
import { forestSpeedMultiplier, type TerrainType } from '@/world/terrain';
import {
  approachTileForBuilding,
  gateTileNearCastle,
} from './taxCollectorPath';

export type TaxState =
  | 'idle_castle'
  | 'to_target'
  | 'collecting'
  | 'return_castle'
  | 'wandering'
  | 'sheltering';

export interface TaxCollectorMap {
  isWalkable(tileX: number, tileY: number): boolean;
  getTerrainAt(tileX: number, tileY: number): TerrainType | null;
}

export interface TaxCollectorStatus {
  state: TaxState;
  lastCollected: number;
  totalCollected: number;
  targetLabel: string | null;
  /** Hidden while waiting inside the castle gate. */
  hiddenInCastle: boolean;
}

const MOVE_SPEED = 2.15;
const IDLE_AT_CASTLE_MS = 2200;
const COLLECT_MS = 750;
const WANDER_TOTAL_MS = 9000;
const WANDER_PAUSE_MS = 900;
const WANDER_RADIUS = 5;
const WANDER_CHANCE = 0.55;
const WAYPOINT_DIST = 0.16;
const ARRIVE_DIST = 0.3;
const CORNER_SLOW_DIST = 0.55;
const STUCK_MS = 14_000;

/** Headless tax collector — stays on walkable tiles only. */
export class TaxCollectorLogic {
  tileX = 0;
  tileY = 0;
  private gateX = 0;
  private gateY = 0;
  private state: TaxState = 'idle_castle';
  private target: Building | null = null;
  private approachX = 0;
  private approachY = 0;
  private path: { x: number; y: number }[] = [];
  private pathGoalX = 0;
  private pathGoalY = 0;
  private buildingTiles = new Set<string>();
  private buildingTilesKey = '';
  private gateKey = '';
  private idleMs = 0;
  private collectMs = 0;
  private visitIndex = 0;
  private lastCollected = 0;
  totalCollected = 0;
  private raidSheltered = false;
  private travelMs = 0;
  private gateSettledMs = 0;
  private wanderMs = 0;
  private wanderPauseMs = 0;
  private hasWanderTarget = false;
  onCollected?: (gold: number, tileX: number, tileY: number) => void;

  constructor(
    private map: TaxCollectorMap,
    castleTile: { x: number; y: number },
    buildings: Building[] = []
  ) {
    this.syncBuildingTiles(buildings);
    this.refreshGate(castleTile);
    this.tileX = this.gateX;
    this.tileY = this.gateY;
  }

  getStatus(): TaxCollectorStatus {
    const state = this.raidSheltered ? 'sheltering' : this.state;
    return {
      state,
      lastCollected: this.lastCollected,
      totalCollected: this.totalCollected,
      targetLabel: this.target
        ? this.target.type.replace('guild_', '').replace('_', ' ')
        : null,
      hiddenInCastle:
        state === 'idle_castle' ||
        state === 'sheltering' ||
        (state === 'return_castle' && this.atPoint(this.gateX, this.gateY)),
    };
  }

  setRaidActive(active: boolean, castleTile: { x: number; y: number }): void {
    this.refreshGate(castleTile);
    this.raidSheltered = active;

    if (active) {
      this.target = null;
      this.state = 'sheltering';
      this.clearPath();
      this.goToGate();
      this.travelMs = 0;
    } else if (
      this.state === 'sheltering' ||
      this.state === 'to_target' ||
      this.state === 'collecting' ||
      this.state === 'wandering'
    ) {
      this.target = null;
      this.state = 'return_castle';
      this.clearPath();
      this.planPathTo(this.gateX, this.gateY);
      this.travelMs = 0;
    }
  }

  update(
    deltaMs: number,
    buildings: Building[],
    castleTile: { x: number; y: number },
    resources: Resources
  ): void {
    this.syncBuildingTiles(buildings);
    this.refreshGate(castleTile);

    if (this.raidSheltered || this.state === 'sheltering') {
      this.state = 'sheltering';
      if (!this.atPoint(this.gateX, this.gateY)) {
        this.planPathTo(this.gateX, this.gateY);
        this.followPath(deltaMs);
      } else {
        this.goToGate();
      }
      return;
    }

    switch (this.state) {
      case 'idle_castle':
        this.idleMs += deltaMs;
        if (this.idleMs >= IDLE_AT_CASTLE_MS) {
          const next = this.pickNextTarget(buildings, castleTile);
          if (next && this.startTrip(next)) {
            this.state = 'to_target';
            this.idleMs = 0;
            this.travelMs = 0;
          } else {
            this.idleMs = IDLE_AT_CASTLE_MS * 0.35;
          }
        }
        break;

      case 'to_target':
        if (!this.target || !this.isTargetValid(this.target, buildings)) {
          this.beginReturn();
          break;
        }
        this.travelMs += deltaMs;
        if (this.travelMs > STUCK_MS || !this.followPath(deltaMs)) {
          this.beginReturn();
          break;
        }
        if (this.atPoint(this.approachX, this.approachY)) {
          this.state = 'collecting';
          this.collectMs = 0;
          this.clearPath();
          this.travelMs = 0;
          this.tileX = this.approachX;
          this.tileY = this.approachY;
        }
        break;

      case 'collecting':
        this.collectMs += deltaMs;
        if (this.collectMs >= COLLECT_MS && this.target) {
          const gold = taxGoldForBuilding(this.target.type);
          resources.gold += gold;
          this.lastCollected = gold;
          this.totalCollected += gold;
          this.onCollected?.(gold, this.tileX, this.tileY);
          this.target = null;
          this.beginReturn();
        }
        break;

      case 'return_castle':
        this.travelMs += deltaMs;
        if (this.travelMs > STUCK_MS) {
          this.state = 'idle_castle';
          this.idleMs = 0;
          this.gateSettledMs = 0;
          this.goToGate();
          break;
        }
        if (!this.followPath(deltaMs)) {
          this.state = 'idle_castle';
          this.idleMs = 0;
          this.gateSettledMs = 0;
          this.goToGate();
          break;
        }
        if (this.atPoint(this.gateX, this.gateY)) {
          this.gateSettledMs += deltaMs;
          if (this.gateSettledMs >= 350) {
            this.clearPath();
            this.travelMs = 0;
            this.gateSettledMs = 0;
            this.goToGate();
            // Sometimes take a visible stroll around town before the next
            // collection, so the collector isn't just blinking out at the gate.
            if (Math.random() < WANDER_CHANCE) {
              this.state = 'wandering';
              this.wanderMs = WANDER_TOTAL_MS;
              this.wanderPauseMs = 0;
              this.hasWanderTarget = false;
            } else {
              this.state = 'idle_castle';
              this.idleMs = 0;
            }
          }
        } else {
          this.gateSettledMs = 0;
        }
        break;

      case 'wandering':
        this.updateWander(deltaMs, castleTile);
        break;
    }
  }

  /** Casual stroll around the castle so the collector stays visible/relevant. */
  private updateWander(
    deltaMs: number,
    castle: { x: number; y: number }
  ): void {
    this.wanderMs -= deltaMs;
    if (this.wanderMs <= 0) {
      this.clearPath();
      this.beginReturn();
      return;
    }

    if (this.wanderPauseMs > 0) {
      this.wanderPauseMs -= deltaMs;
      return;
    }

    if (!this.hasWanderTarget) {
      const spot = this.pickWanderPoint(castle);
      if (!spot) {
        this.wanderPauseMs = WANDER_PAUSE_MS;
        return;
      }
      this.planPathTo(spot.x + 0.5, spot.y + 0.5);
      this.hasWanderTarget = true;
    }

    if (!this.followPath(deltaMs) || this.path.length === 0) {
      this.hasWanderTarget = false;
      this.wanderPauseMs = WANDER_PAUSE_MS;
    }
  }

  private pickWanderPoint(
    castle: { x: number; y: number }
  ): { x: number; y: number } | null {
    for (let attempt = 0; attempt < 12; attempt++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 1.5 + Math.random() * WANDER_RADIUS;
      const tx = Math.round(castle.x + Math.cos(angle) * dist);
      const ty = Math.round(castle.y + Math.sin(angle) * dist);
      if (this.canWalk(tx, ty)) return { x: tx, y: ty };
    }
    return null;
  }

  private syncBuildingTiles(buildings: Building[]): void {
    const key = buildings.map((b) => `${b.tileX},${b.tileY}`).join('|');
    if (key === this.buildingTilesKey) return;
    this.buildingTilesKey = key;
    this.buildingTiles = new Set(
      buildings.map((b) => `${b.tileX},${b.tileY}`)
    );
    this.gateKey = '';
  }

  private refreshGate(castle: { x: number; y: number }): void {
    const g = gateTileNearCastle(this.map, this.buildingTiles, castle);
    const key = `${g.x},${g.y}`;
    if (key === this.gateKey) return;
    this.gateKey = key;
    this.gateX = g.x;
    this.gateY = g.y;
    if (
      (this.state === 'idle_castle' || this.state === 'sheltering') &&
      this.atPoint(this.gateX, this.gateY)
    ) {
      this.goToGate();
    }
  }

  private goToGate(): void {
    this.tileX = this.gateX;
    this.tileY = this.gateY;
  }

  private clearPath(): void {
    this.path = [];
  }

  private isTargetValid(target: Building, buildings: Building[]): boolean {
    return buildings.some((b) => b.id === target.id);
  }

  private startTrip(building: Building): boolean {
    const spot = approachTileForBuilding(
      this.map,
      this.buildingTiles,
      building,
      this.gateX,
      this.gateY,
      `${building.tileX},${building.tileY}`
    );
    if (!spot) return false;

    this.target = building;
    this.approachX = spot.x;
    this.approachY = spot.y;
    this.planPathTo(spot.x, spot.y);
    return this.path.length > 0 || this.atPoint(spot.x, spot.y);
  }

  private beginReturn(): void {
    this.target = null;
    this.planPathTo(this.gateX, this.gateY);
    this.state = 'return_castle';
    this.travelMs = 0;
  }

  private canWalk(x: number, y: number): boolean {
    if (!this.map.isWalkable(x, y)) return false;
    return !this.buildingTiles.has(`${x},${y}`);
  }

  private pickNextTarget(
    buildings: Building[],
    castle: { x: number; y: number }
  ): Building | null {
    const candidates = buildings
      .filter(
        (b) =>
          b.type !== 'castle' &&
          isTaxTarget(b.type) &&
          manhattan(b.tileX, b.tileY, castle.x, castle.y) <= TAX_COLLECT_RADIUS
      )
      .filter((b) => {
        const spot = approachTileForBuilding(
          this.map,
          this.buildingTiles,
          b,
          this.gateX,
          this.gateY,
          `${b.tileX},${b.tileY}`
        );
        return spot !== null;
      })
      .sort(
        (a, b) =>
          manhattan(a.tileX, a.tileY, castle.x, castle.y) -
          manhattan(b.tileX, b.tileY, castle.x, castle.y)
      );

    if (candidates.length === 0) return null;
    const pick = candidates[this.visitIndex % candidates.length];
    this.visitIndex++;
    return pick;
  }

  private planPathTo(goalX: number, goalY: number): void {
    const gx = Math.floor(goalX);
    const gy = Math.floor(goalY);
    if (
      gx === Math.floor(this.pathGoalX) &&
      gy === Math.floor(this.pathGoalY) &&
      this.path.length > 0
    ) {
      return;
    }

    const sx = Math.floor(this.tileX);
    const sy = Math.floor(this.tileY);
    this.pathGoalX = goalX;
    this.pathGoalY = goalY;

    const raw = findTilePath(sx, sy, gx, gy, (x, y) => this.canWalk(x, y));
    const smoothed = smoothTilePath(sx, sy, raw, (x, y) => this.canWalk(x, y));
    this.path = smoothed.map((t) => ({ x: t.x + 0.5, y: t.y + 0.5 }));
  }

  private atPoint(x: number, y: number): boolean {
    return Math.hypot(this.tileX - x, this.tileY - y) < ARRIVE_DIST;
  }

  private moveSpeedOnCurrentTile(base = MOVE_SPEED): number {
    const terrain = this.map.getTerrainAt(
      Math.floor(this.tileX),
      Math.floor(this.tileY)
    );
    return base * forestSpeedMultiplier(terrain);
  }

  private followPath(deltaMs: number): boolean {
    if (this.path.length === 0) {
      if (!this.canWalk(Math.floor(this.pathGoalX), Math.floor(this.pathGoalY))) {
        return false;
      }
      moveToward(
        this,
        this.pathGoalX,
        this.pathGoalY,
        this.moveSpeedOnCurrentTile(),
        deltaMs,
        (x, y) => this.canWalk(x, y)
      );
      return true;
    }

    const wp = this.path[0];
    const cornerDist = Math.hypot(this.tileX - wp.x, this.tileY - wp.y);
    const base =
      cornerDist < CORNER_SLOW_DIST ? MOVE_SPEED * 0.72 : MOVE_SPEED;
    const speed = this.moveSpeedOnCurrentTile(base);
    moveToward(
      this,
      wp.x,
      wp.y,
      speed,
      deltaMs,
      (x, y) => this.canWalk(x, y)
    );

    if (Math.hypot(this.tileX - wp.x, this.tileY - wp.y) < WAYPOINT_DIST) {
      this.path.shift();
    }

    return true;
  }
}

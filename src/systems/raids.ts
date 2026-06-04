import Phaser from 'phaser';
import { randomMarchName } from '@/world/tethara';
import {
  updateReputationFromRaid,
  type RaidMetrics,
  type ReputationState,
} from '@/simulation/reputation';
import {
  applyRaidMoraleHit,
  applyRaidMoraleBoost,
  type MoraleState,
} from '@/simulation/morale';
import type { Building } from '@/entities/Building';
import type { NPC } from '@/entities/NPC';
import type { Tower } from '@/entities/Tower';
import type { MapSystem } from './map';
import type { NpcSystem } from './npcs';
import type { BuildingSystem } from './buildings';
import type { TowerSystem } from './towers';
import { moveToward, moveTowardCardinal } from '@/utils/gridMovement';
import {
  lerpSmoothScreenPos,
  type SmoothScreenPos,
} from '@/utils/smoothWorldPos';
import { GAME_EVENTS } from '@/events/gameEvents';
import {
  findTilePathWithCost,
  greedyNeighborLowestCost,
} from '@/utils/pathfinding';
import {
  isWalkableForEnemy,
  forestSpeedMultiplier,
  moveCostTerrain,
} from '@/world/terrain';
import { approachBlockedTile } from './taxCollectorPath';
import type { LootDropSystem } from './lootDrops';
import { FRONT_LABELS, type RaidFront } from '@/utils/terrainConnectivity';
import {
  ENEMY_KINDS,
  resolveEnemyHp,
  resolveEnemySpeed,
  type EnemyKind,
} from '@/entities/Enemy';

export interface RaidEnemy {
  id: string;
  tileX: number;
  tileY: number;
  hp: number;
  maxHp: number;
  kind: EnemyKind;
  /** Cached resolved stats from the archetype table. */
  dmgNpcPerSec: number;
  dmgBuildingPerSec: number;
  speed: number;
}

export interface RaidState {
  active: boolean;
  name: string;
  front: RaidFront;
  isMajor: boolean;
  enemies: RaidEnemy[];
  startTime: number;
  kills: number;
  buildingsDamaged: number;
  casualties: number;
}

const SKIRMISH_INTERVAL_MS = 22_000;
const MAJOR_AFTER_SKIRMISHES = 3;
const MAJOR_TELEGRAPH_MS = 7_000;
const SKIRMISH_ENEMIES = 2;
const MAJOR_ENEMIES = 9;
const ENEMY_HP = 40;
const MAJOR_ENEMY_HP = 55;
const LOOT_PER_KILL = 6;
const PATH_REPLAN_MS = 2400;
const PATH_STUCK_MS = 1800;

let enemyCounter = 0;

export class RaidSystem {
  private raid: RaidState | null = null;
  private pendingMajor: { front: RaidFront; name: string } | null = null;
  private enemySprites = new Map<string, Phaser.GameObjects.Container>();
  private enemyPaths = new Map<string, { x: number; y: number }[]>();
  private pathReplanAt = new Map<string, number>();
  private pathStuckAt = new Map<string, number>();
  private displayPos = new Map<string, SmoothScreenPos>();
  private castleGoalX = 0;
  private castleGoalY = 0;
  private lootSystem?: LootDropSystem;
  private onRaidEnd?: (
    metrics: RaidMetrics,
    raidName: string,
    isMajor: boolean
  ) => void;
  private skirmishCount = 0;
  /** Major raids launched so far this run — drives difficulty escalation. */
  private majorRaidCount = 0;
  private peaceTimer?: Phaser.Time.TimerEvent;

  constructor(
    private scene: Phaser.Scene,
    private map: MapSystem,
    private npcSystem: NpcSystem,
    private buildingSystem: BuildingSystem,
    private towerSystem: TowerSystem,
    private castleTile: { x: number; y: number }
  ) {}

  startPeriodicRaids(): void {
    this.stopScheduling();
    this.scheduleNextRaid(18_000);
  }

  /** Cancel pending raid timers (e.g. while the start modal is open). */
  stopScheduling(): void {
    this.peaceTimer?.remove();
    this.peaceTimer = undefined;
  }

  private scheduleNextRaid(delayMs: number): void {
    this.peaceTimer?.remove();
    this.peaceTimer = this.scene.time.delayedCall(delayMs, () => {
      this.startRaid();
      if (!this.raid?.isMajor && !this.pendingMajor) {
        this.scheduleNextRaid(SKIRMISH_INTERVAL_MS);
      } else {
        this.skirmishCount = 0;
        this.scheduleNextRaid(SKIRMISH_INTERVAL_MS * 1.8);
      }
    });
  }

  setOnRaidEnd(
    cb: (metrics: RaidMetrics, raidName: string, isMajor: boolean) => void
  ): void {
    this.onRaidEnd = cb;
  }

  setLootSystem(loot: LootDropSystem): void {
    this.lootSystem = loot;
  }

  isActive(): boolean {
    return this.raid?.active ?? false;
  }

  isTelegraphing(): boolean {
    return this.pendingMajor !== null;
  }

  getRaid(): RaidState | null {
    return this.raid;
  }

  getAliveEnemies(): RaidEnemy[] {
    if (!this.raid?.active) return [];
    return this.raid.enemies.filter((e) => e.hp > 0);
  }

  getPeaceProgress(): { skirmishes: number; untilMajor: number } {
    return {
      skirmishes: this.skirmishCount,
      untilMajor: MAJOR_AFTER_SKIRMISHES,
    };
  }

  /** Clear active raid when the town is destroyed. */
  forceEndRaid(): void {
    this.peaceTimer?.remove();
    this.peaceTimer = undefined;
    this.pendingMajor = null;
    if (this.raid) {
      for (const e of this.raid.enemies) {
        this.enemySprites.get(e.id)?.destroy();
        this.enemySprites.delete(e.id);
      }
      this.raid.active = false;
      this.raid = null;
    }
    this.enemyPaths.clear();
    this.pathReplanAt.clear();
    this.pathStuckAt.clear();
    this.map.clearRaidFrontTint();
  }

  startRaid(): void {
    if (this.raid?.active || this.pendingMajor) return;

    const fronts = this.map.getInvasionFronts();
    if (fronts.length === 0) return;

    const isMajor = this.skirmishCount >= MAJOR_AFTER_SKIRMISHES;
    const front = fronts[Math.floor(Math.random() * fronts.length)];
    const name = randomMarchName();

    if (isMajor) {
      this.pendingMajor = { front, name };
      this.map.showRaidFrontTint(front, true);
      this.scene.events.emit(GAME_EVENTS.raidTelegraph, {
        name,
        front: FRONT_LABELS[front],
        ms: MAJOR_TELEGRAPH_MS,
      });
      this.scene.time.delayedCall(MAJOR_TELEGRAPH_MS, () => {
        this.pendingMajor = null;
        this.launchRaid(front, name, true);
      });
      this.skirmishCount = 0;
      return;
    }

    this.skirmishCount++;
    this.launchRaid(front, name, false);
  }

  /**
   * Each major raid survived ratchets up the threat: more attackers and
   * tougher ones, so a fortified late-game town keeps facing meaningful raids
   * instead of trivial ones. Both levers are capped to stay fair.
   */
  private raidScaling(isMajor: boolean): { count: number; hpMult: number } {
    const tier = this.majorRaidCount;
    const hpMult = Math.min(1 + 0.12 * tier, 2.2);
    if (isMajor) {
      return { count: Math.min(MAJOR_ENEMIES + tier, MAJOR_ENEMIES + 6), hpMult };
    }
    return {
      count: Math.min(SKIRMISH_ENEMIES + Math.floor(tier / 2), SKIRMISH_ENEMIES + 3),
      hpMult,
    };
  }

  private launchRaid(front: RaidFront, name: string, isMajor: boolean): void {
    const scaling = this.raidScaling(isMajor);
    const enemyCount = scaling.count;
    const baseHp = Math.round(
      (isMajor ? MAJOR_ENEMY_HP : ENEMY_HP) * scaling.hpMult
    );
    if (isMajor) this.majorRaidCount++;

    const spawnPoints = this.pickFrontSpawns(front, enemyCount);
    this.map.showRaidFrontTint(front, isMajor);
    const kinds = this.rollEnemyKinds(enemyCount, isMajor);
    const enemies: RaidEnemy[] = [];

    for (let i = 0; i < enemyCount; i++) {
      const sp = spawnPoints[i % spawnPoints.length];
      const kind = kinds[i];
      const stats = ENEMY_KINDS[kind];
      const hp = resolveEnemyHp(baseHp, kind);
      const e: RaidEnemy = {
        id: `enemy_${++enemyCounter}`,
        tileX: sp.x,
        tileY: sp.y,
        hp,
        maxHp: hp,
        kind,
        dmgNpcPerSec: stats.dmgNpcPerSec,
        dmgBuildingPerSec: stats.dmgBuildingPerSec,
        speed: resolveEnemySpeed(kind),
      };
      enemies.push(e);
      this.renderEnemy(e);
    }

    this.raid = {
      active: true,
      name,
      front,
      isMajor,
      enemies,
      startTime: this.scene.time.now,
      kills: 0,
      buildingsDamaged: 0,
      casualties: 0,
    };
    const lead = spawnPoints[0] ?? { x: 0, y: 0 };
    this.scene.events.emit(GAME_EVENTS.raidStarted, {
      name,
      front: FRONT_LABELS[front],
      isMajor,
      tileX: lead.x,
      tileY: lead.y,
    });
  }

  /**
   * Build the roster of enemy kinds for a raid.
   * Skirmishes are mostly raiders with the occasional wolf; major raids mix
   * several raiders with a couple wolves and one or two brutes.
   */
  private rollEnemyKinds(count: number, isMajor: boolean): EnemyKind[] {
    const kinds: EnemyKind[] = [];
    if (!isMajor) {
      for (let i = 0; i < count; i++) {
        // ~1-in-3 chance to make a skirmisher a wolf, rest raiders.
        kinds.push(Math.random() < 0.34 ? 'wolf' : 'raider');
      }
      return kinds;
    }

    const bruteCount = Math.random() < 0.5 ? 1 : 2;
    const wolfCount = 2;
    for (let i = 0; i < bruteCount; i++) kinds.push('brute');
    for (let i = 0; i < wolfCount; i++) kinds.push('wolf');
    while (kinds.length < count) kinds.push('raider');

    // Shuffle so spawn positions aren't grouped by archetype.
    for (let i = kinds.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [kinds[i], kinds[j]] = [kinds[j], kinds[i]];
    }
    return kinds.slice(0, count);
  }

  update(
    deltaMs: number,
    buildings: Building[],
    npcs: NPC[],
    towers: Tower[],
    reputation: ReputationState,
    morale: MoraleState
  ): void {
    if (!this.raid?.active) return;

    const raid = this.raid;
    const now = this.scene.time.now;
    const aliveEnemies = raid.enemies.filter((e) => e.hp > 0);

    this.refreshCastleGoal(buildings);

    for (const enemy of aliveEnemies) {
      this.moveEnemyTowardCastle(enemy, deltaMs, now);

      for (const npc of npcs) {
        if (!npc.alive || !npc.isActive || npc.behavior !== 'engaging') continue;
        const dmg = this.npcSystem.tryNpcAttack(npc, enemy, now);
        if (dmg > 0) {
          enemy.hp -= dmg;
          if (enemy.hp <= 0) {
            npc.stats.kills++;
            this.onEnemyKilled(enemy, raid);
          }
        }
      }

      if (enemy.hp <= 0) continue;

      for (const tower of towers) {
        const dmg = this.towerSystem.tryFire(
          tower,
          enemy.tileX,
          enemy.tileY,
          now
        );
        if (dmg > 0) {
          enemy.hp -= dmg;
          if (enemy.hp <= 0) {
            this.onEnemyKilled(enemy, raid);
          }
        }
      }

      if (enemy.hp <= 0) continue;

      for (const npc of npcs) {
        if (!npc.alive || !npc.isActive) continue;
        const dist =
          Math.abs(npc.tileX - enemy.tileX) + Math.abs(npc.tileY - enemy.tileY);
        if (dist > 1.4) continue;
        const killed = this.npcSystem.damageNpc(
          npc,
          enemy.dmgNpcPerSec * (deltaMs / 1000),
          raid.name
        );
        if (killed) raid.casualties++;
      }

      const targetBuilding = buildings.find(
        (b) =>
          b.hp > 0 &&
          Math.abs(b.tileX - Math.floor(enemy.tileX)) +
            Math.abs(b.tileY - Math.floor(enemy.tileY)) <=
            1
      );
      if (targetBuilding) {
        this.buildingSystem.damageBuilding(
          targetBuilding,
          enemy.dmgBuildingPerSec * (deltaMs / 1000)
        );
        if (targetBuilding.hp <= 0) {
          raid.buildingsDamaged++;
        }
      }
    }

    const living = raid.enemies.filter((e) => e.hp > 0);
    if (living.length === 0) {
      this.endRaid(reputation, morale);
      return;
    }

    for (const enemy of living) {
      this.syncEnemySprite(enemy, deltaMs);
    }
  }

  private endRaid(reputation: ReputationState, morale: MoraleState): void {
    if (!this.raid) return;
    const raid = this.raid;
    const durationSec = Math.max(0.1, (this.scene.time.now - raid.startTime) / 1000);
    const metrics: RaidMetrics = {
      killSpeed: raid.kills / durationSec,
      buildingsDamaged: raid.buildingsDamaged,
      casualties: raid.casualties,
      enemyKills: raid.kills,
    };

    this.map.clearRaidFrontTint();
    this.npcSystem.recordRaidSurvival();
    this.npcSystem.clearCombatState();
    applyRaidMoraleBoost(morale, raid.kills);
    applyRaidMoraleHit(morale, raid.casualties, raid.buildingsDamaged);
    updateReputationFromRaid(reputation, metrics, raid.name);

    raid.active = false;
    this.raid = null;
    this.enemyPaths.clear();
    this.pathReplanAt.clear();
    this.pathStuckAt.clear();
    this.onRaidEnd?.(metrics, raid.name, raid.isMajor);
  }

  private refreshCastleGoal(buildings: Building[]): void {
    const tiles = new Set(buildings.map((b) => `${b.tileX},${b.tileY}`));
    const spot = approachBlockedTile(
      this.map,
      tiles,
      this.castleTile.x,
      this.castleTile.y,
      this.castleTile.x,
      this.castleTile.y + 1
    );
    if (spot) {
      this.castleGoalX = spot.x;
      this.castleGoalY = spot.y;
    } else {
      this.castleGoalX = this.castleTile.x;
      this.castleGoalY = this.castleTile.y + 1;
    }
  }

  private onEnemyKilled(enemy: RaidEnemy, raid: RaidState): void {
    raid.kills++;
    this.lootSystem?.spawn(
      Math.floor(enemy.tileX),
      Math.floor(enemy.tileY),
      LOOT_PER_KILL
    );
    this.removeEnemySprite(enemy.id);
  }

  private moveEnemyTowardCastle(
    enemy: RaidEnemy,
    deltaMs: number,
    now: number
  ): void {
    const goalX = this.castleGoalX;
    const goalY = this.castleGoalY;
    const gx = Math.floor(goalX);
    const gy = Math.floor(goalY);
    const kind = enemy.kind;

    const moveCost = (x: number, y: number) => {
      const t = this.map.getTerrainAt(x, y);
      if (t === null || !isWalkableForEnemy(t, kind)) return 999;
      return moveCostTerrain(t, kind);
    };

    const lastReplan = this.pathReplanAt.get(enemy.id) ?? 0;
    const stuckSince = this.pathStuckAt.get(enemy.id) ?? now;
    let path = this.enemyPaths.get(enemy.id) ?? [];

    const needsReplan =
      path.length === 0 ||
      now - lastReplan > PATH_REPLAN_MS ||
      now - stuckSince > PATH_STUCK_MS;

    if (needsReplan) {
      const sx = Math.floor(enemy.tileX);
      const sy = Math.floor(enemy.tileY);
      const raw = findTilePathWithCost(sx, sy, gx, gy, moveCost);
      if (raw.length > 0) {
        // Keep the cost-optimal grid path — LOS smoothing cuts corners off roads.
        path = raw.map((t) => ({ x: t.x, y: t.y }));
        this.enemyPaths.set(enemy.id, path);
        this.pathStuckAt.set(enemy.id, now);
      }
      this.pathReplanAt.set(enemy.id, now);
    }

    const canStep = (x: number, y: number) => moveCost(x, y) < 999;

    const beforeX = enemy.tileX;
    const beforeY = enemy.tileY;

    const terrain = this.map.getTerrainAt(
      Math.floor(enemy.tileX),
      Math.floor(enemy.tileY)
    );
    const speed = enemy.speed * forestSpeedMultiplier(terrain);

    if (path.length > 0) {
      const wp = path[0];
      moveTowardCardinal(enemy, wp.x, wp.y, speed, deltaMs, canStep);
      if (Math.hypot(enemy.tileX - wp.x, enemy.tileY - wp.y) < 0.22) {
        path.shift();
        this.enemyPaths.set(enemy.id, path);
      }
    } else if (canStep(gx, gy)) {
      moveTowardCardinal(enemy, goalX, goalY, speed, deltaMs, canStep);
    } else {
      const step = greedyNeighborLowestCost(
        Math.floor(enemy.tileX),
        Math.floor(enemy.tileY),
        gx,
        gy,
        moveCost
      );
      if (step) {
        moveToward(
          enemy,
          step.x,
          step.y,
          speed,
          deltaMs,
          canStep
        );
      }
    }

    const moved =
      Math.abs(enemy.tileX - beforeX) + Math.abs(enemy.tileY - beforeY) > 0.01;
    if (moved) {
      this.pathStuckAt.set(enemy.id, now);
    }
  }

  private pickFrontSpawns(front: RaidFront, count: number): { x: number; y: number }[] {
    const edge = this.map.getFrontSpawnTiles(front);
    if (edge.length === 0) {
      const fallback = this.map.getEdgeSpawnTiles().slice(0, count);
      if (fallback.length > 0) return fallback;
      return [{ x: this.castleTile.x, y: this.castleTile.y }];
    }
    if (edge.length <= count) return edge;

    const picks: { x: number; y: number }[] = [];
    const step = edge.length / count;
    for (let i = 0; i < count; i++) {
      picks.push(edge[Math.floor(i * step)]);
    }
    return picks;
  }

  private renderEnemy(enemy: RaidEnemy): void {
    const pos = this.map.worldPositionAt(enemy.tileX, enemy.tileY);
    const stats = ENEMY_KINDS[enemy.kind];
    const container = this.scene.add.container(pos.x, pos.y);
    const half = stats.size / 2;

    let shape: Phaser.GameObjects.Shape;
    if (stats.shape === 'circle') {
      shape = this.scene.add.circle(0, 0, half, stats.color);
    } else if (stats.shape === 'triangle') {
      shape = this.scene.add.triangle(
        0,
        0,
        0,
        half,
        -half,
        -half,
        half,
        -half,
        stats.color
      );
    } else {
      shape = this.scene.add.rectangle(0, 0, stats.size, stats.size, stats.color);
    }
    if (stats.outline > 0) {
      shape.setStrokeStyle(stats.outline, stats.outlineColor);
    }

    const hpPct = enemy.maxHp > 0 ? Phaser.Math.Clamp(enemy.hp / enemy.maxHp, 0, 1) : 1;
    const barW = stats.size + 4;
    const barY = -half - 6;
    const hpBg = this.scene.add.rectangle(0, barY, barW, 3, 0x1a1a2e, 0.9);
    const hpFill = this.scene.add.rectangle(
      -(barW * (1 - hpPct)) / 2,
      barY,
      barW * hpPct,
      2,
      0xff1d1d,
      1
    );
    container.add([shape, hpBg, hpFill]);
    container.setDepth(this.stableEnemyDepth(enemy));
    this.enemySprites.set(enemy.id, container);
    this.displayPos.set(enemy.id, { x: pos.x, y: pos.y });
  }

  private stableEnemyDepth(enemy: RaidEnemy): number {
    return this.map.depthAt(Math.round(enemy.tileX), Math.round(enemy.tileY)) + 5;
  }

  private syncEnemySprite(enemy: RaidEnemy, deltaMs: number): void {
    const sprite = this.enemySprites.get(enemy.id);
    if (!sprite) return;
    const target = this.map.worldPositionAt(enemy.tileX, enemy.tileY);
    let smooth = this.displayPos.get(enemy.id);
    if (!smooth) {
      smooth = { x: target.x, y: target.y };
      this.displayPos.set(enemy.id, smooth);
    }
    lerpSmoothScreenPos(smooth, target.x, target.y, deltaMs, 16);
    sprite.setPosition(smooth.x, smooth.y);
    sprite.setDepth(this.stableEnemyDepth(enemy));
  }

  private removeEnemySprite(id: string): void {
    const sprite = this.enemySprites.get(id);
    sprite?.destroy();
    this.enemySprites.delete(id);
    this.displayPos.delete(id);
    this.enemyPaths.delete(id);
    this.pathReplanAt.delete(id);
    this.pathStuckAt.delete(id);
  }
}

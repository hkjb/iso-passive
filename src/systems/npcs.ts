import Phaser from 'phaser';
import {
  createNpc,
  npcToMemorial,
  type NPC,
  type NpcClass,
  type NpcMemorial,
  type Personality,
} from '@/entities/NPC';
import { randomNpcName, randomNpcClass, randomPersonality } from '@/utils/names';
import { ensurePortraitTexture } from '@/utils/portraits';
import {
  flagResponseDelayMs,
  type MoraleState,
} from '@/simulation/morale';
import type { Building } from '@/entities/Building';
import {
  isGuildHallType,
  recruitClassForHall,
  recruitPersonalityForHall,
  type GuildHallType,
} from '@/simulation/guildHalls';
import type { CombatVfx } from './combatVfx';
import type { LootDropSystem } from './lootDrops';
import type { Resources } from '@/simulation/resources';
import {
  findTilePathWithCost,
  smoothTilePath,
} from '@/utils/pathfinding';
import {
  forestSpeedMultiplier,
  moveCostTerrain,
  isWalkableTerrain,
} from '@/world/terrain';
import { isRangerNpcClass } from '@/simulation/guildHalls';
import type { PoiSystem } from './poiSystem';
import type { BuildingType } from '@/entities/Building';
import type { TileCoord } from '@/iso/coords';
import type { MapSystem } from './map';
import type { PlacedFlag } from './flags';
import type { RaidEnemy } from './raids';
import { moveToward } from '@/utils/gridMovement';
import {
  configureWorldLabelText,
  createWorldLabel,
} from '@/graphics/textQuality';
import {
  lerpSmoothScreenPos,
  type SmoothScreenPos,
} from '@/utils/smoothWorldPos';
import type { Tower } from '@/entities/Tower';
import {
  attackDamage,
  behaviorLabel,
  canAttack,
  fleeTile,
  nearestEnemy,
  nearestEnemyNear,
  pickWanderTile,
  pickWanderTileNear,
  shouldEngage,
  shouldFlee,
  type EnemySnapshot,
} from './npcAi';

const MOVE_SPEED = 2.5;
const SCOUT_SPEED = 3.2;
const FLEE_SPEED = 3.0;
const BEHAVIOR_HOLD_MS = 900;
const HEAL_INTERVAL_MS = 1500;
const HEAL_RADIUS = 4;
const HEAL_AMOUNT = 6;
const REST_HEAL_PER_SEC = 5;
const REST_RANGE = 0.55;

const BEHAVIOR_TINT: Record<string, number> = {
  idle: 0xffffff,
  wandering: 0xffffff,
  to_flag: 0xa8dadc,
  to_loot: 0xffd166,
  fleeing: 0xffd166,
  engaging: 0xef476f,
  resting: 0x90e0ef,
};

const GUILD_TYPES: BuildingType[] = [
  'guild_ranger',
  'guild_wizard',
  'guild_warrior',
];

export class NpcSystem {
  private npcs: NPC[] = [];
  private sprites = new Map<string, Phaser.GameObjects.Container>();
  private memorials: NpcMemorial[] = [];
  private paths = new Map<string, TileCoord[]>();
  private buildingTiles = new Set<string>();
  private towerHomes = new Map<string, { x: number; y: number }>();
  private castleTile = { x: 24, y: 24 };
  private graveyardTile: { x: number; y: number } | null = null;
  private onBehaviorChange?: () => void;
  private onHeroFallen?: (memorial: NpcMemorial) => void;
  private combatVfx?: CombatVfx;
  private lootSystem?: LootDropSystem;
  private resources?: Resources;
  private hpBars = new Map<string, Phaser.GameObjects.Graphics>();
  private healTimerMs = 0;
  private behaviorHoldMs = new Map<string, number>();
  private poiSystem?: PoiSystem;
  private onPoiDiscovered?: (poiId: string) => void;
  private buildingList: { type: BuildingType; tileX: number; tileY: number }[] =
    [];
  private displayPos = new Map<string, SmoothScreenPos>();

  constructor(
    private scene: Phaser.Scene,
    private map: MapSystem
  ) {}

  setCombatVfx(vfx: CombatVfx): void {
    this.combatVfx = vfx;
  }

  setLootContext(loot: LootDropSystem, resources: Resources): void {
    this.lootSystem = loot;
    this.resources = resources;
  }

  setCastleTile(tile: { x: number; y: number }): void {
    this.castleTile = tile;
  }

  setPoiSystem(poi: PoiSystem): void {
    this.poiSystem = poi;
  }

  setOnPoiDiscovered(cb: (poiId: string) => void): void {
    this.onPoiDiscovered = cb;
  }

  setGraveyardTile(tile: { x: number; y: number } | null): void {
    this.graveyardTile = tile;
  }

  setOnBehaviorChange(cb: () => void): void {
    this.onBehaviorChange = cb;
  }

  setOnHeroFallen(cb: (memorial: NpcMemorial) => void): void {
    this.onHeroFallen = cb;
  }

  setBuildingOccupancy(buildings: Building[], towers: Tower[] = []): void {
    this.buildingList = buildings.map((b) => ({
      type: b.type,
      tileX: b.tileX,
      tileY: b.tileY,
    }));
    this.buildingTiles = new Set(
      buildings.map((b) => `${b.tileX},${b.tileY}`)
    );
    for (const t of towers) {
      this.buildingTiles.add(`${t.tileX},${t.tileY}`);
    }
    this.towerHomes = new Map(
      towers.map((t) => [t.id, { x: t.tileX, y: t.tileY }])
    );
  }

  getNpcs(): NPC[] {
    return this.npcs;
  }

  getMemorials(): NpcMemorial[] {
    return this.memorials;
  }

  getBehaviorLabel(npc: NPC): string {
    if (npc.homeTowerId) {
      if (npc.behavior === 'engaging') return 'Guarding · fighting';
      return 'Guarding tower';
    }
    return behaviorLabel(npc.behavior);
  }

  getDefenderForTower(towerId: string): NPC | undefined {
    return this.npcs.find((n) => n.alive && n.homeTowerId === towerId);
  }

  spawnTowerDefender(tower: Tower): NPC {
    const npc = this.spawnHero(
      tower.tileX,
      tower.tileY,
      null,
      true,
      'archer',
      tower.id
    );
    npc.behavior = 'idle';
    npc.wanderTimerMs = 1200 + Math.random() * 1800;
    return npc;
  }

  spawnAt(
    tileX: number,
    tileY: number,
    isActive = true,
    forcedClass?: NpcClass,
    forcedPersonality?: Personality
  ): NPC {
    return this.spawnHero(
      tileX,
      tileY,
      null,
      isActive,
      forcedClass,
      null,
      forcedPersonality
    );
  }

  spawnAtGuild(
    tileX: number,
    tileY: number,
    hall: Building,
    isActive: boolean
  ): NPC {
    const staffed = this.npcs.filter((n) => n.alive && n.homeGuildId === hall.id).length;
    const isHall = isGuildHallType(hall.type);
    const npcClass = isHall
      ? recruitClassForHall(hall.type as GuildHallType, staffed)
      : randomNpcClass();
    const personality = isHall
      ? recruitPersonalityForHall(hall.type as GuildHallType)
      : undefined;
    return this.spawnHero(tileX, tileY, hall.id, isActive, npcClass, null, personality);
  }

  private spawnHero(
    tileX: number,
    tileY: number,
    homeGuildId: string | null,
    isActive: boolean,
    forcedClass?: NpcClass,
    homeTowerId: string | null = null,
    forcedPersonality?: Personality
  ): NPC {
    const name = randomNpcName();
    const npcClass = forcedClass ?? randomNpcClass();
    const personality = forcedPersonality ?? randomPersonality();
    const portraitKey = ensurePortraitTexture(
      this.scene.textures,
      name,
      npcClass
    );

    const npc = createNpc(
      name,
      npcClass,
      personality,
      portraitKey,
      tileX,
      tileY,
      homeGuildId,
      isActive,
      homeTowerId
    );
    this.npcs.push(npc);
    if (isActive) this.renderNpc(npc);
    return npc;
  }

  /** Activate up to `slots` heroes (prestige); rest stay hidden. */
  syncPrestigeVisibility(prestigeSlots: number): void {
    const heroes = this.npcs.filter((n) => n.alive && !n.homeTowerId);
    heroes.forEach((n, i) => {
      const shouldShow = i < prestigeSlots;
      if (shouldShow && !n.isActive) {
        n.isActive = true;
        this.renderNpc(n);
        this.onBehaviorChange?.();
      } else if (!shouldShow && n.isActive) {
        n.isActive = false;
        this.hideNpc(n);
      }
    });
  }

  getActiveNpcs(): NPC[] {
    return this.npcs.filter((n) => n.alive && n.isActive);
  }

  getDormantCount(): number {
    return this.npcs.filter((n) => n.alive && !n.isActive).length;
  }

  private hideNpc(npc: NPC): void {
    this.sprites.get(npc.id)?.destroy();
    this.sprites.delete(npc.id);
    npc.targetTileX = null;
    npc.targetTileY = null;
    npc.behavior = 'idle';
  }

  /** All active heroes respond; farther heroes leave slightly later. */
  assignFlagToAll(flag: PlacedFlag, morale: MoraleState): number {
    const heroes = this.getActiveNpcs().filter((n) => !n.homeTowerId);
    for (const npc of heroes) {
      const dist =
        Math.abs(npc.tileX - flag.tileX) + Math.abs(npc.tileY - flag.tileY);
      const stagger = dist * 90;
      this.assignToFlag(npc, flag, morale, stagger);
    }
    return heroes.length;
  }

  assignToFlag(
    npc: NPC,
    flag: PlacedFlag,
    morale: MoraleState,
    extraDelayMs = 0
  ): void {
    if (!npc.alive) return;
    const adjusted = flagResponseDelayMs(npc.personality, morale) + extraDelayMs;

    this.scene.time.delayedCall(adjusted, () => {
      if (!npc.alive) return;
      if (npc.behavior === 'fleeing' || npc.behavior === 'engaging') return;
      this.setMoveTarget(npc, flag.tileX, flag.tileY);
      if (!this.adoptBehavior(npc, 'to_flag', true)) return;
      npc.engageTargetId = null;
      npc.stats.flagsAnswered++;
      this.setBehaviorTint(npc);
      this.onBehaviorChange?.();
    });
  }

  update(deltaMs: number, enemies: RaidEnemy[]): void {
    this.tickBehaviorCooldowns(deltaMs);
    const snapshots: EnemySnapshot[] = enemies
      .filter((e) => e.hp > 0)
      .map((e) => ({ id: e.id, tileX: e.tileX, tileY: e.tileY, hp: e.hp }));

    for (const npc of this.npcs) {
      if (!npc.alive || !npc.isActive) continue;

      this.think(npc, snapshots, deltaMs);
      this.move(npc, deltaMs);
      this.syncSprite(npc, deltaMs);
    }

    this.healPass(deltaMs);
  }

  /**
   * Herbalists (Wizard hall) are non-combatants, so they earn their keep by
   * mending nearby allies on a steady tick — turning the otherwise-useless hall
   * into a sustain pick that keeps wounded heroes and guards in the fight.
   */
  private healPass(deltaMs: number): void {
    this.healTimerMs -= deltaMs;
    if (this.healTimerMs > 0) return;
    this.healTimerMs = HEAL_INTERVAL_MS;

    const healers = this.npcs.filter(
      (n) => n.alive && n.isActive && n.class === 'herbalist'
    );
    if (healers.length === 0) return;

    for (const healer of healers) {
      for (const ally of this.npcs) {
        if (!ally.alive || !ally.isActive || ally === healer) continue;
        if (ally.hp >= ally.maxHp) continue;
        const dist = Math.hypot(
          ally.tileX - healer.tileX,
          ally.tileY - healer.tileY
        );
        if (dist > HEAL_RADIUS) continue;
        const healed = Math.min(HEAL_AMOUNT, ally.maxHp - ally.hp);
        ally.hp += healed;
        this.refreshHpBar(ally);
        this.combatVfx?.showDamageNumber(
          ally.tileX,
          ally.tileY,
          `+${healed}`,
          '#52e39f',
          18
        );
      }
    }
  }

  /** Returns damage dealt if NPC landed a hit this frame. */
  tryNpcAttack(npc: NPC, enemy: RaidEnemy, now: number): number {
    if (!canAttack(npc, enemy, now)) return 0;
    npc.lastAttackMs = now;
    const dmg = attackDamage(npc);
    this.pulseAttack(npc);
    this.combatVfx?.showHeroAttack(
      npc.tileX,
      npc.tileY,
      enemy.tileX,
      enemy.tileY,
      dmg,
      npc.class
    );
    return dmg;
  }

  clearCombatState(): void {
    for (const npc of this.npcs) {
      if (!npc.alive) continue;
      if (npc.behavior === 'fleeing' || npc.behavior === 'engaging') {
        npc.behavior = 'idle';
        npc.engageTargetId = null;
        npc.targetTileX = null;
        npc.targetTileY = null;
        npc.wanderTimerMs = 2000;
        this.setBehaviorTint(npc);
      }
    }
    this.onBehaviorChange?.();
  }

  private portraitImage(npc: NPC): Phaser.GameObjects.Image | undefined {
    const container = this.sprites.get(npc.id);
    if (!container) return undefined;
    return container.getAt(1) as Phaser.GameObjects.Image;
  }

  damageNpc(npc: NPC, amount: number, raidName: string | null): boolean {
    if (!npc.alive) return false;
    npc.hp = Math.max(0, npc.hp - amount);
    this.combatVfx?.showNpcHit(npc.tileX, npc.tileY, amount);
    this.refreshHpBar(npc);
    const img = this.portraitImage(npc);
    if (img) {
      img.setTint(0xef476f);
      this.scene.time.delayedCall(120, () => {
        if (npc.alive) img.clearTint();
        if (npc.alive) this.setBehaviorTint(npc);
      });
    }
    if (npc.hp > 0) return false;
    this.killNpc(npc, raidName);
    return true;
  }

  killNpc(npc: NPC, raidName: string | null): void {
    npc.alive = false;
    npc.behavior = 'idle';
    this.paths.delete(npc.id);
    const memorial = npcToMemorial(npc, raidName);
    this.memorials.push(memorial);
    this.onHeroFallen?.(memorial);
    this.hpBars.get(npc.id)?.destroy();
    this.hpBars.delete(npc.id);
    this.escortToGraveyard(npc);
  }

  /** Carry the fallen hero's marker to the graveyard, then lay it to rest. */
  private escortToGraveyard(npc: NPC): void {
    const container = this.sprites.get(npc.id);
    const img = this.portraitImage(npc);
    if (img) img.setTint(0x6b6b6b);
    if (!container) return;

    if (!this.graveyardTile) {
      container.setAlpha(0.35);
      return;
    }

    const dest = this.map.worldPositionAt(
      this.graveyardTile.x,
      this.graveyardTile.y
    );
    container.setAlpha(0.8);
    this.scene.tweens.add({
      targets: container,
      x: dest.x,
      y: dest.y - 6,
      alpha: 0.15,
      duration: 1600,
      ease: 'Sine.easeIn',
      onComplete: () => {
        this.scene.tweens.add({
          targets: container,
          alpha: 0,
          duration: 500,
          delay: 300,
          onComplete: () => {
            container.destroy();
            this.sprites.delete(npc.id);
          },
        });
      },
    });
  }

  recordRaidSurvival(): void {
    for (const npc of this.npcs) {
      if (npc.alive) npc.stats.raidsSurvived++;
    }
  }

  private tickBehaviorCooldowns(deltaMs: number): void {
    for (const [id, ms] of this.behaviorHoldMs) {
      if (ms <= deltaMs) this.behaviorHoldMs.delete(id);
      else this.behaviorHoldMs.set(id, ms - deltaMs);
    }
  }

  private canChangeBehavior(npc: NPC, next: NPC['behavior'], urgent = false): boolean {
    if (urgent || npc.behavior === next) return true;
    return (this.behaviorHoldMs.get(npc.id) ?? 0) <= 0;
  }

  private adoptBehavior(npc: NPC, next: NPC['behavior'], urgent = false): boolean {
    if (!this.canChangeBehavior(npc, next, urgent)) return false;
    if (npc.behavior === next) return true;
    npc.behavior = next;
    this.behaviorHoldMs.set(npc.id, BEHAVIOR_HOLD_MS);
    return true;
  }

  private think(npc: NPC, enemies: EnemySnapshot[], deltaMs: number): void {
    if (npc.homeTowerId) {
      if (this.tryRest(npc, enemies, deltaMs, true)) return;
      this.thinkTowerGuard(npc, enemies, deltaMs);
      return;
    }

    if (this.tryRest(npc, enemies, deltaMs, false)) return;

    const enemy = nearestEnemy(npc, enemies);

    if (enemy && tileDistance(npc, enemy) <= 8) {
      if (shouldFlee(npc, enemy)) {
        this.setFlee(npc, enemy);
        return;
      }
      if (shouldEngage(npc, enemy) || npc.behavior === 'engaging') {
        this.setEngage(npc, enemy);
        return;
      }
    }

    if (npc.behavior === 'fleeing' && enemy) {
      this.setFlee(npc, enemy);
      return;
    }

    if (npc.behavior === 'fleeing' || npc.behavior === 'engaging') {
      if (!enemy && this.adoptBehavior(npc, 'idle')) {
        npc.engageTargetId = null;
        npc.targetTileX = null;
        npc.targetTileY = null;
        this.setBehaviorTint(npc);
        this.onBehaviorChange?.();
      }
      return;
    }

    if (npc.behavior === 'to_flag' && npc.targetTileX !== null) return;

    if (npc.behavior === 'to_loot' && npc.targetTileX !== null) return;

    if (this.lootSystem && this.resources) {
      const loot = this.lootSystem.nearestLoot(npc.tileX, npc.tileY);
      if (loot) {
        this.setMoveTarget(npc, loot.tileX, loot.tileY);
        if (this.adoptBehavior(npc, 'to_loot')) {
          this.setBehaviorTint(npc);
          this.onBehaviorChange?.();
        }
        return;
      }
    }

    npc.wanderTimerMs -= deltaMs;
    if (npc.targetTileX === null && npc.wanderTimerMs <= 0) {
      const dest = pickWanderTile(npc, this.castleTile, (x, y) =>
        this.canWalkTile(x, y)
      );
      if (dest) {
        this.setMoveTarget(npc, dest.x, dest.y);
        if (this.adoptBehavior(npc, 'wandering')) {
          this.setBehaviorTint(npc);
          this.onBehaviorChange?.();
        }
      }
      npc.wanderTimerMs = 4000 + Math.random() * 5000;
    }

    if (
      npc.targetTileX !== null &&
      npc.behavior !== 'to_flag' &&
      npc.behavior !== 'to_loot' &&
      this.atTarget(npc)
    ) {
      npc.targetTileX = null;
      npc.targetTileY = null;
      if (this.adoptBehavior(npc, 'idle')) this.setBehaviorTint(npc);
    }
  }

  /**
   * Tower guards hold their post and fire on raiders in range, but when no
   * threat is near they patrol a couple tiles around the tower so they read as
   * living sentries rather than statues.
   */
  private thinkTowerGuard(
    npc: NPC,
    enemies: EnemySnapshot[],
    deltaMs: number
  ): void {
    const towerPost = this.towerHomes.get(npc.homeTowerId!);
    if (!towerPost) return;

    if (npc.behavior === 'to_flag' || npc.behavior === 'to_loot') {
      npc.behavior = 'idle';
      npc.targetTileX = null;
      npc.targetTileY = null;
      this.paths.delete(npc.id);
    }

    const homeX = towerPost.x;
    const homeY = towerPost.y;
    const distToPost = Math.hypot(npc.tileX - homeX, npc.tileY - homeY);
    const PATROL_RADIUS = 2.2;
    const prev = npc.behavior;

    const enemy = nearestEnemyNear(npc, enemies, towerPost, 9);
    if (enemy) {
      if (shouldFlee(npc, enemy)) {
        this.setFlee(npc, enemy);
        if (prev !== npc.behavior) {
          this.setBehaviorTint(npc);
          this.onBehaviorChange?.();
        }
        return;
      }
      // Threat in range: stop patrolling and hold ground to fight.
      npc.targetTileX = null;
      npc.targetTileY = null;
      this.paths.delete(npc.id);
      if (this.adoptBehavior(npc, 'engaging', true)) {
        npc.engageTargetId = enemy.id;
      }
      if (prev !== npc.behavior) {
        this.setBehaviorTint(npc);
        this.onBehaviorChange?.();
      }
      return;
    }

    if (npc.behavior === 'engaging' || npc.behavior === 'fleeing') {
      if (this.adoptBehavior(npc, 'idle')) npc.engageTargetId = null;
    }

    // Strayed beyond the patrol zone (after a chase/flee) — march back.
    if (distToPost > PATROL_RADIUS + 1) {
      this.setMoveTarget(npc, homeX, homeY, npc);
      if (this.adoptBehavior(npc, 'wandering')) this.setBehaviorTint(npc);
      return;
    }

    // Idle patrol: stroll to a random nearby tile, pause, repeat.
    npc.wanderTimerMs -= deltaMs;
    if (npc.targetTileX === null && npc.wanderTimerMs <= 0) {
      const dest = pickWanderTileNear(npc, towerPost, (x, y) =>
        this.canWalkTile(x, y), 2
      );
      if (dest) {
        this.setMoveTarget(npc, dest.x, dest.y);
        if (this.adoptBehavior(npc, 'wandering')) {
          this.setBehaviorTint(npc);
          this.onBehaviorChange?.();
        }
      }
      npc.wanderTimerMs = 2500 + Math.random() * 3500;
    }

    if (npc.targetTileX !== null && this.atTarget(npc)) {
      npc.targetTileX = null;
      npc.targetTileY = null;
      if (this.adoptBehavior(npc, 'idle')) this.setBehaviorTint(npc);
    }

    if (prev !== npc.behavior) {
      this.setBehaviorTint(npc);
      this.onBehaviorChange?.();
    }
  }

  private setFlee(npc: NPC, enemy: EnemySnapshot): void {
    const prev = npc.behavior;
    if (!this.adoptBehavior(npc, 'fleeing', true)) return;
    npc.engageTargetId = null;
    const post = npc.homeTowerId
      ? this.towerHomes.get(npc.homeTowerId) ?? this.castleTile
      : this.castleTile;
    const dest = fleeTile(npc, enemy, post, (x, y) => this.canWalkTile(x, y));
    if (dest) {
      this.setMoveTarget(npc, dest.x, dest.y);
    }
    if (prev !== 'fleeing') {
      this.setBehaviorTint(npc);
      this.onBehaviorChange?.();
    }
  }

  private setEngage(npc: NPC, enemy: EnemySnapshot): void {
    const prev = npc.behavior;
    if (!this.adoptBehavior(npc, 'engaging', true)) return;
    npc.engageTargetId = enemy.id;
    const inRange = tileDistance(npc, enemy) <= (npc.class === 'archer' ? 3.5 : 1.4);
    if (inRange) {
      npc.targetTileX = null;
      npc.targetTileY = null;
      this.paths.delete(npc.id);
    } else {
      this.setMoveTarget(npc, enemy.tileX, enemy.tileY);
    }
    if (prev !== 'engaging') {
      this.setBehaviorTint(npc);
      this.onBehaviorChange?.();
    }
  }

  /**
   * Walk to a safe tile beside a building to rest and recover HP.
   */
  private tryRest(
    npc: NPC,
    enemies: EnemySnapshot[],
    deltaMs: number,
    isGuard: boolean
  ): boolean {
    if (npc.hp >= npc.maxHp) return false;
    if (npc.behavior === 'to_flag' || npc.behavior === 'to_loot') return false;
    if (nearestEnemy(npc, enemies)) return false;

    const sites = this.restSitesFor(npc, isGuard);
    let best: { x: number; y: number; d: number } | null = null;
    for (const s of sites) {
      const approach = this.restApproachTile(s.x, s.y, npc);
      if (!approach) continue;
      const d = Math.hypot(npc.tileX - approach.x, npc.tileY - approach.y);
      if (!best || d < best.d) best = { ...approach, d };
    }
    if (!best) return false;

    const atRest =
      Math.hypot(npc.tileX - best.x, npc.tileY - best.y) < REST_RANGE;
    if (atRest) {
      npc.targetTileX = null;
      npc.targetTileY = null;
      this.paths.delete(npc.id);
      if (this.adoptBehavior(npc, 'resting')) this.setBehaviorTint(npc);
      const healed = Math.min(
        (REST_HEAL_PER_SEC * deltaMs) / 1000,
        npc.maxHp - npc.hp
      );
      if (healed > 0.01) {
        npc.hp = Math.min(npc.maxHp, npc.hp + healed);
        this.refreshHpBar(npc);
      }
      return true;
    }

    if (npc.behavior !== 'resting' && npc.behavior !== 'fleeing') {
      this.setMoveTarget(npc, best.x, best.y, npc);
      if (this.adoptBehavior(npc, 'wandering')) this.setBehaviorTint(npc);
    }
    return true;
  }

  private restSitesFor(
    npc: NPC,
    isGuard: boolean
  ): { x: number; y: number }[] {
    const sites: { x: number; y: number }[] = [
      { x: this.castleTile.x, y: this.castleTile.y },
    ];
    if (isGuard && npc.homeTowerId) {
      const home = this.towerHomes.get(npc.homeTowerId);
      if (home) sites.push(home);
    }
    for (const t of this.towerHomes.values()) {
      sites.push(t);
    }
    if (!isGuard) {
      for (const b of this.buildingList) {
        if (GUILD_TYPES.includes(b.type)) {
          sites.push({ x: b.tileX, y: b.tileY });
        }
      }
    }
    return sites;
  }

  private restApproachTile(
    bx: number,
    by: number,
    npc: NPC
  ): { x: number; y: number } | null {
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const tx = bx + dx;
      const ty = by + dy;
      if (this.canWalkTile(tx, ty, npc)) {
        return { x: tx, y: ty };
      }
    }
    return null;
  }

  private setMoveTarget(
    npc: NPC,
    tileX: number,
    tileY: number,
    walkNpc?: NPC
  ): void {
    const who = walkNpc ?? npc;
    npc.targetTileX = tileX;
    npc.targetTileY = tileY;
    const sx = Math.floor(npc.tileX);
    const sy = Math.floor(npc.tileY);
    const gx = Math.floor(tileX);
    const gy = Math.floor(tileY);
    const moveCost = (x: number, y: number) => {
      if (!this.canWalkTile(x, y, who)) return 999;
      const t = this.map.getTerrainAt(x, y);
      return t ? moveCostTerrain(t) : 999;
    };
    const raw = findTilePathWithCost(sx, sy, gx, gy, moveCost);
    const path = smoothTilePath(sx, sy, raw, (x, y) => moveCost(x, y) < 999);
    if (path.length > 0) {
      this.paths.set(npc.id, path);
    } else {
      this.paths.delete(npc.id);
    }
  }

  private canWalkTile(tileX: number, tileY: number, npc?: NPC): boolean {
    const t = this.map.getTerrainAt(tileX, tileY);
    if (t === null || !isWalkableTerrain(t)) return false;
    const key = `${tileX},${tileY}`;
    if (npc?.homeTowerId) {
      const home = this.towerHomes.get(npc.homeTowerId);
      if (home && key === `${home.x},${home.y}`) return true;
    }
    return !this.buildingTiles.has(key);
  }

  private move(npc: NPC, deltaMs: number): void {
    if (npc.targetTileX === null || npc.targetTileY === null) return;

    let goalX = npc.targetTileX;
    let goalY = npc.targetTileY;
    const path = this.paths.get(npc.id);
    if (path && path.length > 0) {
      goalX = path[0].x;
      goalY = path[0].y;
    }

    const dx = goalX - npc.tileX;
    const dy = goalY - npc.tileY;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist < 0.08) {
      npc.tileX = goalX;
      npc.tileY = goalY;
      if (path && path.length > 0) {
        path.shift();
        if (path.length === 0) this.paths.delete(npc.id);
      }

      const atFinal =
        Math.abs(npc.tileX - npc.targetTileX) < 0.12 &&
        Math.abs(npc.tileY - npc.targetTileY) < 0.12;

      if (atFinal) {
        if (
          npc.behavior === 'wandering' ||
          npc.behavior === 'to_flag' ||
          npc.behavior === 'to_loot' ||
          npc.behavior === 'resting'
        ) {
          if (npc.behavior === 'to_loot' && this.lootSystem && this.resources) {
            const got = this.lootSystem.tryPickup(
              npc.tileX,
              npc.tileY,
              this.resources
            );
            if (got > 0) {
              this.combatVfx?.showDamageNumber(
                npc.tileX,
                npc.tileY,
                `+${got}g`,
                '#ffd166',
                14
              );
            }
          }
          if (npc.behavior === 'to_flag') {
            this.checkPoiAt(npc);
          }
          npc.targetTileX = null;
          npc.targetTileY = null;
          this.paths.delete(npc.id);
          if (
            npc.behavior === 'to_flag' ||
            npc.behavior === 'to_loot' ||
            npc.behavior === 'resting'
          ) {
            this.adoptBehavior(npc, 'idle');
          }
        }
        if (npc.behavior === 'engaging') {
          npc.targetTileX = null;
          npc.targetTileY = null;
          this.paths.delete(npc.id);
        }
      }
      return;
    }

    let speed = MOVE_SPEED;
    if (npc.behavior === 'fleeing') speed = FLEE_SPEED;
    if (npc.behavior === 'engaging' && npc.class === 'scout') speed = SCOUT_SPEED;
    if (npc.behavior === 'to_flag' && npc.personality === 'reckless') speed = MOVE_SPEED * 1.15;
    if (npc.behavior === 'to_loot') speed = MOVE_SPEED * 1.1;

    const terrain = this.map.getTerrainAt(
      Math.floor(npc.tileX),
      Math.floor(npc.tileY)
    );
    speed *= forestSpeedMultiplier(terrain, isRangerNpcClass(npc.class));

    moveToward(npc, goalX, goalY, speed, deltaMs, (x, y) =>
      this.canWalkTile(x, y, npc)
    );
  }

  private checkPoiAt(npc: NPC): void {
    if (!this.poiSystem) return;
    const tx = Math.floor(npc.tileX);
    const ty = Math.floor(npc.tileY);
    const poi = this.poiSystem.getAt(tx, ty);
    if (!poi || poi.discovered) return;
    const discovered = this.poiSystem.discover(poi.id);
    if (discovered) this.onPoiDiscovered?.(poi.id);
  }

  private atTarget(npc: NPC): boolean {
    if (npc.targetTileX === null || npc.targetTileY === null) return true;
    const dx = npc.targetTileX - npc.tileX;
    const dy = npc.targetTileY - npc.tileY;
    return Math.sqrt(dx * dx + dy * dy) < 0.1;
  }

  private accentForNpc(npc: NPC): number {
    if (npc.homeTowerId) return 0xb8c0ff;
    return BEHAVIOR_TINT[npc.behavior] ?? 0xa8dadc;
  }

  private setBehaviorTint(npc: NPC): void {
    const container = this.sprites.get(npc.id);
    if (!container) return;
    const glow = container.getAt(0) as Phaser.GameObjects.Arc;
    if (glow?.setFillStyle) {
      glow.setFillStyle(this.accentForNpc(npc), 0.35);
    }
  }

  private pulseAttack(npc: NPC): void {
    const container = this.sprites.get(npc.id);
    if (!container) return;
    this.scene.tweens.killTweensOf(container);
    container.setScale(1);
    this.scene.tweens.add({
      targets: container,
      scaleX: 1.08,
      scaleY: 1.08,
      duration: 120,
      yoyo: true,
      ease: 'Sine.easeOut',
    });
  }

  private renderNpc(npc: NPC): void {
    ensurePortraitTexture(this.scene.textures, npc.name, npc.class);
    const pos = this.map.worldPositionAt(npc.tileX, npc.tileY);
    const depth = this.map.depthAt(
      Math.floor(npc.tileX),
      Math.floor(npc.tileY)
    ) + 4;
    const footY = -10;

    const container = this.scene.add.container(pos.x, pos.y);
    const glow = this.scene.add.circle(0, footY, 17, this.accentForNpc(npc), 0.35);
    const img = this.scene.add.image(0, footY, npc.portraitKey);
    img.setDisplaySize(32, 32);
    img.setOrigin(0.5, 0.5);
    img.clearTint();
    const nameTag = createWorldLabel(
      this.scene,
      0,
      footY - 32,
      npc.name
    ).setOrigin(0.5, 1);
    container.add([glow, img, nameTag]);
    container.setDepth(depth);
    this.sprites.set(npc.id, container);
    this.displayPos.set(npc.id, { x: pos.x, y: pos.y });

    const hpGfx = this.scene.add.graphics();
    this.hpBars.set(npc.id, hpGfx);
    this.refreshHpBar(npc);
  }

  private refreshHpBar(npc: NPC): void {
    const bar = this.hpBars.get(npc.id);
    if (!bar || !npc.alive || !npc.isActive) {
      bar?.clear();
      return;
    }
    this.combatVfx?.drawHpBar(bar, npc.tileX, npc.tileY, npc.hp, npc.maxHp);
  }

  syncWorldLabels(cameraZoom: number): void {
    for (const container of this.sprites.values()) {
      for (const child of container.list) {
        if (child instanceof Phaser.GameObjects.Text) {
          configureWorldLabelText(child, cameraZoom);
        }
      }
    }
  }

  private syncSprite(npc: NPC, deltaMs: number): void {
    const container = this.sprites.get(npc.id);
    if (!container) return;
    const target = this.map.worldPositionAt(npc.tileX, npc.tileY);
    let smooth = this.displayPos.get(npc.id);
    if (!smooth) {
      smooth = { x: target.x, y: target.y };
      this.displayPos.set(npc.id, smooth);
    }
    lerpSmoothScreenPos(smooth, target.x, target.y, deltaMs);
    container.setPosition(smooth.x, smooth.y);
    container.setDepth(
      this.map.depthAt(Math.round(npc.tileX), Math.round(npc.tileY)) + 4
    );
    this.refreshHpBar(npc);
  }
}

function tileDistance(npc: NPC, enemy: EnemySnapshot): number {
  return Math.abs(npc.tileX - enemy.tileX) + Math.abs(npc.tileY - enemy.tileY);
}

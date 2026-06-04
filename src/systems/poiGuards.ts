import Phaser from 'phaser';
import { inMapBounds } from '@/iso/coords';
import { tileRand } from '@/graphics/terrainVisual';
import type { RaidEnemy } from './raids';
import type { MapSystem } from './map';
import type { NpcSystem } from './npcs';
import type { WorldPoi } from '@/world/poi';
import { moveTowardCardinal } from '@/utils/gridMovement';
import {
  lerpSmoothScreenPos,
  type SmoothScreenPos,
} from '@/utils/smoothWorldPos';
import {
  ENEMY_KINDS,
  resolveEnemyHp,
  resolveEnemySpeed,
  type EnemyKind,
} from '@/entities/Enemy';
import { forestSpeedMultiplier, isWalkableForEnemy } from '@/world/terrain';
import { isLandTerrain } from '@/world/terrain';

const ORBIT_RADIUS = 2.3;
const PATROL_MAX = 3.6;
const ORBIT_SPEED = 0.00135;
const PROVOKE_RANGE = 9;
const MENACE_RANGE = 5;
const LURK_MIN_MS = 700;
const LURK_MAX_MS = 1600;
const POI_GUARD_KINDS: EnemyKind[] = ['wolf', 'raider', 'brute'];

type GuardMood = 'orbit' | 'prowl' | 'provoke' | 'lurk';

interface GuardMind {
  mood: GuardMood;
  orbitAngle: number;
  targetX: number;
  targetY: number;
  lurkMs: number;
  phase: number;
}

let guardCounter = 0;

function clampNearHome(
  homeX: number,
  homeY: number,
  tx: number,
  ty: number,
  maxR: number
): { x: number; y: number } {
  const dx = tx - homeX;
  const dy = ty - homeY;
  const d = Math.hypot(dx, dy);
  if (d <= maxR) return { x: tx, y: ty };
  const s = maxR / d;
  return { x: homeX + dx * s, y: homeY + dy * s };
}

/** Peace-time sentinels that prowl and circle POIs, provoking nearby heroes. */
export class PoiGuardSystem {
  private guards: RaidEnemy[] = [];
  private sprites = new Map<string, Phaser.GameObjects.Container>();
  private displayPos = new Map<string, SmoothScreenPos>();
  private guardHome = new Map<string, { x: number; y: number }>();
  private mind = new Map<string, GuardMind>();

  constructor(
    private scene: Phaser.Scene,
    private map: MapSystem,
    private npcSystem: NpcSystem
  ) {}

  spawnForPois(
    pois: WorldPoi[],
    townReachable: boolean[][],
    seed: number
  ): void {
    this.clear();
    for (let i = 0; i < pois.length; i++) {
      const poi = pois[i];
      const count =
        poi.kind === 'relic'
          ? 2
          : tileRand(poi.tileX, poi.tileY, seed + i) < 0.4
            ? 2
            : 1;

      for (let g = 0; g < count; g++) {
        const spawn = this.pickSpawnNear(
          poi,
          townReachable,
          seed + i * 17 + g * 31
        );
        if (!spawn) continue;

        const kind =
          POI_GUARD_KINDS[(seed + i + g) % POI_GUARD_KINDS.length];
        const stats = ENEMY_KINDS[kind];
        const guard: RaidEnemy = {
          id: `poi_guard_${guardCounter++}`,
          tileX: spawn.x,
          tileY: spawn.y,
          hp: resolveEnemyHp(28, kind),
          maxHp: resolveEnemyHp(28, kind),
          kind,
          dmgNpcPerSec: stats.dmgNpcPerSec * 0.65,
          dmgBuildingPerSec: 0,
          speed: resolveEnemySpeed(kind) * 0.85,
        };
        const home = { x: poi.tileX, y: poi.tileY };
        this.guardHome.set(guard.id, home);
        this.guards.push(guard);
        this.renderGuard(guard);

        const orbitAngle =
          tileRand(poi.tileX, poi.tileY, seed + i + g * 7) * Math.PI * 2;
        const ring = ORBIT_RADIUS + g * 0.35;
        this.mind.set(guard.id, {
          mood: 'orbit',
          orbitAngle,
          targetX: home.x + Math.cos(orbitAngle) * ring,
          targetY: home.y + Math.sin(orbitAngle) * ring,
          lurkMs: 0,
          phase: tileRand(spawn.x, spawn.y, seed + g) * Math.PI * 2,
        });
      }
    }
  }

  getAliveGuards(): RaidEnemy[] {
    return this.guards.filter((g) => g.hp > 0);
  }

  update(deltaMs: number, raidActive: boolean): void {
    if (raidActive) return;

    for (const guard of this.guards) {
      if (guard.hp <= 0) continue;
      this.thinkGuard(guard, deltaMs);
      this.moveGuard(guard, deltaMs);
      this.heroesAttackGuard(guard);
      this.guardMelee(guard, deltaMs);
      this.syncSprite(guard, deltaMs);
    }

    for (const g of [...this.guards]) {
      if (g.hp <= 0) this.onGuardKilled(g.id);
    }
  }

  private heroesAttackGuard(guard: RaidEnemy): void {
    const now = this.scene.time.now;
    for (const npc of this.npcSystem.getNpcs()) {
      if (!npc.alive || !npc.isActive || npc.behavior !== 'engaging') continue;
      if (npc.engageTargetId !== guard.id) continue;
      const dmg = this.npcSystem.tryNpcAttack(npc, guard, now);
      if (dmg > 0) {
        guard.hp -= dmg;
        if (guard.hp <= 0) npc.stats.kills++;
      }
    }
  }

  private guardMelee(guard: RaidEnemy, deltaMs: number): void {
    for (const npc of this.npcSystem.getNpcs()) {
      if (!npc.alive || !npc.isActive) continue;
      const dist =
        Math.abs(npc.tileX - guard.tileX) + Math.abs(npc.tileY - guard.tileY);
      if (dist > 1.4) continue;
      this.npcSystem.damageNpc(
        npc,
        guard.dmgNpcPerSec * (deltaMs / 1000),
        'Site guard'
      );
    }
  }

  private thinkGuard(guard: RaidEnemy, deltaMs: number): void {
    const home = this.guardHome.get(guard.id);
    const state = this.mind.get(guard.id);
    if (!home || !state) return;

    if (state.lurkMs > 0) {
      state.lurkMs -= deltaMs;
      state.mood = 'lurk';
      return;
    }

    const hero = this.nearestActiveHero(guard);
    if (hero) {
      const dHero = Math.hypot(
        hero.tileX - guard.tileX,
        hero.tileY - guard.tileY
      );
      if (dHero <= PROVOKE_RANGE) {
        const menace =
          dHero <= MENACE_RANGE
            ? 0.55
            : 0.28 + 0.22 * (1 - dHero / PROVOKE_RANGE);
        let tx = guard.tileX + (hero.tileX - guard.tileX) * menace;
        let ty = guard.tileY + (hero.tileY - guard.tileY) * menace;
        const clamped = clampNearHome(home.x, home.y, tx, ty, PATROL_MAX);
        state.mood = 'provoke';
        state.targetX = clamped.x;
        state.targetY = clamped.y;
        return;
      }
    }

    const atTarget =
      Math.hypot(guard.tileX - state.targetX, guard.tileY - state.targetY) <
      0.32;
    if (atTarget && state.mood !== 'lurk') {
      state.mood = 'lurk';
      state.lurkMs =
        LURK_MIN_MS +
        tileRand(guard.tileX, guard.tileY, 61) * (LURK_MAX_MS - LURK_MIN_MS);
      return;
    }

    state.mood = 'orbit';
    state.orbitAngle += ORBIT_SPEED * deltaMs;
    const breathe = Math.sin(state.orbitAngle * 1.8) * 0.55;
    const radius = ORBIT_RADIUS + breathe;
    state.targetX = home.x + Math.cos(state.orbitAngle) * radius;
    state.targetY = home.y + Math.sin(state.orbitAngle) * radius;

    const distHome = Math.hypot(guard.tileX - home.x, guard.tileY - home.y);
    if (distHome > PATROL_MAX + 0.5) {
      state.mood = 'prowl';
      state.targetX = home.x;
      state.targetY = home.y;
    }
  }

  private nearestActiveHero(
    guard: RaidEnemy
  ): { tileX: number; tileY: number } | null {
    let best: { tileX: number; tileY: number } | null = null;
    let bestD = Infinity;
    for (const npc of this.npcSystem.getNpcs()) {
      if (!npc.alive || !npc.isActive) continue;
      const d = Math.hypot(npc.tileX - guard.tileX, npc.tileY - guard.tileY);
      if (d < bestD) {
        bestD = d;
        best = npc;
      }
    }
    return best;
  }

  private moveGuard(guard: RaidEnemy, deltaMs: number): void {
    const state = this.mind.get(guard.id);
    if (!state || state.lurkMs > 0) return;

    const terrain = this.map.getTerrainAt(
      Math.floor(guard.tileX),
      Math.floor(guard.tileY)
    );
    let speed =
      guard.speed * forestSpeedMultiplier(terrain, guard.kind === 'wolf');
    if (state.mood === 'provoke') speed *= 1.18;
    if (state.mood === 'prowl') speed *= 1.05;

    const canStep = (x: number, y: number) => {
      const t = this.map.getTerrainAt(x, y);
      return t !== null && isWalkableForEnemy(t, guard.kind);
    };

    moveTowardCardinal(
      guard,
      state.targetX,
      state.targetY,
      speed,
      deltaMs,
      canStep
    );
  }

  private pickSpawnNear(
    poi: WorldPoi,
    reachable: boolean[][],
    salt: number
  ): { x: number; y: number } | null {
    for (let attempt = 0; attempt < 24; attempt++) {
      const dx =
        Math.floor(tileRand(poi.tileX, poi.tileY, salt + attempt) * 7) - 3;
      const dy =
        Math.floor(tileRand(poi.tileY, poi.tileX, salt + attempt + 9) * 7) -
        3;
      const x = poi.tileX + dx;
      const y = poi.tileY + dy;
      if (!inMapBounds(x, y) || !reachable[y][x]) continue;
      const t = this.map.getTerrainAt(x, y);
      if (!t || !isLandTerrain(t)) continue;
      if (Math.abs(dx) + Math.abs(dy) < 2) continue;
      return { x, y };
    }
    return null;
  }

  private renderGuard(guard: RaidEnemy): void {
    const pos = this.map.worldPositionAt(guard.tileX, guard.tileY);
    const stats = ENEMY_KINDS[guard.kind];
    const container = this.scene.add.container(pos.x, pos.y);
    const half = stats.size / 2;
    const shape =
      stats.shape === 'circle'
        ? this.scene.add.circle(0, 0, half, stats.color)
        : this.scene.add.rectangle(0, 0, stats.size, stats.size, stats.color);
    if (stats.outline > 0) {
      shape.setStrokeStyle(stats.outline, stats.outlineColor);
    }
    container.add(shape);
    container.setDepth(this.stableDepth(guard));
    this.sprites.set(guard.id, container);
    this.displayPos.set(guard.id, { x: pos.x, y: pos.y });
  }

  private syncSprite(guard: RaidEnemy, deltaMs: number): void {
    const sprite = this.sprites.get(guard.id);
    if (!sprite) return;
    const target = this.map.worldPositionAt(guard.tileX, guard.tileY);
    let smooth = this.displayPos.get(guard.id);
    if (!smooth) {
      smooth = { x: target.x, y: target.y };
      this.displayPos.set(guard.id, smooth);
    }
    lerpSmoothScreenPos(smooth, target.x, target.y, deltaMs);
    sprite.setPosition(smooth.x, smooth.y);
    sprite.setDepth(this.stableDepth(guard));

    const state = this.mind.get(guard.id);
    const home = this.guardHome.get(guard.id);
    if (!state || !home) return;

    const now = this.scene.time.now;
    const pulseAmp =
      state.mood === 'provoke' ? 0.14 : state.mood === 'lurk' ? 0.09 : 0.04;
    const pulse = 1 + Math.sin(now * 0.009 + state.phase) * pulseAmp;
    let faceDx = state.targetX - guard.tileX;
    if (state.mood === 'lurk') {
      const hero = this.nearestActiveHero(guard);
      faceDx = hero
        ? hero.tileX - guard.tileX
        : home.x - guard.tileX;
    }
    const stats = ENEMY_KINDS[guard.kind];
    if (stats.shape === 'square') {
      sprite.setScale(faceDx >= 0 ? pulse : -pulse, pulse);
    } else {
      sprite.setScale(pulse, pulse);
    }
  }

  private stableDepth(guard: RaidEnemy): number {
    const tx = Math.round(guard.tileX);
    const ty = Math.round(guard.tileY);
    return this.map.depthAt(tx, ty) + 5;
  }

  onGuardKilled(id: string): void {
    const sprite = this.sprites.get(id);
    sprite?.destroy();
    this.sprites.delete(id);
    this.displayPos.delete(id);
    this.guardHome.delete(id);
    this.mind.delete(id);
    this.guards = this.guards.filter((g) => g.id !== id);
  }

  clear(): void {
    for (const s of this.sprites.values()) s.destroy();
    this.sprites.clear();
    this.displayPos.clear();
    this.guardHome.clear();
    this.mind.clear();
    this.guards = [];
  }
}

import Phaser from 'phaser';
import type { Building, BuildingType } from '@/entities/Building';
import { tileRand } from '@/graphics/terrainVisual';
import { approachTileForBuilding } from './taxCollectorPath';
import type { MapSystem } from './map';
import { moveTowardCardinal } from '@/utils/gridMovement';
import { lerpSmoothScreenPos } from '@/utils/smoothWorldPos';
import { forestSpeedMultiplier } from '@/world/terrain';

const MAX_ANIMALS = 5;
const MAX_CITIZENS = 4;
const LOGIC_INTERVAL_MS = 130;
const ARRIVE_DIST = 0.28;
const ANIMAL_SPEED = 1.05;
const CITIZEN_SPEED = 1.75;
const ANIMAL_WANDER_RADIUS = 2.4;
const CITIZEN_PAUSE_MS = 2800;

type AmbientKind = 'animal' | 'citizen';

type AnimalVariant = 'chicken' | 'sheep' | 'pig';

const ANIMAL_COLORS: Record<AnimalVariant, number> = {
  chicken: 0xd4a373,
  sheep: 0xe8ecef,
  pig: 0xf4acb7,
};

type AmbientAgent = {
  id: string;
  kind: AmbientKind;
  tileX: number;
  tileY: number;
  screenX: number;
  screenY: number;
  targetX: number;
  targetY: number;
  pauseMs: number;
  homeX: number;
  homeY: number;
  wanderRadius: number;
  variant: AnimalVariant;
  route: BuildingType[];
  routeIdx: number;
  homeTileX: number;
  homeTileY: number;
  gfx: Phaser.GameObjects.Container;
};

function buildingLayoutKey(buildings: Building[]): string {
  return buildings
    .filter((b) =>
      ['farm', 'house', 'market', 'castle'].includes(b.type)
    )
    .map((b) => `${b.type}@${b.tileX},${b.tileY}`)
    .join(';');
}

function pickAnimalVariant(seed: number, i: number): AnimalVariant {
  const r = tileRand(i, seed, 71);
  if (r < 0.4) return 'chicken';
  if (r < 0.75) return 'sheep';
  return 'pig';
}

/** Low-cost farm critters and town walkers (staggered logic, smoothed sprites). */
export class AmbientLifeSystem {
  private agents: AmbientAgent[] = [];
  private buildingTiles = new Set<string>();
  private layoutKey = '';
  private logicAcc = 0;
  private logicCursor = 0;
  private raidHidden = false;
  private worldSeed = 0;

  constructor(
    private scene: Phaser.Scene,
    private map: MapSystem
  ) {}

  reconcile(buildings: Building[], worldSeed: number): void {
    const key = buildingLayoutKey(buildings);
    if (key === this.layoutKey && this.agents.length > 0) return;
    this.layoutKey = key;
    this.worldSeed = worldSeed;
    this.syncBuildingTiles(buildings);

    for (const a of this.agents) a.gfx.destroy();
    this.agents = [];

    const farms = buildings.filter((b) => b.type === 'farm');
    const houses = buildings.filter((b) => b.type === 'house');
    const markets = buildings.filter((b) => b.type === 'market');

    const animalCount = Math.min(MAX_ANIMALS, Math.max(1, Math.ceil(farms.length * 0.6)));
    for (let i = 0; i < animalCount && i < farms.length; i++) {
      const farm = farms[i % farms.length];
      const spawn = this.approachNear(farm.tileX, farm.tileY, farm.tileX, farm.tileY);
      if (!spawn) continue;
      const agent = this.createAgent(
        `animal_${i}`,
        'animal',
        spawn.x,
        spawn.y,
        spawn.x,
        spawn.y,
        pickAnimalVariant(worldSeed, i),
        []
      );
      agent.wanderRadius = ANIMAL_WANDER_RADIUS;
      this.agents.push(agent);
    }

    const citizenCount = Math.min(
      MAX_CITIZENS,
      Math.max(houses.length > 0 ? 1 : 0, Math.floor(houses.length * 0.5))
    );
    for (let i = 0; i < citizenCount && houses.length > 0; i++) {
      const home = houses[i % houses.length];
      const route: BuildingType[] = ['house'];
      if (farms.length > 0) route.push('farm');
      if (markets.length > 0) route.push('market');
      const spawn = this.approachNear(home.tileX, home.tileY, home.tileX, home.tileY);
      if (!spawn) continue;
      const agent = this.createAgent(
        `citizen_${i}`,
        'citizen',
        spawn.x,
        spawn.y,
        spawn.x,
        spawn.y,
        'chicken',
        route
      );
      agent.homeTileX = home.tileX;
      agent.homeTileY = home.tileY;
      agent.routeIdx = 0;
      this.pickCitizenTarget(agent, buildings);
      this.agents.push(agent);
    }
  }

  setRaidHidden(hidden: boolean): void {
    this.raidHidden = hidden;
    for (const a of this.agents) {
      a.gfx.setVisible(!hidden);
      if (hidden) a.pauseMs = 1200;
    }
  }

  update(deltaMs: number, buildings: Building[]): void {
    if (this.agents.length === 0) return;

    this.syncBuildingTiles(buildings);
    this.logicAcc += deltaMs;

    while (this.logicAcc >= LOGIC_INTERVAL_MS) {
      this.logicAcc -= LOGIC_INTERVAL_MS;
      if (this.agents.length === 0) break;
      const agent = this.agents[this.logicCursor % this.agents.length];
      this.logicCursor++;
      if (!this.raidHidden) {
        this.stepAgent(agent, LOGIC_INTERVAL_MS, buildings);
      }
    }

    for (const agent of this.agents) {
      this.syncSprite(agent, deltaMs);
    }
  }

  destroy(): void {
    for (const a of this.agents) a.gfx.destroy();
    this.agents = [];
  }

  private syncBuildingTiles(buildings: Building[]): void {
    this.buildingTiles = new Set(
      buildings.map((b) => `${b.tileX},${b.tileY}`)
    );
  }

  private createAgent(
    id: string,
    kind: AmbientKind,
    x: number,
    y: number,
    homeX: number,
    homeY: number,
    variant: AnimalVariant,
    route: BuildingType[]
  ): AmbientAgent {
    const pos = this.map.worldPositionAt(x, y);
    const gfx = this.scene.add.container(pos.x, pos.y);
    if (kind === 'animal') {
      this.drawAnimal(gfx, variant);
    } else {
      this.drawCitizen(gfx, id);
    }
    gfx.setDepth(this.map.depthAt(Math.round(x), Math.round(y)) + 2);
    return {
      id,
      kind,
      tileX: x,
      tileY: y,
      screenX: pos.x,
      screenY: pos.y,
      targetX: x,
      targetY: y,
      pauseMs: 400 + tileRand(x, y, 60) * 1200,
      homeX,
      homeY,
      wanderRadius: ANIMAL_WANDER_RADIUS,
      variant,
      route,
      routeIdx: 0,
      homeTileX: Math.floor(homeX),
      homeTileY: Math.floor(homeY),
      gfx,
    };
  }

  private drawAnimal(
    gfx: Phaser.GameObjects.Container,
    variant: AnimalVariant
  ): void {
    const color = ANIMAL_COLORS[variant];
    if (variant === 'sheep') {
      const body = this.scene.add.ellipse(0, -2, 10, 7, color);
      const fluff = this.scene.add.ellipse(-2, -4, 4, 4, 0xffffff, 0.5);
      gfx.add([body, fluff]);
    } else if (variant === 'pig') {
      gfx.add(this.scene.add.ellipse(0, -2, 9, 6, color));
    } else {
      gfx.add(this.scene.add.ellipse(0, -2, 6, 5, color));
      gfx.add(
        this.scene.add.triangle(4, -4, 0, 0, 6, 0, 3, -4, 0xf0c987, 1)
      );
    }
  }

  private drawCitizen(
    gfx: Phaser.GameObjects.Container,
    id: string
  ): void {
    const hue = tileRand(id.length, id.charCodeAt(0), 62);
    const tunic =
      hue < 0.33 ? 0x6c757d : hue < 0.66 ? 0x5c7cfa : 0x8d6e63;
    const body = this.scene.add.rectangle(0, -4, 8, 12, tunic);
    const head = this.scene.add.circle(0, -12, 4, 0xffdab9);
    gfx.add([body, head]);
  }

  private stepAgent(
    agent: AmbientAgent,
    dt: number,
    buildings: Building[]
  ): void {
    if (agent.pauseMs > 0) {
      agent.pauseMs -= dt;
      if (agent.kind === 'animal' && agent.pauseMs <= 0) {
        this.pickAnimalTarget(agent);
      }
      if (agent.kind === 'citizen' && agent.pauseMs <= 0) {
        this.advanceCitizenRoute(agent, buildings);
      }
      return;
    }

    const dist = Math.hypot(
      agent.tileX - agent.targetX,
      agent.tileY - agent.targetY
    );
    if (dist < ARRIVE_DIST) {
      agent.pauseMs =
        agent.kind === 'animal'
          ? 1500 + tileRand(agent.tileX, agent.tileY, 61) * 2500
          : CITIZEN_PAUSE_MS + tileRand(agent.tileX, agent.tileY, 63) * 1400;
      return;
    }

    const speed =
      agent.kind === 'animal'
        ? ANIMAL_SPEED
        : CITIZEN_SPEED * this.terrainSpeed(agent);
    const canStep = (x: number, y: number) => this.map.isWalkable(x, y);
    moveTowardCardinal(
      agent,
      agent.targetX,
      agent.targetY,
      speed,
      dt,
      canStep
    );
  }

  private terrainSpeed(agent: AmbientAgent): number {
    const t = this.map.getTerrainAt(
      Math.floor(agent.tileX),
      Math.floor(agent.tileY)
    );
    return forestSpeedMultiplier(t);
  }

  private pickAnimalTarget(agent: AmbientAgent): void {
    const angle = tileRand(agent.tileX, agent.tileY, 64) * Math.PI * 2;
    const r = tileRand(agent.tileY, agent.tileX, 65) * agent.wanderRadius;
    agent.targetX = agent.homeX + Math.cos(angle) * r;
    agent.targetY = agent.homeY + Math.sin(angle) * r;
  }

  private advanceCitizenRoute(
    agent: AmbientAgent,
    buildings: Building[]
  ): void {
    agent.routeIdx = (agent.routeIdx + 1) % agent.route.length;
    this.pickCitizenTarget(agent, buildings);
  }

  private pickCitizenTarget(
    agent: AmbientAgent,
    buildings: Building[]
  ): void {
    const type = agent.route[agent.routeIdx];
    let tileX = agent.homeTileX;
    let tileY = agent.homeTileY;
    if (type !== 'house') {
      const candidates = buildings.filter((b) => b.type === type);
      if (candidates.length === 0) {
        agent.targetX = agent.homeX;
        agent.targetY = agent.homeY;
        return;
      }
      const pick =
        candidates[
          Math.floor(tileRand(agent.routeIdx, agent.tileY, 66) * candidates.length)
        ];
      tileX = pick.tileX;
      tileY = pick.tileY;
    }
    const spot = this.approachNear(tileX, tileY, agent.tileX, agent.tileY);
    if (spot) {
      agent.targetX = spot.x;
      agent.targetY = spot.y;
      if (type === 'house') {
        agent.homeX = spot.x;
        agent.homeY = spot.y;
      }
    }
  }

  private approachNear(
    tileX: number,
    tileY: number,
    fromX: number,
    fromY: number
  ): { x: number; y: number } | null {
    return approachTileForBuilding(
      this.map,
      this.buildingTiles,
      { tileX, tileY },
      fromX,
      fromY
    );
  }

  private syncSprite(agent: AmbientAgent, deltaMs: number): void {
    const target = this.map.worldPositionAt(agent.tileX, agent.tileY);
    const smooth = { x: agent.screenX, y: agent.screenY };
    lerpSmoothScreenPos(smooth, target.x, target.y, deltaMs, 12);
    agent.screenX = smooth.x;
    agent.screenY = smooth.y;
    agent.gfx.setPosition(agent.screenX, agent.screenY);
    agent.gfx.setDepth(
      this.map.depthAt(Math.round(agent.tileX), Math.round(agent.tileY)) + 2
    );
  }
}

import Phaser from 'phaser';
import { getMapScreenBounds } from '@/iso/coords';
import { createSimulation, type SimulationState } from '@/simulation';
import {
  growthMilestoneHint,
  marketDiscount,
  popCapacityFromBuildings,
} from '@/simulation/growth';
import { estimateGoldIncomePerSec } from '@/simulation/economyHud';
import { GUILD_BUILD_COST } from '@/simulation/guild';
import {
  prestigeSlotsFromReputation,
  nextPrestigeThreshold,
} from '@/simulation/prestige';
import { generateWorld } from '@/systems/procgen';
import { CombatVfx } from '@/systems/combatVfx';
import { MapSystem, isGuildPlacementMode, type PlacementMode } from '@/systems/map';
import { GUILD_HALL_LABELS, type GuildHallType } from '@/simulation/guildHalls';
import { BuildingSystem } from '@/systems/buildings';
import { FlagSystem, type PlacedFlag } from '@/systems/flags';
import { NpcSystem } from '@/systems/npcs';
import { TowerSystem } from '@/systems/towers';
import { RaidSystem } from '@/systems/raids';
import { TaxCollectorSystem, gateTileNearCastle } from '@/systems/taxCollector';
import {
  pickGuildHallSite,
  pickTowerSite,
  planAutopilotSpend,
} from '@/systems/autopilot';
import { LootDropSystem } from '@/systems/lootDrops';
import { attachDomWheelZoom } from '@/utils/domInput';
import type { ScreenPointer } from '@/systems/cameraInput';
import { SettlementSystem } from '@/systems/settlement';
import { GuildSystem } from '@/systems/guilds';
import type { Building } from '@/entities/Building';
import { FRONT_LABELS } from '@/utils/terrainConnectivity';
import { TOWER_COST } from '@/entities/Tower';
import { canUpgradeGuild, totalGuildHeroCapacity } from '@/simulation/guild';
import { tickReputationRecovery } from '@/simulation/reputation';
import { describeBuilding, getBuildingAt } from '@/simulation/buildingInfo';
import { describeTower, getTowerAt } from '@/simulation/towerInfo';
import {
  GAME_EVENTS,
  type RaidStartedPayload,
  type SimUpdatePayload,
  type StartGamePromptPayload,
} from '@/events/gameEvents';
import {
  canAffordPlacementMode,
  placementAffordMessage,
} from '@/ui/placementAfford';
import {
  flagResponseDelayMs,
  moraleEconomyMultiplier,
  moraleLabel,
} from '@/simulation/morale';
import { pointerInHudZone } from '@/ui/hudHitTest';
import { mapViewportInsets } from '@/ui/mapViewport';
import {
  centerCameraOnTile,
  isPanButton,
  panCamera,
  setPanFromDrag,
  shouldStartLeftDragPan,
  setCameraZoom,
  zoomCameraAtCenter,
  DEFAULT_ZOOM,
  zoomToFitViewport,
} from '@/systems/cameraInput';
import { PoiSystem } from '@/systems/poiSystem';
import { CloudLayer } from '@/systems/cloudLayer';
import {
  FLAG_PLACE_COST,
  FLAG_MOVE_COST,
  FLAG_REMOVE_COST,
} from '@/simulation/flagCosts';
import { spendGold } from '@/simulation/resources';
import { POI_REWARD_GOLD } from '@/world/poi';

export type { PlacementMode };

export class GameScene extends Phaser.Scene {
  private mapSystem!: MapSystem;
  private buildingSystem!: BuildingSystem;
  private flagSystem!: FlagSystem;
  private poiSystem!: PoiSystem;
  private cloudLayer!: CloudLayer;
  private npcSystem!: NpcSystem;
  private towerSystem!: TowerSystem;
  private raidSystem!: RaidSystem;
  private settlementSystem!: SettlementSystem;
  private guildSystem!: GuildSystem;
  private taxCollector!: TaxCollectorSystem;
  private lootSystem!: LootDropSystem;
  private combatVfx!: CombatVfx;
  private simulation!: SimulationState;
  private buildings: Building[] = [];
  private placementMode: PlacementMode = 'none';
  private isPanning = false;
  private panCandidate = false;
  private spaceHeld = false;
  private panStart = { x: 0, y: 0 };
  private cameraStart = { x: 0, y: 0 };
  private panKeys?: {
    up: Phaser.Input.Keyboard.Key;
    down: Phaser.Input.Keyboard.Key;
    left: Phaser.Input.Keyboard.Key;
    right: Phaser.Input.Keyboard.Key;
    w: Phaser.Input.Keyboard.Key;
    a: Phaser.Input.Keyboard.Key;
    s: Phaser.Input.Keyboard.Key;
    d: Phaser.Input.Keyboard.Key;
  };
  private hoverTile: { x: number; y: number } | null = null;
  private lastPrestigeSlots = -1;
  private autopilotEnabled = true;
  private gameOver = false;
  private selectedHeroId: string | null = null;
  /** Guards one-time bindings so scene.restart() (respawn) doesn't stack them. */
  private eventsBound = false;
  private autopilotTimerMs = 0;
  private lastRaidShelter = false;
  /** Seed to use on the next create() (set by respawn); undefined = random. */
  private pendingSeed?: number;
  private worldSeed = 0;
  private viewportFill!: Phaser.GameObjects.Rectangle;
  private gameOverDim?: Phaser.GameObjects.Rectangle;
  private waitingForStart = false;
  private pendingStartPrompt: StartGamePromptPayload | null = null;
  /** After the first start modal is dismissed, respawns skip it. */
  private static startModalCompleted = false;
  private goldTrack = { gold: 0, t: 0 };
  private castleTileFocus = { x: 24, y: 24 };
  private cameraViewportReady = false;
  private userAdjustedZoom = false;

  constructor() {
    super({ key: 'GameScene' });
  }

  create(): void {
    // scene.restart() (respawn) reuses this instance, so field initializers do
    // not re-run. Reset gameplay scalars explicitly or the new run inherits the
    // old one's state (e.g. gameOver=true would freeze update()).
    this.placementMode = 'none';
    this.gameOver = false;
    this.selectedHeroId = null;
    this.hoverTile = null;
    this.autopilotTimerMs = 0;
    this.lastPrestigeSlots = -1;
    this.goldTrack = { gold: 0, t: 0 };
    this.lastRaidShelter = false;
    this.isPanning = false;
    this.panCandidate = false;
    this.spaceHeld = false;
    this.waitingForStart = false;
    this.pendingStartPrompt = null;

    this.simulation = createSimulation();
    const world = generateWorld(this.pendingSeed);
    this.pendingSeed = undefined;
    this.worldSeed = world.seed;
    this.buildings = world.buildings;
    this.simulation.resources.populationCapacity = popCapacityFromBuildings(
      this.buildings
    );

    this.mapSystem = new MapSystem(
      this,
      world.terrain,
      world.townReachable,
      world.invasionFronts,
      world.heights,
      world.seaLevel
    );
    this.combatVfx = new CombatVfx(this, this.mapSystem);
    this.buildingSystem = new BuildingSystem(this, this.mapSystem);
    this.buildingSystem.setCombatVfx(this.combatVfx);
    this.buildingSystem.spawnAll(this.buildings);

    this.flagSystem = new FlagSystem(this, this.mapSystem);
    this.poiSystem = new PoiSystem(this, this.mapSystem);
    this.poiSystem.setPois(world.pois);
    this.cloudLayer = new CloudLayer(
      this,
      this.mapSystem,
      48,
      48,
      world.seed
    );
    this.npcSystem = new NpcSystem(this, this.mapSystem);
    this.npcSystem.setPoiSystem(this.poiSystem);
    this.npcSystem.setOnPoiDiscovered((poiId) => {
      const poi = this.poiSystem.getPois().find((p) => p.id === poiId);
      if (!poi) return;
      const reward = POI_REWARD_GOLD[poi.kind];
      this.simulation.resources.gold += reward;
      this.events.emit(
        GAME_EVENTS.autopilotPlaced,
        `Discovered ${poi.kind}: +${reward}g`
      );
      this.syncUI();
    });
    this.towerSystem = new TowerSystem(
      this,
      this.mapSystem,
      this.npcSystem
    );
    this.npcSystem.setCombatVfx(this.combatVfx);
    this.towerSystem.setCombatVfx(this.combatVfx);

    const castle = world.buildings.find((b) => b.type === 'castle')!;
    this.npcSystem.setCastleTile({ x: castle.tileX, y: castle.tileY });
    const graveyard = world.buildings.find((b) => b.type === 'graveyard');
    this.npcSystem.setGraveyardTile(
      graveyard ? { x: graveyard.tileX, y: graveyard.tileY } : null
    );

    this.settlementSystem = new SettlementSystem(
      this.mapSystem,
      this.buildingSystem,
      world.castleTile
    );
    this.guildSystem = new GuildSystem(
      this.mapSystem,
      this.buildingSystem,
      this.npcSystem
    );

    this.raidSystem = new RaidSystem(
      this,
      this.mapSystem,
      this.npcSystem,
      this.buildingSystem,
      this.towerSystem,
      world.castleTile
    );

    this.lootSystem = new LootDropSystem(this, this.mapSystem);
    this.npcSystem.setLootContext(this.lootSystem, this.simulation.resources);
    this.raidSystem.setLootSystem(this.lootSystem);

    this.npcSystem.setOnBehaviorChange(() => this.syncUI());
    this.npcSystem.setOnHeroFallen(() => {
      this.buildingSystem.setGraveyardCount(
        this.buildings,
        this.npcSystem.getMemorials().length
      );
      this.events.emit(GAME_EVENTS.heroFallen);
      this.syncUI();
    });
    this.raidSystem.setOnRaidEnd(() => {
      this.syncPrestige();
      this.syncUI();
    });
    this.raidSystem.startPeriodicRaids();

    this.taxCollector = new TaxCollectorSystem(
      this,
      this.mapSystem,
      world.castleTile,
      this.buildings
    );

    this.viewportFill = this.add
      .rectangle(0, 0, 1, 1, 0x1a1a2e, 1)
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0)
      .setDepth(-10_000);
    this.castleTileFocus = world.castleTile;
    this.setupCamera();
    this.layoutViewport();
    this.scale.on('resize', () => this.layoutViewport());
    this.setupInput();

    // Bind cross-scene commands and DOM listeners exactly once. The Scene
    // instance (and its event emitter) survives scene.restart(), so re-binding
    // on respawn would stack duplicate handlers and leak wheel listeners.
    if (!this.eventsBound) {
      this.eventsBound = true;
      this.bindSceneEvents();
    }

    const startTiles = new Set(
      this.buildings.map((b) => `${b.tileX},${b.tileY}`)
    );
    const heroStart = gateTileNearCastle(
      this.mapSystem,
      startTiles,
      world.castleTile
    );
    // Starter militia is bold (reckless nerve) but still retreats when badly hurt.
    this.npcSystem.spawnAt(heroStart.x, heroStart.y, true, 'militia', 'reckless');

    this.syncPrestige();
    this.syncUI();
    console.log(`World seed: ${world.seed}`, world.invasionFronts);

    if (!GameScene.startModalCompleted) {
      this.waitingForStart = true;
      this.pendingStartPrompt = { previewSeed: world.seed };
    }

    if (!this.scene.isActive('UIScene')) {
      this.scene.launch('UIScene');
    }
  }

  /** Called from the start-game modal (first boot or new seed). */
  beginPlay(seed?: number): void {
    GameScene.startModalCompleted = true;
    this.pendingStartPrompt = null;
    const needsRestart =
      seed !== undefined && seed !== this.worldSeed;
    if (needsRestart) {
      this.pendingSeed = seed;
      this.waitingForStart = false;
      this.scene.restart();
      return;
    }
    this.waitingForStart = false;
  }

  isWaitingForStart(): boolean {
    return this.waitingForStart;
  }

  getPendingStartPrompt(): StartGamePromptPayload | null {
    if (!this.waitingForStart || GameScene.startModalCompleted) return null;
    return this.pendingStartPrompt;
  }

  /** One-time bindings (see `eventsBound` guard in create). */
  private bindSceneEvents(): void {
    attachDomWheelZoom(this.game, (point, deltaY) =>
      this.zoomFromWheel(point, deltaY)
    );

    this.events.on(GAME_EVENTS.setPlacementMode, (mode: PlacementMode) => {
      if (mode !== 'none') {
        const discount = marketDiscount(this.buildings);
        const towerCost = this.towerSystem.getEffectiveCost(
          TOWER_COST,
          discount
        );
        const gold = this.simulation.resources.gold;
        if (
          !canAffordPlacementMode(mode, gold, towerCost, GUILD_BUILD_COST)
        ) {
          this.events.emit(
            GAME_EVENTS.placementFailed,
            placementAffordMessage(mode, towerCost, GUILD_BUILD_COST)
          );
          return;
        }
      }
      this.placementMode = mode;
      this.syncUI();
    });
    this.events.on(GAME_EVENTS.cancelPlacement, () => {
      this.placementMode = 'none';
      this.mapSystem.clearPlacementPreview();
      this.syncUI();
    });
    this.events.on(GAME_EVENTS.upgradeGuildClick, () => {
      const tile = this.mapSystem.getSelectedTile();
      if (tile) this.tryUpgradeHallAt(tile.x, tile.y);
    });
    this.events.on(GAME_EVENTS.autopilotToggle, (enabled: boolean) => {
      this.autopilotEnabled = enabled;
      this.autopilotTimerMs = 0;
    });
    this.events.on(GAME_EVENTS.raidStarted, (payload: RaidStartedPayload) => {
      this.mapSystem.flashEventTile(payload.tileX, payload.tileY, payload.isMajor);
    });
  }

  private hudDims(): { w: number; h: number } {
    return { w: this.scale.width, h: this.scale.height };
  }

  private syncPrestige(): void {
    // Fieldable heroes = reputation prestige slots PLUS the capacity of every
    // guild hall you've paid for. Without the hall term, a recruited hero would
    // sit dormant until reputation rose — making early halls a dead purchase.
    const slots =
      prestigeSlotsFromReputation(this.simulation.reputation) +
      totalGuildHeroCapacity(this.buildings);
    if (slots !== this.lastPrestigeSlots) {
      this.npcSystem.syncPrestigeVisibility(slots);
      this.lastPrestigeSlots = slots;
    }
  }

  private updateKeyboardPan(delta: number): void {
    const keys = this.panKeys;
    if (!keys) return;
    const speed = (420 * delta) / 1000;
    let dx = 0;
    let dy = 0;
    if (keys.w.isDown || keys.up.isDown) dy -= speed;
    if (keys.s.isDown || keys.down.isDown) dy += speed;
    if (keys.a.isDown || keys.left.isDown) dx -= speed;
    if (keys.d.isDown || keys.right.isDown) dx += speed;
    if (dx !== 0 || dy !== 0) {
      panCamera(this.cameras.main, dx, dy);
    }
  }

  private setupCamera(): void {
    const cam = this.cameras.main;
    const bounds = getMapScreenBounds(200);
    cam.setBounds(bounds.x, bounds.y, bounds.width, bounds.height);
    cam.setZoom(DEFAULT_ZOOM);
  }

  /** Match camera to play area between HUD gutters (map does not draw under panels). */
  private layoutViewport(): void {
    const w = this.scale.width;
    const h = this.scale.height;
    const cam = this.cameras.main;
    const vp = mapViewportInsets(w, h);

    const preserveCenter = this.cameraViewportReady;
    const worldCx = preserveCenter
      ? cam.scrollX + cam.width / (2 * cam.zoom)
      : 0;
    const worldCy = preserveCenter
      ? cam.scrollY + cam.height / (2 * cam.zoom)
      : 0;

    cam.setViewport(vp.left, vp.top, vp.width, vp.height);

    if (!this.cameraViewportReady) {
      centerCameraOnTile(cam, this.castleTileFocus.x, this.castleTileFocus.y);
      this.cameraViewportReady = true;
    } else {
      cam.setScroll(
        worldCx - cam.width / (2 * cam.zoom),
        worldCy - cam.height / (2 * cam.zoom)
      );
    }

    if (!this.userAdjustedZoom) {
      const fitZoom = zoomToFitViewport(vp.width, vp.height);
      setCameraZoom(cam, fitZoom);
      if (!preserveCenter) {
        centerCameraOnTile(cam, this.castleTileFocus.x, this.castleTileFocus.y);
      }
    }

    this.viewportFill.setPosition(w / 2, h / 2);
    this.viewportFill.setSize(w, h);
  }

  zoomFromWheel(pointer: ScreenPointer, deltaY: number): void {
    if (pointerInHudZone(pointer.x, pointer.y, this.hudDims())) return;
    this.userAdjustedZoom = true;
    zoomCameraAtCenter(this.cameras.main, deltaY);
  }

  setZoomLevel(zoom: number): void {
    this.userAdjustedZoom = true;
    setCameraZoom(this.cameras.main, zoom);
    this.syncUI();
  }

  private setupInput(): void {
    this.input.mouse?.disableContextMenu();
    const kb = this.input.keyboard;
    const spaceKey = kb?.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    spaceKey?.on('down', () => {
      this.spaceHeld = true;
    });
    spaceKey?.on('up', () => {
      this.spaceHeld = false;
    });

    if (kb) {
      this.panKeys = kb.addKeys({
        up: Phaser.Input.Keyboard.KeyCodes.UP,
        down: Phaser.Input.Keyboard.KeyCodes.DOWN,
        left: Phaser.Input.Keyboard.KeyCodes.LEFT,
        right: Phaser.Input.Keyboard.KeyCodes.RIGHT,
        w: 'W',
        a: 'A',
        s: 'S',
        d: 'D',
      }) as GameScene['panKeys'];
    }

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (pointerInHudZone(pointer.x, pointer.y, this.hudDims())) return;

      this.panStart = { x: pointer.x, y: pointer.y };
      this.cameraStart = {
        x: this.cameras.main.scrollX,
        y: this.cameras.main.scrollY,
      };

      if (isPanButton(pointer) || (pointer.leftButtonDown() && this.spaceHeld)) {
        this.isPanning = true;
        this.panCandidate = false;
        return;
      }

      if (pointer.leftButtonDown()) {
        this.panCandidate = true;
      }
    });

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (
        this.panCandidate &&
        !this.isPanning &&
        pointer.leftButtonDown() &&
        !pointerInHudZone(pointer.x, pointer.y, this.hudDims())
      ) {
        const dx = pointer.x - this.panStart.x;
        const dy = pointer.y - this.panStart.y;
        if (shouldStartLeftDragPan(pointer, this.spaceHeld, dx, dy)) {
          this.isPanning = true;
        }
      }

      if (this.isPanning && pointer.isDown) {
        setPanFromDrag(
          this.cameras.main,
          pointer.x - this.panStart.x,
          pointer.y - this.panStart.y,
          this.cameraStart.x,
          this.cameraStart.y
        );
        return;
      }

      if (!pointerInHudZone(pointer.x, pointer.y, this.hudDims())) {
        this.updateHoverTile(pointer);
      }
    });

    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      const wasPanning = this.isPanning;
      this.isPanning = false;
      this.panCandidate = false;

      if (wasPanning) return;
      if (pointerInHudZone(pointer.x, pointer.y, this.hudDims())) return;
      if (isPanButton(pointer)) return;
      this.handleTileClick(pointer);
    });

  }

  private updateHoverTile(pointer: Phaser.Input.Pointer): void {
    this.cloudLayer?.updateHover(pointer.x, pointer.y);
    const iso = this.mapSystem.screenToTile(pointer.worldX, pointer.worldY);
    if (this.hoverTile?.x === iso.x && this.hoverTile?.y === iso.y) return;
    this.hoverTile = iso;

    if (this.placementMode !== 'none') {
      this.mapSystem.clearHoverTile();
      this.mapSystem.showPlacementPreview(iso.x, iso.y, this.placementMode);
      this.events.emit(GAME_EVENTS.placementHover, {
        tile: iso,
        validity: this.mapSystem.getPlacementValidity(iso.x, iso.y, this.placementMode),
      });
    } else {
      this.mapSystem.clearPlacementPreview();
      if (this.hasElementAt(iso.x, iso.y)) {
        this.mapSystem.setHoverTile(iso.x, iso.y);
      } else {
        this.mapSystem.clearHoverTile();
      }
    }
  }

  /** True if any interactive map element occupies the given tile. */
  private hasElementAt(tileX: number, tileY: number): boolean {
    if (getBuildingAt(this.buildings, tileX, tileY)) return true;
    if (getTowerAt(this.towerSystem.getTowers(), tileX, tileY)) return true;
    const onTile = (e: { tileX: number; tileY: number }) =>
      Math.floor(e.tileX) === tileX && Math.floor(e.tileY) === tileY;
    if (this.npcSystem.getNpcs().some((n) => n.alive && onTile(n))) return true;
    if (this.raidSystem.getAliveEnemies().some(onTile)) return true;
    if (this.poiSystem.getAt(tileX, tileY)) return true;
    return false;
  }

  private handleTileClick(pointer: Phaser.Input.Pointer): void {
    const iso = this.mapSystem.screenToTile(pointer.worldX, pointer.worldY);
    const building = getBuildingAt(this.buildings, iso.x, iso.y);
    const tower = getTowerAt(this.towerSystem.getTowers(), iso.x, iso.y);
    const hero = this.npcSystem
      .getActiveNpcs()
      .find(
        (n) => Math.floor(n.tileX) === iso.x && Math.floor(n.tileY) === iso.y
      );
    if (hero) this.selectedHeroId = hero.id;
    this.mapSystem.setSelectedTile(iso.x, iso.y, {
      isBuilding: !!(building || tower),
    });
    this.mapSystem.clearPlacementPreview();

    if (this.placementMode === 'explore' || this.placementMode === 'hunt') {
      const mode = this.placementMode;
      const existing = this.flagSystem.getAt(iso.x, iso.y);
      const gold = this.simulation.resources.gold;
      if (existing) {
        if (gold >= FLAG_MOVE_COST) {
          spendGold(this.simulation.resources, FLAG_MOVE_COST);
          this.flagSystem.move(existing.id, iso.x, iso.y);
          this.assignFlagToHeroes(existing);
          this.events.emit(
            GAME_EVENTS.autopilotPlaced,
            `Flag moved (−${FLAG_MOVE_COST}g)`
          );
        } else {
          this.events.emit(GAME_EVENTS.placementFailed, `Move flag costs ${FLAG_MOVE_COST}g`);
        }
      } else {
        const cost = FLAG_PLACE_COST[mode];
        if (gold >= cost) {
          spendGold(this.simulation.resources, cost);
          const flag = this.flagSystem.place(mode, iso.x, iso.y);
          if (flag) {
            this.assignFlagToHeroes(flag);
            this.events.emit(
              GAME_EVENTS.autopilotPlaced,
              `${mode} flag placed (−${cost}g)`
            );
          }
        } else {
          this.events.emit(
            GAME_EVENTS.placementFailed,
            placementAffordMessage(mode, 0, 0)
          );
        }
      }
      this.placementMode = 'none';
    } else if (this.placementMode === 'tower') {
      const discount = marketDiscount(this.buildings);
      const placed = this.towerSystem.tryPlace(
        this.simulation.resources,
        iso.x,
        iso.y,
        discount
      );
      if (!placed) {
        this.events.emit(GAME_EVENTS.placementFailed, 'Cannot place tower here');
      }
      this.placementMode = 'none';
    } else if (isGuildPlacementMode(this.placementMode)) {
      const hallType = this.placementMode as GuildHallType;
      const hall = this.guildSystem.tryPlaceHall(
        this.simulation.resources,
        this.buildings,
        iso.x,
        iso.y,
        hallType
      );
      if (hall) {
        this.guildSystem.recruitForHall(hall);
        this.syncPrestige();
      } else {
        this.events.emit(
          GAME_EVENTS.placementFailed,
          `${GUILD_HALL_LABELS[hallType]} costs ${GUILD_BUILD_COST}g`
        );
      }
      this.placementMode = 'none';
    } else {
      const flag = this.flagSystem.getAt(iso.x, iso.y);
      if (flag && this.simulation.resources.gold >= FLAG_REMOVE_COST) {
        spendGold(this.simulation.resources, FLAG_REMOVE_COST);
        this.flagSystem.removeAt(iso.x, iso.y);
        this.events.emit(
          GAME_EVENTS.autopilotPlaced,
          `Flag removed (−${FLAG_REMOVE_COST}g)`
        );
      }
    }

    this.syncUI();
    const towerNow =
      !building ? getTowerAt(this.towerSystem.getTowers(), iso.x, iso.y) : null;
    this.events.emit(GAME_EVENTS.tileSelected, {
      x: iso.x,
      y: iso.y,
      building: building
        ? describeBuilding(
            building,
            this.simulation.resources,
            this.buildings,
            this.npcSystem.getMemorials().length
          )
        : null,
      tower: towerNow
        ? describeTower(
            towerNow,
            this.npcSystem.getDefenderForTower(towerNow.id)
          )
        : null,
    });
  }

  private tryUpgradeHallAt(tileX: number, tileY: number): void {
    const hall = this.guildSystem.getHallAt(this.buildings, tileX, tileY);
    if (!hall) return;
    if (this.guildSystem.tryUpgradeHall(this.simulation.resources, this.buildings, tileX, tileY)) {
      this.syncPrestige();
      this.syncUI();
    } else if (canUpgradeGuild(hall, this.simulation.resources)) {
      this.events.emit(GAME_EVENTS.placementFailed, 'Not enough gold to upgrade hall');
    }
  }

  private assignFlagToHeroes(flag: PlacedFlag): void {
    const count = this.npcSystem.assignFlagToAll(flag, this.simulation.morale);
    if (count > 0) {
      this.events.emit(GAME_EVENTS.flagBroadcast, { count, type: flag.type });
    } else {
      this.events.emit(GAME_EVENTS.placementFailed, 'No active heroes to answer flag');
    }
  }

  update(time: number, delta: number): void {
    if (this.gameOver || this.waitingForStart) return;

    if (!this.raidSystem.isActive()) {
      tickReputationRecovery(this.simulation.reputation, delta);
    }

    this.updateKeyboardPan(delta);

    const placed = this.settlementSystem.update(
      delta,
      this.simulation.resources,
      this.buildings,
      this.towerSystem.getTowers(),
      this.simulation.morale
    );
    const castle = this.buildings.find((b) => b.type === 'castle')!;
    const castleTile = { x: castle.tileX, y: castle.tileY };
    const raidShelter =
      this.raidSystem.isActive() || this.raidSystem.isTelegraphing();
    if (raidShelter !== this.lastRaidShelter) {
      this.taxCollector.setRaidActive(raidShelter, castleTile);
      this.lastRaidShelter = raidShelter;
    }
    this.taxCollector.update(
      delta,
      this.buildings,
      castleTile,
      this.simulation.resources
    );
    if (placed) this.syncUI();

    if (Math.floor(time / 500) !== Math.floor((time - delta) / 500)) {
      this.syncUI();
    }

    this.syncPrestige();
    this.npcSystem.setBuildingOccupancy(
      this.buildings,
      this.towerSystem.getTowers()
    );

    const enemies = this.raidSystem.getAliveEnemies();
    this.npcSystem.update(delta, enemies);
    this.raidSystem.update(
      delta,
      this.buildings,
      this.npcSystem.getNpcs(),
      this.towerSystem.getTowers(),
      this.simulation.reputation,
      this.simulation.morale
    );
    this.buildingSystem.syncHpBars(this.buildings);
    this.checkCastleFallen();

    if (
      this.autopilotEnabled &&
      !raidShelter &&
      this.placementMode === 'none'
    ) {
      this.autopilotTimerMs -= delta;
      if (this.autopilotTimerMs <= 0) {
        this.autopilotTimerMs = 3000;
        this.runAutopilotTick();
      }
    }
  }

  private runAutopilotTick(): void {
    const discount = marketDiscount(this.buildings);
    const towerCost = this.towerSystem.getEffectiveCost(TOWER_COST, discount);
    const gold = this.simulation.resources.gold;
    const castle = this.buildings.find((b) => b.type === 'castle');
    if (!castle) return;

    const ctx = {
      map: this.mapSystem,
      buildings: this.buildings,
      towers: this.towerSystem.getTowers(),
      castleTile: { x: castle.tileX, y: castle.tileY },
    };

    const plan = planAutopilotSpend(ctx, gold, GUILD_BUILD_COST, towerCost);
    if (!plan) return;

    if (plan.action === 'tower' && gold >= towerCost) {
      const site = pickTowerSite(ctx);
      if (
        site &&
        this.towerSystem.tryPlace(
          this.simulation.resources,
          site.x,
          site.y,
          discount
        )
      ) {
        this.events.emit(
          GAME_EVENTS.autopilotPlaced,
          `Autopilot: tower at (${site.x}, ${site.y})`
        );
        this.syncPrestige();
        this.syncUI();
      }
      return;
    }

    if (plan.action === 'guild' && plan.hallType && gold >= GUILD_BUILD_COST) {
      const site = pickGuildHallSite(ctx, plan.hallType);
      if (site) {
        const hall = this.guildSystem.tryPlaceHall(
          this.simulation.resources,
          this.buildings,
          site.x,
          site.y,
          plan.hallType
        );
        if (hall) {
          this.guildSystem.recruitForHall(hall);
          this.syncPrestige();
          this.events.emit(
            GAME_EVENTS.autopilotPlaced,
            `Autopilot: ${GUILD_HALL_LABELS[plan.hallType]} at (${site.x}, ${site.y})`
          );
          this.syncUI();
        }
      }
    }
  }

  private checkCastleFallen(): void {
    const castle = this.buildings.find((b) => b.type === 'castle');
    if (!castle || castle.hp > 0) return;
    this.triggerGameOver();
  }

  private triggerGameOver(): void {
    if (this.gameOver) return;
    this.gameOver = true;
    this.placementMode = 'none';
    this.raidSystem.forceEndRaid();
    this.showGameOverDim();
    this.events.emit(GAME_EVENTS.gameOver, {
      gold: this.simulation.resources.gold,
      population: Math.floor(this.simulation.resources.population),
      worldSeed: this.worldSeed,
    });
    this.syncUI();
  }

  private showGameOverDim(): void {
    this.showModalDim(this.gameOverDim, (rect) => {
      this.gameOverDim = rect;
    });
  }

  private showModalDim(
    existing: Phaser.GameObjects.Rectangle | undefined,
    assign: (rect: Phaser.GameObjects.Rectangle) => void
  ): void {
    const w = this.scale.width;
    const h = this.scale.height;
    existing?.destroy();
    const rect = this.add
      .rectangle(w / 2, h / 2, w, h, 0x0a0c14, 1)
      .setScrollFactor(0)
      .setDepth(12_000)
      .setAlpha(0);
    assign(rect);
    this.tweens.add({
      targets: rect,
      alpha: 0.62,
      duration: 350,
      ease: 'Quad.Out',
    });
  }

  respawnTown(seed?: number): void {
    this.pendingSeed = seed;
    this.scene.restart();
  }

  private buildDebugLine(): string {
    const raid = this.raidSystem.getRaid();
    const tax = this.taxCollector.getStatus();
    const parts = [
      `seed ${this.worldSeed}`,
      raid?.active ? `raid ${raid.name}` : 'peace',
      `tax ${tax.state}`,
      this.autopilotEnabled ? 'autopilot' : 'manual',
    ];
    return parts.join(' · ');
  }

  syncUI(): void {
    this.buildingSystem.syncLabels(this.cameras.main.zoom, this.buildings);
    const raid = this.raidSystem.getRaid();
    const peace = this.raidSystem.getPeaceProgress();
    const discount = marketDiscount(this.buildings);
    const towerCost = this.towerSystem.getEffectiveCost(TOWER_COST, discount);
    const prestigeSlots = prestigeSlotsFromReputation(this.simulation.reputation);
    const fieldableSlots = prestigeSlots + totalGuildHeroCapacity(this.buildings);
    const selected = this.mapSystem.getSelectedTile();
    const selectedBuilding = selected
      ? (() => {
          const b = getBuildingAt(this.buildings, selected.x, selected.y);
          return b
            ? describeBuilding(
                b,
                this.simulation.resources,
                this.buildings,
                this.npcSystem.getMemorials().length
              )
            : null;
        })()
      : null;
    const selectedTower =
      selected && !selectedBuilding
        ? (() => {
            const t = getTowerAt(
              this.towerSystem.getTowers(),
              selected.x,
              selected.y
            );
            return t
              ? describeTower(t, this.npcSystem.getDefenderForTower(t.id))
              : null;
          })()
        : null;

    const goldNow = this.simulation.resources.gold;
    const now = this.time.now;
    let goldNetPerSec = 0;
    if (this.goldTrack.t > 0) {
      const dt = (now - this.goldTrack.t) / 1000;
      if (dt >= 0.35) {
        goldNetPerSec = (goldNow - this.goldTrack.gold) / dt;
      }
    }
    this.goldTrack = { gold: goldNow, t: now };

    const payload: SimUpdatePayload = {
      resources: this.simulation.resources,
      tax: this.taxCollector.getStatus(),
      reputation: this.simulation.reputation,
      morale: {
        value: this.simulation.morale.value,
        label: moraleLabel(this.simulation.morale.value),
        economyMult: moraleEconomyMultiplier(this.simulation.morale),
        flagDelayMs: flagResponseDelayMs('steady', this.simulation.morale),
      },
      memorials: this.npcSystem.getMemorials().slice(-3).reverse(),
      npcs: this.npcSystem.getNpcs().map((n) => ({
        id: n.id,
        name: n.name,
        class: n.class,
        personality: n.personality,
        portraitKey: n.portraitKey,
        alive: n.alive,
        isActive: n.isActive,
        hp: n.hp,
        maxHp: n.maxHp,
        behavior: n.behavior,
        behaviorLabel: this.npcSystem.getBehaviorLabel(n),
        homeTowerId: n.homeTowerId,
        stats: n.stats,
      })),
      buildings: this.buildings.map((b) => ({
        type: b.type,
        guildLevel: b.guildLevel ?? null,
      })),
      raidActive: this.raidSystem.isActive() || this.raidSystem.isTelegraphing(),
      raidTelegraphing: this.raidSystem.isTelegraphing(),
      raidName: raid?.name ?? null,
      raidFront: raid ? FRONT_LABELS[raid.front] : null,
      raidIsMajor: raid?.isMajor ?? false,
      enemyCount: this.raidSystem.getAliveEnemies().length,
      peaceProgress: peace,
      growthHint: growthMilestoneHint(
        this.simulation.resources,
        this.buildings
      ),
      placementMode: this.placementMode,
      invasionFronts: this.mapSystem.getInvasionFronts().map((f) => FRONT_LABELS[f]),
      prestigeSlots,
      fieldableSlots,
      dormantHeroes: this.npcSystem.getDormantCount(),
      nextPrestige: nextPrestigeThreshold(prestigeSlots),
      marketDiscount: discount,
      towerCost,
      guildBuildCost: GUILD_BUILD_COST,
      selectedBuilding,
      selectedTower,
      selectedTile: selected ? { x: selected.x, y: selected.y } : null,
      selectedHeroId: this.selectedHeroId,
      autopilotEnabled: this.autopilotEnabled,
      gameOver: this.gameOver,
      worldSeed: this.worldSeed,
      zoomLevel: this.cameras.main.zoom,
      poisFound: this.poiSystem.getPois().filter((p) => p.discovered).length,
      poisTotal: this.poiSystem.getPois().length,
      debugLine: this.buildDebugLine(),
      goldIncomePerSec: estimateGoldIncomePerSec(
        this.buildings,
        this.simulation.morale
      ),
      goldNetPerSec: Math.round(goldNetPerSec * 10) / 10,
      houseCount: this.buildings.filter((b) => b.type === 'house').length,
      simMinute: Math.floor(this.time.now / 60_000),
    };
    this.events.emit(GAME_EVENTS.simUpdate, payload);
  }
}

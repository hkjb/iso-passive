import Phaser from 'phaser';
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
import { CAMPAIGN_MAJORS_TO_WIN } from '@/campaign/config';
import { getCampaignLevel, nextCampaignLevelId } from '@/campaign/levels';
import { completeCampaignLevel } from '@/campaign/progress';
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
import { AmbientLifeSystem } from '@/systems/ambientLife';
import {
  pickGuildHallSite,
  pickTowerSite,
  planAutopilotSpend,
} from '@/systems/autopilot';
import { LootDropSystem } from '@/systems/lootDrops';
import {
  applyPhaserKeyboardForDom,
  attachDomWheelZoom,
  bindPhaserKeyboardFocusGuard,
  isDomTextInputFocused,
  MapKeyboardPan,
} from '@/utils/domInput';
import type { ScreenPointer } from '@/systems/cameraInput';
import { SettlementSystem } from '@/systems/settlement';
import { GuildSystem } from '@/systems/guilds';
import type { Building } from '@/entities/Building';
import { FRONT_LABELS, getRaidFront } from '@/utils/terrainConnectivity';
import { describeSelectedTile } from '@/ui/tileInspect';
import { TOWER_COST } from '@/entities/Tower';
import { canUpgradeGuild, totalGuildHeroCapacity } from '@/simulation/guild';
import { tickReputationRecovery } from '@/simulation/reputation';
import { describeBuilding, getBuildingAt } from '@/simulation/buildingInfo';
import { describeTower, getTowerAt } from '@/simulation/towerInfo';
import {
  describeSelectedEnemy,
  describeSelectedNpc,
  enemyUnitContext,
  findUnitAtTile,
  type MapUnitRef,
  type SelectedUnitCard,
} from '@/simulation/unitInspect';
import {
  GAME_EVENTS,
  type RaidStartedPayload,
  type SimUpdatePayload,
  type CampaignCompletePayload,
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
  applyCameraViewport,
  cameraViewportWorldCenter,
  centerMapInViewport,
  scrollForWorldCenter,
  clampCameraScroll,
  isMiddlePanButton,
  panCamera,
  setPanFromDrag,
  shouldStartLeftDragPan,
  shouldStartRightDragPan,
  setCameraZoom,
  syncCameraBounds,
  zoomCameraAtCenter,
  DEFAULT_ZOOM,
  zoomToFitViewport,
} from '@/systems/cameraInput';
import { PoiSystem } from '@/systems/poiSystem';
import { PoiGuardSystem } from '@/systems/poiGuards';
import { CloudLayer } from '@/systems/cloudLayer';
import {
  FLAG_PLACE_COST,
  FLAG_MOVE_COST,
  FLAG_REMOVE_COST,
} from '@/simulation/flagCosts';
import { spendGold } from '@/simulation/resources';
import { applyPoiDiscoveryReward } from '@/world/poi';
import { adjustMorale } from '@/simulation/morale';
import {
  GHOST_RIVER_SCOUT_REP,
  tileTouchesGhostRiver,
} from '@/world/tethara';

export type { PlacementMode };

export class GameScene extends Phaser.Scene {
  private mapSystem!: MapSystem;
  private buildingSystem!: BuildingSystem;
  private flagSystem!: FlagSystem;
  private poiSystem!: PoiSystem;
  private poiGuardSystem!: PoiGuardSystem;
  private cloudLayer!: CloudLayer;
  private npcSystem!: NpcSystem;
  private towerSystem!: TowerSystem;
  private raidSystem!: RaidSystem;
  private settlementSystem!: SettlementSystem;
  private guildSystem!: GuildSystem;
  private taxCollector!: TaxCollectorSystem;
  private ambientLife!: AmbientLifeSystem;
  private lootSystem!: LootDropSystem;
  private combatVfx!: CombatVfx;
  private simulation!: SimulationState;
  private buildings: Building[] = [];
  private placementMode: PlacementMode = 'none';
  private isPanning = false;
  private panCandidate = false;
  /** Right press without drag — clear selection on release. */
  private pendingRightDeselect = false;
  private spaceHeld = false;
  private panStart = { x: 0, y: 0 };
  private cameraStart = { x: 0, y: 0 };
  private mapKeyboardPan?: MapKeyboardPan;
  private mapKeyboardPanCleanup?: () => void;
  private hoverTile: { x: number; y: number } | null = null;
  private lastPrestigeSlots = -1;
  private autopilotEnabled = true;
  private gameOver = false;
  private campaignVictory = false;
  private campaignLevelId: number | null = null;
  private campaignMajorsSurvived = 0;
  /** Set before scene.restart() when launching a campaign level. */
  static pendingCampaignLevel: number | null = null;
  private selectedUnit: MapUnitRef | null = null;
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
  /** Raids / autopilot only run after the player leaves the start modal. */
  private gameplayStarted = false;
  private pendingStartPrompt: StartGamePromptPayload | null = null;
  /** After the first start modal is dismissed, respawns skip it. */
  private static startModalCompleted = false;

  /** Show the start overlay again after the next scene restart. */
  static requestStartModalOnBoot(): void {
    GameScene.startModalCompleted = false;
  }
  private goldTrack = { gold: 0, t: 0 };
  private castleTileFocus = { x: 24, y: 24 };
  private cameraViewportReady = false;
  private userAdjustedZoom = false;
  private uiModalBlocksKeyboard = false;
  private keyboardFocusGuardCleanup?: () => void;

  constructor() {
    super({ key: 'GameScene' });
  }

  create(): void {
    // scene.restart() (respawn) reuses this instance, so field initializers do
    // not re-run. Reset gameplay scalars explicitly or the new run inherits the
    // old one's state (e.g. gameOver=true would freeze update()).
    this.placementMode = 'none';
    this.gameOver = false;
    this.campaignVictory = false;
    if (GameScene.pendingCampaignLevel !== null) {
      this.campaignLevelId = GameScene.pendingCampaignLevel;
      GameScene.pendingCampaignLevel = null;
      this.campaignMajorsSurvived = 0;
    }
    this.selectedUnit = null;
    this.cameraViewportReady = false;
    this.hoverTile = null;
    this.autopilotTimerMs = 0;
    this.lastPrestigeSlots = -1;
    this.goldTrack = { gold: 0, t: 0 };
    this.lastRaidShelter = false;
    this.isPanning = false;
    this.panCandidate = false;
    this.pendingRightDeselect = false;
    this.spaceHeld = false;
    this.waitingForStart = false;
    this.gameplayStarted = false;
    this.pendingStartPrompt = null;

    this.simulation = createSimulation();
    const campaignSeed = this.campaignLevelId
      ? getCampaignLevel(this.campaignLevelId).seed
      : undefined;
    const world = generateWorld(campaignSeed ?? this.pendingSeed);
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
    this.poiGuardSystem = new PoiGuardSystem(
      this,
      this.mapSystem,
      this.npcSystem
    );
    this.poiGuardSystem.spawnForPois(
      world.pois,
      world.townReachable,
      world.seed
    );
    this.npcSystem.setPoiSystem(this.poiSystem);
    this.npcSystem.setOnPoiDiscovered((poiId) => {
      const poi = this.poiSystem.getPois().find((p) => p.id === poiId);
      if (!poi) return;
      const reward = applyPoiDiscoveryReward(
        poi.kind,
        this.mapSystem.getTerrain(),
        poi.tileX,
        poi.tileY
      );
      this.simulation.resources.gold += reward.gold;
      this.simulation.reputation.value = Math.min(
        100,
        this.simulation.reputation.value + reward.reputation
      );
      adjustMorale(this.simulation.morale, reward.morale);
      this.events.emit(GAME_EVENTS.autopilotPlaced, reward.toast);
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
    this.raidSystem.setOnRaidEnd((_metrics, _name, isMajor) => {
      this.syncPrestige();
      if (this.campaignLevelId && isMajor && !this.gameOver && !this.campaignVictory) {
        this.campaignMajorsSurvived++;
        if (this.campaignMajorsSurvived >= CAMPAIGN_MAJORS_TO_WIN) {
          this.triggerCampaignVictory();
        }
      }
      this.syncUI();
    });
    this.taxCollector = new TaxCollectorSystem(
      this,
      this.mapSystem,
      world.castleTile,
      this.buildings
    );
    this.ambientLife?.destroy();
    this.ambientLife = new AmbientLifeSystem(this, this.mapSystem);
    this.ambientLife.reconcile(this.buildings, world.seed);

    this.viewportFill = this.add
      .rectangle(0, 0, 1, 1, 0x1a1a2e, 1)
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0)
      .setDepth(-10_000);
    this.castleTileFocus = world.castleTile;
    this.setupCamera();
    this.layoutViewport();
    this.scale.on('resize', () => this.layoutViewport());
    this.game.events.once('ready', () => {
      this.time.delayedCall(0, () => this.layoutViewport());
    });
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
    } else {
      this.beginGameplayLoop();
    }

    if (!this.scene.isActive('UIScene')) {
      this.scene.launch('UIScene');
    }
    this.syncKeyboardForDom();
  }

  /** Called from the start-game modal (free play or campaign level). */
  beginPlay(seed?: number, campaignLevelId?: number): void {
    GameScene.startModalCompleted = true;
    this.pendingStartPrompt = null;

    if (campaignLevelId !== undefined) {
      const level = getCampaignLevel(campaignLevelId);
      this.campaignLevelId = campaignLevelId;
      this.campaignMajorsSurvived = 0;
      GameScene.pendingCampaignLevel = campaignLevelId;
      this.pendingSeed = level.seed;
      this.waitingForStart = false;
      this.syncKeyboardForDom();
      this.scene.restart();
      return;
    }

    this.campaignLevelId = null;
    this.campaignMajorsSurvived = 0;
    const needsRestart = seed !== undefined && seed !== this.worldSeed;
    if (needsRestart) {
      this.pendingSeed = seed;
      GameScene.pendingCampaignLevel = null;
      this.waitingForStart = false;
      this.syncKeyboardForDom();
      this.scene.restart();
      return;
    }
    this.waitingForStart = false;
    this.raidSystem.forceEndRaid();
    this.beginGameplayLoop();
    this.syncKeyboardForDom();
    this.syncUI();
  }

  /** Start raid scheduling and simulation pacing after the start modal. */
  private beginGameplayLoop(): void {
    if (this.gameplayStarted) return;
    this.gameplayStarted = true;
    this.autopilotTimerMs = 0;
    this.raidSystem.startPeriodicRaids();
  }

  isWaitingForStart(): boolean {
    return this.waitingForStart;
  }

  hasSelectedUnit(): boolean {
    return this.selectedUnit !== null;
  }

  getPendingStartPrompt(): StartGamePromptPayload | null {
    if (!this.waitingForStart || GameScene.startModalCompleted) return null;
    return this.pendingStartPrompt;
  }

  /** Release WASD/arrow capture so HTML seed inputs receive every key. */
  setKeyboardBlockedByUi(blocked: boolean): void {
    this.uiModalBlocksKeyboard = blocked;
    this.syncKeyboardForDom();
  }

  private syncKeyboardForDom(): void {
    applyPhaserKeyboardForDom(
      this.input.keyboard,
      this.uiModalBlocksKeyboard || this.waitingForStart
    );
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

  /** Screen pointer → map world space (viewport + zoom aware). */
  private pointerWorld(pointer: Phaser.Input.Pointer): { x: number; y: number } {
    return this.cameras.main.getWorldPoint(pointer.x, pointer.y);
  }

  /** Called from UIScene — map input does not reach this scene's input plugin. */
  onMapPointerDown(pointer: Phaser.Input.Pointer): void {
    if (pointerInHudZone(pointer.x, pointer.y, this.hudDims())) return;

    this.panStart = { x: pointer.x, y: pointer.y };
    this.cameraStart = {
      x: this.cameras.main.scrollX,
      y: this.cameras.main.scrollY,
    };

    if (pointer.rightButtonDown() && !pointer.leftButtonDown()) {
      this.pendingRightDeselect = true;
      this.panCandidate = false;
      return;
    }

    if (isMiddlePanButton(pointer) || (pointer.leftButtonDown() && this.spaceHeld)) {
      this.isPanning = true;
      this.panCandidate = false;
      this.pendingRightDeselect = false;
      return;
    }

    if (pointer.leftButtonDown()) {
      this.panCandidate = true;
    }
  }

  onMapPointerMove(pointer: Phaser.Input.Pointer): void {
    const dx = pointer.x - this.panStart.x;
    const dy = pointer.y - this.panStart.y;
    if (
      this.panCandidate &&
      !this.isPanning &&
      pointer.leftButtonDown() &&
      !pointerInHudZone(pointer.x, pointer.y, this.hudDims())
    ) {
      if (shouldStartLeftDragPan(pointer, this.spaceHeld, dx, dy)) {
        this.isPanning = true;
      }
    }
    if (
      this.pendingRightDeselect &&
      !this.isPanning &&
      pointer.rightButtonDown() &&
      !pointerInHudZone(pointer.x, pointer.y, this.hudDims())
    ) {
      if (shouldStartRightDragPan(pointer, dx, dy)) {
        this.isPanning = true;
        this.pendingRightDeselect = false;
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
  }

  onMapPointerUp(pointer: Phaser.Input.Pointer): void {
    const wasPanning = this.isPanning;
    const rightDeselect = this.pendingRightDeselect && !wasPanning;
    this.isPanning = false;
    this.panCandidate = false;
    this.pendingRightDeselect = false;

    if (wasPanning) return;
    if (pointerInHudZone(pointer.x, pointer.y, this.hudDims())) return;
    if (rightDeselect) {
      this.clearMapSelection();
      return;
    }
    if (isMiddlePanButton(pointer)) return;
    this.handleTileClick(pointer);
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
    const pan = this.mapKeyboardPan?.deltaForFrame(delta);
    if (!pan || (pan.dx === 0 && pan.dy === 0)) return;
    panCamera(this.cameras.main, pan.dx, pan.dy);
  }

  private setupCamera(): void {
    const cam = this.cameras.main;
    cam.setZoom(DEFAULT_ZOOM);
  }

  /** Match camera to play area (full width; side HUD panels overlay the map). */
  relayoutMap(): void {
    this.layoutViewport();
  }

  private layoutViewport(): void {
    const w = this.scale.width;
    const h = this.scale.height;
    const cam = this.cameras.main;
    const vp = mapViewportInsets(w, h);

    const preserveCenter = this.cameraViewportReady;
    const focus = preserveCenter ? cameraViewportWorldCenter(cam) : null;

    applyCameraViewport(cam, vp);
    syncCameraBounds(cam);

    if (!this.userAdjustedZoom) {
      setCameraZoom(cam, zoomToFitViewport(vp.width, vp.height));
    }

    if (!preserveCenter || !focus) {
      centerMapInViewport(cam);
      this.cameraViewportReady = true;
    } else {
      const next = scrollForWorldCenter(cam, focus.x, focus.y);
      cam.setScroll(next.scrollX, next.scrollY);
      clampCameraScroll(cam);
    }

    this.viewportFill.setPosition(cam.width / 2, cam.height / 2);
    this.viewportFill.setSize(cam.width, cam.height);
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
      if (isDomTextInputFocused()) return;
      this.spaceHeld = true;
    });
    spaceKey?.on('up', () => {
      this.spaceHeld = false;
    });

    if (kb) {
      kb.clearCaptures();
      this.keyboardFocusGuardCleanup?.();
      this.keyboardFocusGuardCleanup = bindPhaserKeyboardFocusGuard(
        kb,
        () => this.uiModalBlocksKeyboard || this.waitingForStart
      );
      this.syncKeyboardForDom();
    }

    this.mapKeyboardPanCleanup?.();
    this.mapKeyboardPan?.destroy();
    this.mapKeyboardPan = new MapKeyboardPan(
      () =>
        this.gameOver ||
        this.campaignVictory ||
        this.waitingForStart ||
        this.uiModalBlocksKeyboard
    );
    this.mapKeyboardPanCleanup = () => {
      this.mapKeyboardPan?.destroy();
      this.mapKeyboardPan = undefined;
    };
  }

  /** Runs every frame so hover works even when UIScene owns the top input layer. */
  private pollMapHover(): void {
    const pointer = this.game.input.activePointer;
    if (pointerInHudZone(pointer.x, pointer.y, this.hudDims())) {
      this.mapSystem.clearHoverTile();
      this.mapSystem.clearPlacementPreview();
      this.cloudLayer?.resetFade();
      return;
    }
    this.updateHoverTile(pointer);
  }

  private updateHoverTile(pointer: Phaser.Input.Pointer): void {
    const world = this.pointerWorld(pointer);
    this.cloudLayer?.updatePointer(world.x, world.y);
    const iso = this.mapSystem.screenToTile(world.x, world.y);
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
      if (!this.mapSystem.getTerrainAt(iso.x, iso.y)) {
        this.mapSystem.clearHoverTile();
      } else {
        this.mapSystem.setHoverTile(iso.x, iso.y, this.hasElementAt(iso.x, iso.y));
      }
    }
  }

  /** True if any interactive map element occupies the given tile. */
  private hasElementAt(tileX: number, tileY: number): boolean {
    if (getBuildingAt(this.buildings, tileX, tileY)) return true;
    if (getTowerAt(this.towerSystem.getTowers(), tileX, tileY)) return true;
    if (this.flagSystem.getAt(tileX, tileY)) return true;
    const onTile = (e: { tileX: number; tileY: number }) =>
      Math.floor(e.tileX) === tileX && Math.floor(e.tileY) === tileY;
    if (this.npcSystem.getNpcs().some((n) => n.alive && onTile(n))) return true;
    if (
      this.raidSystem.getAliveEnemies().some(onTile) ||
      this.poiGuardSystem.getAliveGuards().some(onTile)
    ) {
      return true;
    }
    if (this.poiSystem.getAt(tileX, tileY)) return true;
    const tax = this.taxCollector.getTilePosition();
    if (Math.floor(tax.x) === tileX && Math.floor(tax.y) === tileY) {
      return true;
    }
    return false;
  }

  private clearMapSelection(): void {
    this.selectedUnit = null;
    this.mapSystem.clearSelectedTile();
    this.mapSystem.clearPlacementPreview();
    this.syncUI();
  }

  private mapEnemiesForInspect() {
    return [
      ...this.raidSystem.getAliveEnemies(),
      ...(this.raidSystem.isActive()
        ? []
        : this.poiGuardSystem.getAliveGuards()),
    ];
  }

  private resolveSelectedUnitCard(): SelectedUnitCard | null {
    if (!this.selectedUnit) return null;
    if (this.selectedUnit.kind === 'npc') {
      const npc = this.npcSystem
        .getNpcs()
        .find((n) => n.id === this.selectedUnit!.id);
      if (!npc || !npc.alive) return null;
      return describeSelectedNpc(npc, this.npcSystem.getBehaviorLabel(npc));
    }
    const enemy = this.mapEnemiesForInspect().find(
      (e) => e.id === this.selectedUnit!.id
    );
    if (!enemy || enemy.hp <= 0) return null;
    return describeSelectedEnemy(enemy, enemyUnitContext(enemy.id));
  }

  private handleTileClick(pointer: Phaser.Input.Pointer): void {
    const world = this.pointerWorld(pointer);
    const iso = this.mapSystem.screenToTile(world.x, world.y);
    const building = getBuildingAt(this.buildings, iso.x, iso.y);
    const tower = getTowerAt(this.towerSystem.getTowers(), iso.x, iso.y);
    this.selectedUnit = findUnitAtTile(
      iso.x,
      iso.y,
      this.npcSystem.getNpcs(),
      this.mapEnemiesForInspect()
    );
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
            let msg = `${mode === 'explore' ? 'Scout' : 'Hunt'} flag placed (−${cost}g)`;
            if (
              mode === 'explore' &&
              tileTouchesGhostRiver(this.mapSystem.getTerrain(), iso.x, iso.y)
            ) {
              this.simulation.reputation.value = Math.min(
                100,
                this.simulation.reputation.value + GHOST_RIVER_SCOUT_REP
              );
              msg += ' · ghost river heard you';
            }
            this.events.emit(GAME_EVENTS.autopilotPlaced, msg);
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
      tileInfo: this.buildSelectedTileInfo(iso.x, iso.y),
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
    if (this.gameOver || this.campaignVictory || this.waitingForStart) return;

    if (!this.raidSystem.isActive()) {
      tickReputationRecovery(this.simulation.reputation, delta);
    }

    this.updateKeyboardPan(delta);
    this.cloudLayer?.updateWind(delta);
    this.pollMapHover();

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
      this.ambientLife.setRaidHidden(raidShelter);
      this.lastRaidShelter = raidShelter;
    }
    this.taxCollector.update(
      delta,
      this.buildings,
      castleTile,
      this.simulation.resources
    );
    if (placed) {
      this.ambientLife.reconcile(this.buildings, this.worldSeed);
    }
    this.ambientLife.update(delta, this.buildings);
    if (placed) this.syncUI();

    if (Math.floor(time / 500) !== Math.floor((time - delta) / 500)) {
      this.syncUI();
    }

    this.syncPrestige();
    this.npcSystem.setBuildingOccupancy(
      this.buildings,
      this.towerSystem.getTowers()
    );

    const raidActive = this.raidSystem.isActive();
    const enemies = [
      ...this.raidSystem.getAliveEnemies(),
      ...(raidActive ? [] : this.poiGuardSystem.getAliveGuards()),
    ];
    this.npcSystem.update(delta, enemies);
    if (!raidActive) {
      this.poiGuardSystem.update(delta, false);
    }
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
    if (this.gameOver || this.campaignVictory) return;
    this.gameOver = true;
    this.placementMode = 'none';
    this.raidSystem.forceEndRaid();
    this.showGameOverDim();
    const level =
      this.campaignLevelId !== null
        ? getCampaignLevel(this.campaignLevelId)
        : null;
    this.events.emit(GAME_EVENTS.gameOver, {
      gold: this.simulation.resources.gold,
      population: Math.floor(this.simulation.resources.population),
      worldSeed: this.worldSeed,
      campaignLevel: level
        ? { id: level.id, name: level.name }
        : undefined,
    });
    this.syncUI();
  }

  private triggerCampaignVictory(): void {
    if (this.campaignVictory || this.gameOver || !this.campaignLevelId) return;
    this.campaignVictory = true;
    this.placementMode = 'none';
    this.raidSystem.forceEndRaid();
    const level = getCampaignLevel(this.campaignLevelId);
    completeCampaignLevel(level.id);
    this.showGameOverDim();
    const payload: CampaignCompletePayload = {
      levelId: level.id,
      levelName: level.name,
      nextLevelId: nextCampaignLevelId(level.id),
      worldSeed: this.worldSeed,
      gold: this.simulation.resources.gold,
      majorsSurvived: this.campaignMajorsSurvived,
    };
    this.events.emit(GAME_EVENTS.campaignComplete, payload);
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

  respawnTown(seed?: number, campaignLevelId?: number): void {
    if (campaignLevelId !== undefined) {
      GameScene.pendingCampaignLevel = campaignLevelId;
      this.pendingSeed = getCampaignLevel(campaignLevelId).seed;
    } else {
      GameScene.pendingCampaignLevel = null;
      this.pendingSeed = seed;
    }
    this.scene.restart();
  }

  /** Leave campaign and open free play with an optional seed. */
  restartFreePlay(seed?: number): void {
    this.campaignLevelId = null;
    this.campaignMajorsSurvived = 0;
    GameScene.pendingCampaignLevel = null;
    this.pendingSeed = seed;
    GameScene.startModalCompleted = true;
    this.scene.restart();
  }

  private buildSelectedTileInfo(tileX: number, tileY: number) {
    const terrain = this.mapSystem.getTerrainAt(tileX, tileY);
    const front = getRaidFront(tileX, tileY);
    const tax = this.taxCollector.getTilePosition();
    const onTile = (tileX: number, tileY: number, e: { tileX: number; tileY: number }) =>
      Math.floor(e.tileX) === tileX && Math.floor(e.tileY) === tileY;
    const poi = this.poiSystem.getAt(tileX, tileY);
    const flag = this.flagSystem.getAt(tileX, tileY);
    return describeSelectedTile({
      tileX,
      tileY,
      terrain,
      reachable: this.mapSystem.isReachable(tileX, tileY),
      invasionFront: front ? FRONT_LABELS[front] : null,
      flag: flag?.type ?? null,
      poi: poi ? { kind: poi.kind, discovered: poi.discovered } : null,
      heroes: this.npcSystem
        .getNpcs()
        .filter((n) => n.alive && onTile(tileX, tileY, n))
        .map((n) => ({ name: n.name, class: n.class })),
      enemyCount: this.raidSystem
        .getAliveEnemies()
        .filter((e) => onTile(tileX, tileY, e)).length,
      taxCollectorHere:
        Math.floor(tax.x) === tileX && Math.floor(tax.y) === tileY,
    });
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
    if (this.selectedUnit && !this.resolveSelectedUnitCard()) {
      this.selectedUnit = null;
    }

    const zoom = this.cameras.main.zoom;
    this.buildingSystem.syncLabels(zoom, this.buildings);
    this.npcSystem.syncWorldLabels(zoom);
    this.towerSystem.syncWorldLabels(zoom);
    this.taxCollector.syncWorldLabels(zoom);
    this.poiSystem.syncWorldLabels(zoom);
    this.lootSystem.syncWorldLabels(zoom);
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
    const selectedTileInfo = selected
      ? this.buildSelectedTileInfo(selected.x, selected.y)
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
      raidActive: this.raidSystem.isActive(),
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
      selectedTileInfo,
      selectedUnit: this.resolveSelectedUnitCard(),
      autopilotEnabled: this.autopilotEnabled,
      gameOver: this.gameOver,
      campaign: this.campaignLevelId
        ? {
            levelId: this.campaignLevelId,
            levelName: getCampaignLevel(this.campaignLevelId).name,
            majorsSurvived: this.campaignMajorsSurvived,
            majorsRequired: CAMPAIGN_MAJORS_TO_WIN,
          }
        : null,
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

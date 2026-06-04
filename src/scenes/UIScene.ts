import Phaser from 'phaser';
import { GameScene } from './GameScene';
import { isGuildPlacementMode, type PlacementMode } from '@/systems/map';
import type { NpcBehavior } from '@/entities/NPC';
import { reputationTierLines } from '@/simulation/prestige';
import { GUILD_UPGRADE_COST } from '@/simulation/guild';
import { FLAG_PLACE_COST } from '@/simulation/flagCosts';
import { buildHudEventLines, formatEventLogBlock } from '@/ui/hudFormat';
import {
  RaidBannerController,
  raidBannerKey,
} from '@/ui/raidBannerController';
import { ToastQueue } from '@/ui/toastQueue';
import { formatGoldHudSubline } from '@/ui/goldHudLine';
import { primeSceneTexts } from '@/graphics/textQuality';
import { HUD_TYPE } from '@/ui/hudTypography';
import { toolPanelX } from '@/ui/mapViewport';
import { pointerInHudZone } from '@/ui/hudHitTest';
import { topHudLayout } from '@/ui/topHudLayout';
import { moraleBarColor } from '@/simulation/morale';
import {
  STATUS_PANEL,
  TOOL_PANEL,
  STATUS,
  TOOLS,
  RAID_BANNER,
  TOP_HUD,
  THREAT_BAR,
  OBJECTIVE_HELP,
  MODE_CHIP,
  hudCenterX,
  statusContentCenterX,
  FOOTER,
  ZOOM_SLIDER,
  SPACE,
  footerY,
  layoutZoomSlider,
} from '@/ui/layout';
import {
  MIN_ZOOM,
  MAX_ZOOM,
  zoomToSliderValue,
  sliderValueToZoom,
} from '@/systems/cameraInput';
import { analyzeUiRects } from '@/ui/analyzeLayout';
import { getDefaultHudRects } from '@/ui/hudRects';
import { UiDebugOverlay } from '@/ui/debugOverlay';
import {
  canAffordPlacementMode,
  placementAffordMessage,
} from '@/ui/placementAfford';
import type { SelectedBuildingInfo } from '@/simulation/buildingInfo';
import type { SelectedUnitCard } from '@/simulation/unitInspect';
import type { SelectedTowerInfo } from '@/simulation/towerInfo';
import type { SelectedTileInfo } from '@/ui/tileInspect';
import {
  GAME_EVENTS,
  type SimUpdatePayload,
  type TileSelectedPayload,
  type PlacementHoverPayload,
  type FlagBroadcastPayload,
  type GameOverPayload,
  type CampaignCompletePayload,
  type StartGamePromptPayload,
  type RaidTelegraphPayload,
} from '@/events/gameEvents';
import { GameOverOverlay } from '@/ui/gameOverOverlay';
import { CampaignVictoryOverlay } from '@/ui/campaignVictoryOverlay';
import { StartGameOverlay } from '@/ui/startGameOverlay';
import { TOOL_COLORS, UI_FONT, UI_FONT_MONO } from '@/ui/theme';
import {
  ensurePlaceholderPortrait,
  ensurePortraitTexture,
} from '@/utils/portraits';

const BEHAVIOR_COLORS: Record<NpcBehavior, string> = {
  idle: '#52b788',
  wandering: '#e9c46a',
  to_flag: '#e9c46a',
  to_loot: '#e9c46a',
  fleeing: '#ef476f',
  engaging: '#ef476f',
  resting: '#90e0ef',
};

const MODE_CHIP_COPY: Partial<
  Record<PlacementMode, { title: string; detail: string }>
> = {
  explore: {
    title: 'Explore',
    detail: 'click a tile to place scouts',
  },
  hunt: {
    title: 'Hunt',
    detail: 'click a tile to place hunters',
  },
  tower: { title: 'Tower', detail: 'click a valid tile to build' },
  guild_ranger: { title: 'Ranger hall', detail: 'click a valid tile to build' },
  guild_wizard: { title: 'Wizard hall', detail: 'click a valid tile to build' },
  guild_warrior: { title: 'Warrior hall', detail: 'click a valid tile to build' },
};

type RaidBannerSeverity = 'info' | 'warn' | 'danger';

export class UIScene extends Phaser.Scene {
  private readonly toastQueue = new ToastQueue();
  private readonly raidBannerCtrl = new RaidBannerController();
  private goldMainText!: Phaser.GameObjects.Text;
  private goldSubText!: Phaser.GameObjects.Text;
  private repTierText!: Phaser.GameObjects.Text;
  private slotLineText!: Phaser.GameObjects.Text;
  private topHudBg!: Phaser.GameObjects.Graphics;
  private repBar!: Phaser.GameObjects.Graphics;
  private repLabel!: Phaser.GameObjects.Text;
  private moraleBar!: Phaser.GameObjects.Graphics;
  private moraleLabel!: Phaser.GameObjects.Text;
  private threatGfx!: Phaser.GameObjects.Graphics;
  private threatLabelText!: Phaser.GameObjects.Text;
  private eventLogText!: Phaser.GameObjects.Text;
  private selectionDivider!: Phaser.GameObjects.Graphics;
  private statsEventDivider!: Phaser.GameObjects.Graphics;
  private repMoraleDivider!: Phaser.GameObjects.Graphics;
  private memorialText!: Phaser.GameObjects.Text;
  private heroCardBg!: Phaser.GameObjects.Rectangle;
  private npcPanel!: Phaser.GameObjects.Container;
  private npcPortrait!: Phaser.GameObjects.Image;
  private npcNameText!: Phaser.GameObjects.Text;
  private npcStatusText!: Phaser.GameObjects.Text;
  private npcStatsText!: Phaser.GameObjects.Text;
  private heroListText!: Phaser.GameObjects.Text;
  private objectiveText!: Phaser.GameObjects.Text;
  private objectiveHelpBtn!: Phaser.GameObjects.Text;
  private objectiveFullText = '';
  private threatPulseTween?: Phaser.Tweens.Tween;
  private bottomChrome!: Phaser.GameObjects.Graphics;
  private footerHelpText!: Phaser.GameObjects.Text;
  private buildingTitleText!: Phaser.GameObjects.Text;
  private buildingHpBar!: Phaser.GameObjects.Graphics;
  private buildingDetailText!: Phaser.GameObjects.Text;
  private hintText!: Phaser.GameObjects.Text;
  private raidBanner!: Phaser.GameObjects.Container;
  private raidBannerBg!: Phaser.GameObjects.Rectangle;
  private raidBannerText!: Phaser.GameObjects.Text;
  private raidDismissText!: Phaser.GameObjects.Text;
  private raidBannerTimer?: Phaser.Time.TimerEvent;
  private lastRaidBannerText = '';
  private lastRaidBannerKey: string | null = null;
  /** Auto-hidden until raid phase changes (does not suppress future phases). */
  private raidBannerAutoHiddenKey: string | null = null;
  private objectiveShown = false;
  private activePlacementMode: PlacementMode = 'none';
  private modeChip!: Phaser.GameObjects.Container;
  private debugOverlay!: UiDebugOverlay;
  private buttons: ToolButton[] = [];
  private upgradeBtn!: Phaser.GameObjects.Rectangle;
  private upgradeTxt!: Phaser.GameObjects.Text;
  private upgradeEnabled = false;
  private toolbarCosts = { tower: 25, guild: 55 };
  private autopilotOn = true;
  private gameOverOverlay!: GameOverOverlay;
  private startGameOverlay!: StartGameOverlay;
  private campaignVictoryOverlay!: CampaignVictoryOverlay;
  private gameOverUiActive = false;
  private startGameUiActive = false;
  private mapPointerBridgeBound = false;
  private campaignVictoryUiActive = false;
  private toolPanelGfx!: Phaser.GameObjects.Graphics;
  private toolSectionLabels: Phaser.GameObjects.Text[] = [];
  private showDebugStrip = false;
  private autopilotBox!: Phaser.GameObjects.Rectangle;
  private autopilotMark!: Phaser.GameObjects.Text;
  private autopilotLabelText!: Phaser.GameObjects.Text;
  private debugStripText!: Phaser.GameObjects.Text;
  private zoomLabelText!: Phaser.GameObjects.Text;
  private zoomTrack!: Phaser.GameObjects.Rectangle;
  private zoomFill!: Phaser.GameObjects.Graphics;

  constructor() {
    super({ key: 'UIScene' });
  }

  create(): void {
    const game = this.scene.get('GameScene') as GameScene;
    this.input.setTopOnly(true);
    this.debugOverlay = new UiDebugOverlay(this);
    this.showDebugStrip = new URLSearchParams(window.location.search).has('debug');
    if (this.showDebugStrip) {
      this.debugOverlay.toggle();
    }

    this.gameOverOverlay = new GameOverOverlay();
    this.gameOverOverlay.setOnRespawn((seed, campaignLevelId) =>
      game.respawnTown(seed, campaignLevelId)
    );
    this.startGameOverlay = new StartGameOverlay();
    this.startGameOverlay.setOnStart((seed, campaignLevelId) => {
      this.startGameUiActive = false;
      this.setGameplayHudVisible(true);
      const g = this.scene.get('GameScene') as GameScene;
      g?.setKeyboardBlockedByUi(false);
      g?.beginPlay(seed, campaignLevelId);
      g?.syncUI();
    });
    this.campaignVictoryOverlay = new CampaignVictoryOverlay();
    this.campaignVictoryOverlay.setOnAction((action, nextLevelId) => {
      this.setCampaignVictoryUi(false);
      const g = this.scene.get('GameScene') as GameScene;
      g?.setKeyboardBlockedByUi(false);
      if (action === 'next' && nextLevelId !== undefined) {
        g?.beginPlay(undefined, nextLevelId);
      } else {
        GameScene.requestStartModalOnBoot();
        g?.restartFreePlay();
      }
      g?.syncUI();
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.gameOverOverlay.destroy();
      this.startGameOverlay.destroy();
      this.campaignVictoryOverlay.destroy();
    });

    this.drawPanel(
      STATUS_PANEL.x,
      STATUS_PANEL.y,
      STATUS_PANEL.w,
      STATUS_PANEL.h
    );
    const sx = STATUS_PANEL.x + STATUS_PANEL.pad;
    this.goldMainText = this.add.text(sx, STATUS.goldMainY, '', {
      ...HUD_TYPE.lg,
      fontFamily: UI_FONT,
    });
    this.goldSubText = this.add.text(sx, STATUS.goldSubY, '', {
      ...HUD_TYPE.smMuted,
      fontFamily: UI_FONT,
    });
    this.repTierText = this.add.text(sx, STATUS.repTierY, '', {
      ...HUD_TYPE.sm,
      fontFamily: UI_FONT,
      color: '#c9ada7',
      lineSpacing: 8,
    });
    this.slotLineText = this.add.text(sx, STATUS.slotLineY, '', {
      ...HUD_TYPE.sm,
      fontFamily: UI_FONT,
      lineSpacing: 8,
    });
    this.repLabel = this.add.text(sx, STATUS.repLabelY, '★ Reputation', {
      ...HUD_TYPE.mdAccent,
      fontFamily: UI_FONT,
    });
    this.repBar = this.add.graphics();
    this.moraleLabel = this.add.text(sx, STATUS.moraleLabelY, '♥ Morale', {
      ...HUD_TYPE.sm,
      fontFamily: UI_FONT,
      color: '#4cc9f0',
      lineSpacing: 6,
    });
    this.moraleBar = this.add.graphics();
    this.eventLogText = this.add
      .text(statusContentCenterX(), STATUS.eventLogY, '', {
        ...HUD_TYPE.xsMono,
        fontFamily: UI_FONT_MONO,
        align: 'center',
        lineSpacing: 5,
        wordWrap: { width: STATUS.contentW, useAdvancedWrap: true },
      })
      .setOrigin(0.5, 0);
    this.selectionDivider = this.add.graphics();
    this.statsEventDivider = this.add.graphics();
    this.repMoraleDivider = this.add.graphics();
    this.topHudBg = this.add.graphics().setScrollFactor(0).setDepth(998);
    this.threatGfx = this.add.graphics();
    this.threatLabelText = this.add
      .text(hudCenterX(this.scale.width), THREAT_BAR.labelY, '', {
        fontSize: '10px',
        fontFamily: UI_FONT,
        color: '#ced4da',
        align: 'center',
      })
      .setOrigin(0.5, 1);

    this.heroCardBg = this.add
      .rectangle(
        STATUS_PANEL.x + STATUS_PANEL.pad,
        STATUS.heroCardY,
        STATUS.contentW,
        STATUS.heroCardH,
        0xffffff,
        0.06
      )
      .setOrigin(0, 0)
      .setStrokeStyle(1, 0x3d5a80, 0.45)
      .setVisible(false)
      .setActive(false)
      .setScrollFactor(0)
      .setDepth(1000);
    this.npcPanel = this.add.container(
      STATUS_PANEL.x + STATUS_PANEL.pad,
      STATUS.heroCardY + 8
    );
    const placeholderKey = ensurePlaceholderPortrait(this.textures);
    this.npcPortrait = this.add
      .image(0, 0, placeholderKey)
      .setDisplaySize(0, 0)
      .setVisible(false)
      .setActive(false);
    this.npcNameText = this.add.text(STATUS.heroTextX, 0, '', {
      ...HUD_TYPE.md,
      fontFamily: UI_FONT,
      color: '#f1faee',
      fontStyle: 'bold',
    });
    this.npcStatusText = this.add.text(STATUS.heroTextX, 20, '', {
      ...HUD_TYPE.sm,
      fontFamily: UI_FONT,
      color: '#52b788',
    });
    this.npcStatsText = this.add.text(STATUS.heroTextX, 38, '', {
      ...HUD_TYPE.xs,
      fontFamily: UI_FONT,
      wordWrap: { width: STATUS.contentW - STATUS.heroTextX },
    });
    this.npcPanel.add([
      this.npcPortrait,
      this.npcNameText,
      this.npcStatusText,
      this.npcStatsText,
    ]);

    this.heroListText = this.add.text(
      STATUS_PANEL.x + STATUS_PANEL.pad,
      STATUS.heroListY,
      '',
      { ...HUD_TYPE.sm, color: '#c9ada7', lineSpacing: 2 }
    );
    this.buildingTitleText = this.add
      .text(
        STATUS_PANEL.x + STATUS_PANEL.pad,
        STATUS.buildingTitleY,
        'Click map to inspect',
        {
          ...HUD_TYPE.md,
          fontFamily: UI_FONT,
          color: '#f1faee',
          fontStyle: 'bold',
          wordWrap: { width: STATUS.contentW },
        }
      )
      .setOrigin(0, 0);
    this.buildingHpBar = this.add.graphics().setVisible(false);
    this.buildingDetailText = this.add.text(
      STATUS_PANEL.x + STATUS_PANEL.pad,
      STATUS.buildingDetailY,
      '',
      {
        ...HUD_TYPE.sm,
        fontFamily: UI_FONT,
        color: '#a8dadc',
        wordWrap: { width: STATUS.contentW },
        lineSpacing: 2,
      }
    );
    this.memorialText = this.add.text(
      STATUS_PANEL.x + STATUS_PANEL.pad,
      STATUS.memorialY,
      '',
      {
        ...HUD_TYPE.xs,
        fontFamily: UI_FONT,
        color: '#8d99ae',
        wordWrap: { width: STATUS.contentW },
        lineSpacing: 2,
      }
    );

    this.hintText = this.add.text(
      TOOL_PANEL.x + TOOL_PANEL.pad + 8,
      TOOL_PANEL.y + TOOLS.autopilotHintY,
      '',
      {
        fontSize: '10px',
        color: '#868e96',
        wordWrap: { width: TOOLS.hintW - 8 },
      }
    );
    this.hintText
      .setAlpha(0)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.dismissToolNotifications());

    const raidDismissX = RAID_BANNER.w / 2 - 14;
    const raidTextW =
      RAID_BANNER.w - 48 - RAID_BANNER.dismissInset;
    const raidTextX = -RAID_BANNER.dismissInset / 2;
    this.raidBanner = this.add.container(
      hudCenterX(this.scale.width),
      RAID_BANNER.y
    );
    this.raidBannerBg = this.add
      .rectangle(0, RAID_BANNER.h / 2 + 8, RAID_BANNER.w, RAID_BANNER.h, 0xef476f, 0.92)
      .setStrokeStyle(2, 0xff6b6b);
    this.raidBannerText = this.add
      .text(raidTextX, 14, '', {
        fontSize: '12px',
        color: '#1a1a2e',
        fontStyle: 'bold',
        align: 'center',
        wordWrap: { width: raidTextW },
      })
      .setOrigin(0.5, 0);
    const dismissHit = new Phaser.Geom.Rectangle(-14, 4, 40, 32);
    this.raidDismissText = this.add
      .text(raidDismissX, 10, '×', {
        fontSize: '18px',
        color: '#1a1a2e',
        fontStyle: 'bold',
      })
      .setOrigin(0.5, 0)
      .setInteractive(dismissHit, Phaser.Geom.Rectangle.Contains);
    if (this.raidDismissText.input) {
      this.raidDismissText.input.cursor = 'pointer';
    }
    this.raidDismissText.on('pointerdown', () => this.dismissRaidBanner(true));
    this.raidBanner.add([
      this.raidBannerBg,
      this.raidBannerText,
      this.raidDismissText,
    ]);
    this.raidBanner.setVisible(false);

    this.objectiveText = this.add
      .text(hudCenterX(this.scale.width), OBJECTIVE_HELP.textY, '', {
        fontSize: '11px',
        fontFamily: UI_FONT,
        color: '#dee2e6',
        align: 'center',
        wordWrap: { width: TOP_HUD.w - 48 },
        backgroundColor: 'rgba(10,18,40,0.75)',
        padding: { x: 10, y: 4 },
      })
      .setOrigin(0.5, 0)
      .setAlpha(0);
    this.objectiveHelpBtn = this.add
      .text(hudCenterX(this.scale.width), OBJECTIVE_HELP.y, '? Objectives', {
        fontSize: '10px',
        fontFamily: UI_FONT,
        color: '#dee2e6',
        fontStyle: 'bold',
        backgroundColor: '#1d2640',
        padding: { x: 10, y: 5 },
      })
      .setOrigin(0.5, 0)
      .setAlpha(0.75)
      .setInteractive({ useHandCursor: true });
    this.objectiveHelpBtn.on('pointerdown', () => this.toggleObjectiveHelp());

    this.modeChip = this.add.container(
      hudCenterX(this.scale.width),
      MODE_CHIP.y
    );
    this.modeChip.setVisible(false);

    this.toolPanelGfx = this.drawPanel(
      toolPanelX(this.scale.width),
      TOOL_PANEL.y,
      TOOL_PANEL.w,
      TOOL_PANEL.h
    );
    const sectionStyle = {
      fontSize: '10px',
      fontFamily: UI_FONT,
      color: '#6c757d',
      fontStyle: 'bold' as const,
    };
    const addSectionLabel = (y: number, label: string) => {
      const t = this.add
        .text(TOOL_PANEL.x + TOOL_PANEL.pad, TOOL_PANEL.y + y, label, sectionStyle)
        .setScrollFactor(0)
        .setDepth(1001);
      this.toolSectionLabels.push(t);
      return t;
    };
    addSectionLabel(TOOLS.sectionHeaderY, 'Scout');
    addSectionLabel(TOOLS.hireHeaderY, 'Hire');
    addSectionLabel(TOOLS.buildHeaderY, 'Build');
    addSectionLabel(TOOLS.autoHeaderY, 'Automate');
    this.makeButton(
      game,
      TOOLS.btnX,
      TOOLS.exploreY,
      'Explore →',
      'explore',
      TOOL_COLORS.explore
    );
    this.makeButton(
      game,
      TOOLS.btnX,
      TOOLS.huntY,
      'Hunt →',
      'hunt',
      TOOL_COLORS.hunt
    );
    this.makeButton(
      game,
      TOOLS.btnX,
      TOOLS.rangerY,
      'Ranger',
      'guild_ranger',
      TOOL_COLORS.guild_ranger
    );
    this.makeButton(
      game,
      TOOLS.btnX,
      TOOLS.wizardY,
      'Wizard',
      'guild_wizard',
      TOOL_COLORS.guild_wizard
    );
    this.makeButton(
      game,
      TOOLS.btnX,
      TOOLS.warriorY,
      'Warrior',
      'guild_warrior',
      TOOL_COLORS.guild_warrior
    );
    this.makeButton(
      game,
      TOOLS.btnX,
      TOOLS.towerY,
      'Tower',
      'tower',
      TOOL_COLORS.tower
    );
    this.upgradeBtn = this.add
      .rectangle(TOOLS.btnX, TOOLS.upgradeY, TOOLS.btnW, TOOLS.btnH, TOOL_COLORS.upgrade, 0.95)
      .setOrigin(0)
      .setStrokeStyle(1, 0x5c677d, 0.9)
      .setInteractive({ useHandCursor: true });
    this.upgradeTxt = this.add
      .text(
        TOOLS.btnX + 10,
        TOOLS.upgradeY + 7,
        `Upgrade hall (${GUILD_UPGRADE_COST[2]}–${GUILD_UPGRADE_COST[3]}g)`,
        {
          fontSize: '12px',
          fontFamily: UI_FONT,
          color: '#f8f9fa',
          fontStyle: 'bold',
        }
      )
      .setInteractive({ useHandCursor: true });
    this.upgradeBtn.setScrollFactor(0).setDepth(1000);
    this.upgradeTxt.setScrollFactor(0).setDepth(1001);
    const upClick = () => {
      if (!this.upgradeEnabled) {
        this.showPanelHint(
          'Select a guild hall on the map, then upgrade (75g / 120g)',
          TOOLS.upgradeY + TOOLS.btnH + 4
        );
        return;
      }
      this.resetHintPosition();
      game.events.emit(GAME_EVENTS.upgradeGuildClick);
    };
    this.upgradeBtn.on('pointerdown', upClick);
    this.upgradeTxt.on('pointerdown', upClick);

    this.autopilotBox = this.add
      .rectangle(TOOLS.btnX, TOOLS.autopilotY, 14, 14, 0x2d3a4f, 1)
      .setOrigin(0, 0)
      .setStrokeStyle(2, 0x5c677d)
      .setInteractive({ useHandCursor: true })
      .setScrollFactor(0)
      .setDepth(1001);
    this.autopilotMark = this.add
      .text(TOOLS.btnX + 3, TOOLS.autopilotY + 1, '', {
        fontSize: '11px',
        color: '#06d6a0',
        fontStyle: 'bold',
      })
      .setInteractive({ useHandCursor: true })
      .setScrollFactor(0)
      .setDepth(1001);
    this.autopilotLabelText = this.add
      .text(TOOLS.btnX + 20, TOOLS.autopilotY, 'Autopilot', {
        fontSize: '12px',
        color: '#f1faee',
      })
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.toggleAutopilot(game))
      .setScrollFactor(0)
      .setDepth(1001);
    const autopilotToggle = () => this.toggleAutopilot(game);
    this.autopilotBox.on('pointerdown', autopilotToggle);
    this.autopilotMark.on('pointerdown', autopilotToggle);
    this.refreshAutopilotCheckbox();

    this.debugStripText = this.add
      .text(STATUS_PANEL.x + STATUS_PANEL.pad, footerY() - 14, '', {
        fontSize: '10px',
        color: '#6c757d',
        fontFamily: UI_FONT_MONO,
      })
      .setScrollFactor(0)
      .setDepth(1001)
      .setVisible(this.showDebugStrip);

    this.bottomChrome = this.add.graphics().setScrollFactor(0).setDepth(999);
    this.footerHelpText = this.add
      .text(
        FOOTER.x + 8,
        footerY() + 4,
        'Pan: drag · Space+drag · WASD  |  Right-click: deselect  |  Zoom: wheel or slider  |  Esc cancel',
        { fontSize: '11px',        fontFamily: UI_FONT,
        color: '#6c757d' }
      )
      .setScrollFactor(0)
      .setDepth(1001);

    this.setupZoomSlider(game);
    this.paintStatsEventDivider();
    this.applyResponsiveLayout();
    this.events.on('display-zoom-changed', () => primeSceneTexts(this));
    primeSceneTexts(this);
    this.scale.on('resize', () => this.applyResponsiveLayout());
    if (typeof window !== 'undefined') {
      window.addEventListener('resize', () => this.applyResponsiveLayout());
    }

    for (const t of [
      this.goldMainText,
      this.goldSubText,
      this.repTierText,
      this.slotLineText,
      this.repLabel,
      this.moraleLabel,
      this.eventLogText,
      this.heroListText,
      this.memorialText,
      this.buildingTitleText,
      this.buildingDetailText,
      this.hintText,
      this.threatLabelText,
      this.objectiveText,
      this.objectiveHelpBtn,
    ]) {
      t.setScrollFactor(0).setDepth(1001);
    }
    this.repBar.setScrollFactor(0).setDepth(1001);
    this.moraleBar.setScrollFactor(0).setDepth(1001);
    this.threatGfx.setScrollFactor(0).setDepth(1002);
    this.selectionDivider.setScrollFactor(0).setDepth(1001);
    this.statsEventDivider.setScrollFactor(0).setDepth(1001);
    this.repMoraleDivider.setScrollFactor(0).setDepth(1001);
    this.buildingHpBar.setScrollFactor(0).setDepth(1001);
    this.heroCardBg.setScrollFactor(0).setDepth(1000);
    this.npcPanel.setScrollFactor(0).setDepth(1001);
    this.raidBanner.setScrollFactor(0).setDepth(1002);

    this.input.keyboard?.on('keydown-ESC', () => {
      if (
        this.startGameUiActive ||
        this.gameOverUiActive ||
        this.campaignVictoryUiActive
      ) {
        return;
      }
      if (this.activePlacementMode !== 'none') {
        game.events.emit(GAME_EVENTS.cancelPlacement);
      }
    });

    this.bindMapPointerBridge(game);

    game.events.on(GAME_EVENTS.cancelPlacement, () => {
      this.activePlacementMode = 'none';
      this.clearPlacementUi();
    });

    game.events.on(GAME_EVENTS.simUpdate, (data: SimUpdatePayload) => {
      this.refreshFromSim(data);
      this.registerDebugRects(data);
    });

    game.events.on(GAME_EVENTS.tileSelected, (payload: TileSelectedPayload) => {
      const gameScene = this.scene.get('GameScene') as GameScene;
      if (gameScene?.hasSelectedUnit()) {
        this.setMapInspectVisible(false);
        return;
      }
      this.setMapInspectVisible(true);
      this.refreshSelectionPanel(
        payload.building,
        payload.tower,
        payload.tileInfo
      );
    });

    game.events.on(
      GAME_EVENTS.placementHover,
      (payload: PlacementHoverPayload) => {
        const labels: Record<PlacementHoverPayload['validity'], string> = {
          valid: 'Valid placement',
          blocked: 'Not connected to invasion routes',
          water: 'Cannot place on water',
          out: '',
        };
        if (labels[payload.validity]) this.hintText.setText(labels[payload.validity]);
      }
    );

    game.events.on(GAME_EVENTS.placementFailed, (msg: string) => {
      this.notify(msg);
    });

    game.events.on(GAME_EVENTS.autopilotPlaced, (msg: string) => {
      this.notify(msg);
    });

    game.events.on(
      GAME_EVENTS.flagBroadcast,
      (payload: FlagBroadcastPayload) => {
        this.notify(
          `${payload.count} hero${payload.count === 1 ? '' : 'es'} answering ${payload.type} flag`
        );
      }
    );

    game.events.on(GAME_EVENTS.heroFallen, () => {
      this.notify('A hero has fallen — see memorial below', 6000);
    });

    game.events.on(GAME_EVENTS.gameOver, (payload: GameOverPayload) => {
      this.clearPlacementUi();
      this.setGameOverUi(true, payload);
      this.dismissRaidBanner(true);
      this.toastQueue.clear();
      this.hintText.setText('');
    });

    game.events.on(
      GAME_EVENTS.campaignComplete,
      (payload: CampaignCompletePayload) => {
        this.clearPlacementUi();
        this.setCampaignVictoryUi(true, payload);
        this.dismissRaidBanner(true);
        this.toastQueue.clear();
        this.hintText.setText('');
      }
    );

    game.events.on(
      GAME_EVENTS.raidTelegraph,
      (payload: RaidTelegraphPayload) => {
        const key = `telegraph:${payload.name}`;
        const view = this.raidBannerCtrl.resolveTelegraph(payload);
        if (view && key !== this.raidBannerAutoHiddenKey) {
          this.lastRaidBannerKey = key;
          this.setRaidBanner(view.text, view.severity, view.persistWhileRaid);
        } else {
          this.setRaidBanner(null);
        }
      }
    );

    this.time.addEvent({
      delay: 250,
      loop: true,
      callback: () => {
        if (this.toastQueue.tick(this.time.now)) {
          this.applyHintDisplay();
        }
      },
    });

    this.runLayoutSelfCheck();

    this.layoutToolPanel(this.scale.width);

    const pending = game.getPendingStartPrompt();
    if (pending) {
      this.presentStartModal(pending);
    }
  }

  /**
   * UIScene is the top input layer (`setTopOnly`); forward map-area clicks to
   * GameScene when the pointer did not hit an interactive HUD widget.
   */
  private setMapInspectVisible(visible: boolean): void {
    this.buildingTitleText.setVisible(visible);
    this.buildingDetailText.setVisible(visible);
    if (!visible) {
      this.setBuildingHpBarVisible(false);
      this.selectionDivider.clear();
    }
  }

  private bindMapPointerBridge(game: GameScene): void {
    if (this.mapPointerBridgeBound) return;
    this.mapPointerBridgeBound = true;

    const hudDims = () => ({ w: this.scale.width, h: this.scale.height });
    const mapBlocked = () =>
      this.startGameUiActive ||
      this.gameOverUiActive ||
      this.campaignVictoryUiActive;

    const shouldForward = (
      pointer: Phaser.Input.Pointer,
      over: Phaser.GameObjects.GameObject[]
    ) => {
      if (mapBlocked()) return false;
      if (pointerInHudZone(pointer.x, pointer.y, hudDims())) return false;
      return over.length === 0;
    };

    this.input.on(
      'pointerdown',
      (
        pointer: Phaser.Input.Pointer,
        currentlyOver: Phaser.GameObjects.GameObject[]
      ) => {
        if (!shouldForward(pointer, currentlyOver)) return;
        game.onMapPointerDown(pointer);
      }
    );
    this.input.on(
      'pointermove',
      (
        pointer: Phaser.Input.Pointer,
        currentlyOver: Phaser.GameObjects.GameObject[]
      ) => {
        if (mapBlocked()) return;
        if (pointer.isDown) {
          game.onMapPointerMove(pointer);
          return;
        }
        if (!shouldForward(pointer, currentlyOver)) return;
        game.onMapPointerMove(pointer);
      }
    );
    this.input.on(
      'pointerup',
      (
        pointer: Phaser.Input.Pointer,
        currentlyOver: Phaser.GameObjects.GameObject[]
      ) => {
        if (!shouldForward(pointer, currentlyOver)) return;
        game.onMapPointerUp(pointer);
      }
    );
  }

  private presentStartModal(payload: StartGamePromptPayload): void {
    if (this.startGameOverlay.isVisible()) return;
    this.startGameUiActive = true;
    this.setGameplayHudVisible(false);
    const game = this.scene.get('GameScene') as GameScene;
    game?.setKeyboardBlockedByUi(true);
    this.startGameOverlay.show(payload);
  }

  /** Hide in-game chrome while the HTML start dialog is up. */
  private setGameplayHudVisible(visible: boolean): void {
    for (const child of this.children.list) {
      const go = child as Phaser.GameObjects.GameObject &
        Phaser.GameObjects.Components.Depth &
        Phaser.GameObjects.Components.Visible;
      if (go === this.raidBanner) continue;
      if (go.depth >= 997) {
        go.setVisible(visible);
      }
    }
    if (!visible) {
      this.setRaidBanner(null);
    }
  }

  private setGameOverUi(active: boolean, payload?: GameOverPayload): void {
    const game = this.scene.get('GameScene') as GameScene;
    if (active) {
      if (!payload || this.gameOverUiActive) return;
      this.startGameUiActive = false;
      this.startGameOverlay.hide();
      this.setCampaignVictoryUi(false);
      game?.setKeyboardBlockedByUi(true);
      this.gameOverUiActive = true;
      this.gameOverOverlay.show(payload);
      return;
    }
    if (!this.gameOverUiActive) return;
    this.gameOverUiActive = false;
    this.gameOverOverlay.hide();
    game?.setKeyboardBlockedByUi(false);
  }

  private setCampaignVictoryUi(
    active: boolean,
    payload?: CampaignCompletePayload
  ): void {
    const game = this.scene.get('GameScene') as GameScene;
    if (active) {
      if (!payload || this.campaignVictoryUiActive) return;
      this.startGameUiActive = false;
      this.startGameOverlay.hide();
      this.gameOverUiActive = false;
      this.gameOverOverlay.hide();
      game?.setKeyboardBlockedByUi(true);
      this.campaignVictoryUiActive = true;
      this.campaignVictoryOverlay.show(payload);
      return;
    }
    if (!this.campaignVictoryUiActive) return;
    this.campaignVictoryUiActive = false;
    this.campaignVictoryOverlay.hide();
    game?.setKeyboardBlockedByUi(false);
  }

  private setupZoomSlider(game: GameScene): void {
    const z = ZOOM_SLIDER;
    const zoom = layoutZoomSlider(this.scale.width, this.scale.height);
    this.zoomFill = this.add.graphics().setScrollFactor(0).setDepth(1002);
    this.zoomTrack = this.add
      .rectangle(zoom.cx, zoom.trackY, z.w, z.h, 0x343a40, 0.85)
      .setStrokeStyle(1, 0x495057)
      .setScrollFactor(0)
      .setDepth(1002)
      .setInteractive({ useHandCursor: true });
    this.zoomLabelText = this.add
      .text(zoom.cx, zoom.labelY, 'Map zoom — drag bar', {
        fontSize: '11px',
        fontFamily: UI_FONT,
        color: '#ced4da',
      })
      .setOrigin(0.5, 1)
      .setScrollFactor(0)
      .setDepth(1002);

    const trackY = () =>
      layoutZoomSlider(this.scale.width, this.scale.height).trackY;
    const sliderX = () =>
      layoutZoomSlider(this.scale.width, this.scale.height).x;
    const applyZoom = (ptrX: number) => {
      const t = Phaser.Math.Clamp((ptrX - sliderX()) / z.w, 0, 1);
      game.setZoomLevel(sliderValueToZoom(t));
      this.paintZoomFill(t);
    };
    this.zoomTrack.on('pointerdown', (p: Phaser.Input.Pointer) => applyZoom(p.x));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!p.isDown) return;
      const bounds = this.zoomTrack.getBounds();
      if (bounds.contains(p.x, p.y) || Math.abs(p.y - trackY()) < 24) {
        applyZoom(p.x);
      }
    });
    this.paintZoomFill(zoomToSliderValue(MIN_ZOOM));
  }

  private paintZoomFill(t: number): void {
    const z = ZOOM_SLIDER;
    const slider = layoutZoomSlider(this.scale.width, this.scale.height);
    this.zoomFill.clear();
    this.zoomFill.fillStyle(0x06d6a0, 0.9);
    this.zoomFill.fillRect(slider.x, slider.y + 2, Math.max(4, z.w * t), z.h - 4);
    const zoomLevel = sliderValueToZoom(t);
    this.zoomLabelText.setText(
      `Map zoom ${zoomLevel.toFixed(2)} · drag bar (${MIN_ZOOM.toFixed(2)}–${MAX_ZOOM.toFixed(2)})`
    );
  }

  /** Dev-only: log layout issues at boot (run `npm run test:ui` in CI). */
  private runLayoutSelfCheck(): void {
    const issues = analyzeUiRects(getDefaultHudRects(true));
    if (issues.length > 0) {
      console.warn('[UI layout] Run npm run test:ui — issues:', issues);
    }
  }

  private refreshFromSim(data: SimUpdatePayload): void {
    if (data.gameOver) {
      return;
    }
    if (this.gameOverUiActive) {
      this.setGameOverUi(false);
    }

    if (!this.objectiveShown) {
      this.objectiveShown = true;
      this.objectiveFullText = `Objective: discover ${data.poisTotal} sites · survive raids · raise reputation to 70`;
    }

    const gold = Math.floor(data.resources.gold);
    this.goldMainText.setText(`◎ ${gold}g`);
    this.goldSubText.setText(formatGoldHudSubline(data));
    if (this.showDebugStrip) {
      this.debugStripText.setText(data.debugLine);
      this.debugStripText.setY(footerY(this.scale.height) - 14);
    }
    this.paintZoomFill(zoomToSliderValue(data.zoomLevel));
    const tier = reputationTierLines(data.reputation);
    this.repTierText.setText(`${tier.line1}\n${tier.line2}`);
    const slotParts = [
      `${data.fieldableSlots} hero slot${data.fieldableSlots === 1 ? '' : 's'}`,
      data.nextPrestige !== null ? `next slot at rep ${data.nextPrestige}` : '',
      data.dormantHeroes > 0 ? `${data.dormantHeroes} waiting` : '',
    ].filter(Boolean);
    this.slotLineText.setText(slotParts.join(' · '));
    this.drawRepBar(data.reputation.value);
    this.drawMoraleBar(data.morale.value, data.morale.label, data.morale.economyMult);
    this.paintRepMoraleDivider();
    this.paintStatsEventDivider();
    this.drawThreatBar(data);
    this.eventLogText.setText(
      formatEventLogBlock(buildHudEventLines(data), data.simMinute)
    );
    this.refreshMemorials(data.memorials);

    const activeAll = data.npcs.filter((n) => n.alive && n.isActive);
    const active = activeAll.filter((n) => !n.homeTowerId);
    const dormant = data.npcs.filter((n) => n.alive && !n.isActive);
    if (activeAll.length > 0) {
      const guardCount = data.npcs.filter(
        (n) => n.alive && n.isActive && n.homeTowerId
      ).length;

      if (data.selectedUnit) {
        this.setHeroPortraitShown(true);
        this.layoutHeroCardText(true);
        this.updateUnitCard(data.selectedUnit);
        const skipNpcId =
          data.selectedUnit.kind === 'npc' ? data.selectedUnit.id : null;
        const others = active.filter((h) => h.id !== skipNpcId);
        const extra = [
          ...others.map((h) => `• ${h.name}`),
          ...(guardCount > 0
            ? [`• ${guardCount} guard${guardCount > 1 ? 's' : ''} posted`]
            : []),
          ...dormant.map((h) => `○ ${h.name}`),
        ];
        const maxLines = 3;
        const shown = extra.slice(0, maxLines);
        if (extra.length > maxLines) {
          shown.push(`+${extra.length - maxLines} more`);
        }
        this.heroListText.setText(shown.join('\n'));
      } else {
        this.setHeroPortraitShown(false);
        this.layoutHeroCardText(false);
        this.npcNameText.setText('Party');
        this.npcStatusText.setText('Click a unit on the map to inspect');
        this.npcStatsText.setText('');
        const roster = [
          ...active.map((h) => `• ${h.name}`),
          ...(guardCount > 0
            ? [`• ${guardCount} guard${guardCount > 1 ? 's' : ''} posted`]
            : []),
          ...dormant.map((h) => `○ ${h.name}`),
        ];
        const maxLines = 4;
        const shown = roster.slice(0, maxLines);
        if (roster.length > maxLines) {
          shown.push(`+${roster.length - maxLines} more`);
        }
        this.heroListText.setText(shown.join('\n'));
      }
    } else if (dormant.length > 0) {
      this.setHeroPortraitShown(false);
      this.layoutHeroCardText(false);
      this.npcNameText.setText('Heroes await prestige');
      this.npcStatusText.setText(`${dormant.length} recruited, not yet visible`);
      this.npcStatsText.setText(`Raise rep to ${data.nextPrestige ?? 30}`);
      this.heroListText.setText(dormant.map((h) => `○ ${h.name} (${h.class})`).join('\n'));
    } else {
      this.setHeroPortraitShown(false);
      this.layoutHeroCardText(false);
      this.npcNameText.setText('No heroes yet');
      this.npcStatusText.setText(`Build a guild hall (${data.guildBuildCost}g)`);
      this.npcStatsText.setText('');
      this.heroListText.setText('');
    }

    const raidKey = raidBannerKey(data);
    if (!raidKey) {
      this.raidBannerAutoHiddenKey = null;
    }
    const raidView = this.raidBannerCtrl.resolve(data);
    if (
      raidView &&
      raidKey &&
      raidKey !== this.raidBannerAutoHiddenKey
    ) {
      this.lastRaidBannerKey = raidKey;
      this.setRaidBanner(
        raidView.text,
        raidView.severity,
        raidView.persistWhileRaid
      );
    } else if (!raidView || raidKey === this.raidBannerAutoHiddenKey) {
      this.setRaidBanner(null);
    }

    this.activePlacementMode = data.placementMode;
    this.updateModeHighlight(data.placementMode);
    if (data.placementMode !== 'none') {
      this.showModeChip(data.placementMode, data);
    } else {
      this.hideModeChip();
    }

    if (data.selectedUnit) {
      this.setMapInspectVisible(false);
    } else {
      this.setMapInspectVisible(true);
      this.refreshSelectionPanel(
        data.selectedBuilding,
        data.selectedTower,
        data.selectedTileInfo
      );
    }
    this.refreshToolbarAfford(data);

    if (data.autopilotEnabled !== this.autopilotOn) {
      this.autopilotOn = data.autopilotEnabled;
      this.refreshAutopilotCheckbox();
    }

    if (data.placementMode === 'none') {
      this.applyHintDisplay();
    }
  }

  private notify(message: string, durationMs?: number): void {
    this.toastQueue.enqueue(
      message,
      durationMs ?? 4500,
      this.time.now
    );
    this.applyHintDisplay();
  }

  private dismissToolNotifications(): void {
    if (this.toastQueue.isActive(this.time.now)) {
      this.toastQueue.dismiss(this.time.now);
    }
    this.dismissObjectiveToast();
    this.applyHintDisplay();
  }

  private dismissObjectiveToast(): void {
    this.tweens.killTweensOf(this.objectiveText);
    this.objectiveText.setAlpha(0);
    this.objectiveHelpBtn.setAlpha(0.75);
  }

  private applyHintDisplay(): void {
    const now = this.time.now;
    const toastActive = this.toastQueue.isActive(now);
    const text = toastActive
      ? `${this.toastQueue.getDisplayText(now)} · click to dismiss`
      : '';
    this.hintText.setText(text);
    this.hintText.setAlpha(text ? 1 : 0);
    if (!text) {
      this.resetHintPosition();
    }
  }

  private clearPlacementUi(): void {
    this.activePlacementMode = 'none';
    this.updateModeHighlight('none');
    this.hideModeChip();
  }

  private resetHintPosition(): void {
    this.hintText.setY(TOOL_PANEL.y + TOOLS.autopilotHintY);
  }

  private showPanelHint(message: string, _localY: number): void {
    this.notify(message);
  }

  private toggleObjectiveHelp(): void {
    if (this.objectiveText.alpha > 0.5) {
      this.dismissObjectiveToast();
      return;
    }
    this.objectiveText.setText(this.objectiveFullText);
    this.tweens.add({ targets: this.objectiveText, alpha: 0.85, duration: 200 });
  }

  private applyResponsiveLayout(): void {
    const w = this.scale.width;
    const h = this.scale.height;
    const fy = footerY(h);
    const z = ZOOM_SLIDER;
    const hud = topHudLayout(w);
    const zoom = layoutZoomSlider(w, h);
    this.raidBanner.setPosition(hud.cx, hud.raidY);
    if (this.modeChip.visible) {
      this.modeChip.setPosition(hud.cx, MODE_CHIP.y);
    }
    this.paintTopHudStrip(hud);
    this.layoutTopCenterTexts(hud, this.raidBanner.visible);
    this.zoomTrack.setPosition(zoom.cx, zoom.trackY);
    this.zoomTrack.setSize(z.w, z.h);
    this.zoomLabelText.setPosition(zoom.cx, zoom.labelY);
    this.layoutToolPanel(w);
    this.footerHelpText.setY(fy + 4);
    this.bottomChrome.clear();
    this.bottomChrome.fillStyle(0x12182a, 0.94);
    this.bottomChrome.fillRect(0, zoom.dividerY, w, h - zoom.dividerY);
    this.bottomChrome.lineStyle(1, 0x2d3a4f, 0.6);
    this.bottomChrome.lineBetween(0, zoom.dividerY, w, zoom.dividerY);

    const game = this.scene.get('GameScene') as GameScene | undefined;
    game?.relayoutMap();
    primeSceneTexts(this);
  }

  private layoutTopCenterTexts(
    hud: ReturnType<typeof topHudLayout>,
    raidVisible: boolean
  ): void {
    this.threatLabelText.setPosition(hud.cx, hud.threatLabelY);
    this.threatLabelText.setWordWrapWidth(hud.stripW - 40, true);
    this.threatLabelText.setVisible(!raidVisible);
    this.objectiveHelpBtn
      .setPosition(hud.cx, hud.objectiveBtnY)
      .setDepth(1003);
    this.objectiveText.setPosition(hud.cx, hud.objectiveTextY);
  }

  private layoutToolPanel(screenW: number): void {
    const px = toolPanelX(screenW);
    const py = TOOL_PANEL.y;
    const btnX = px + TOOL_PANEL.pad;

    this.toolPanelGfx.clear();
    this.toolPanelGfx.fillStyle(0x16213e, 1);
    this.toolPanelGfx.fillRoundedRect(px, py, TOOL_PANEL.w, TOOL_PANEL.h, 8);
    this.toolPanelGfx.lineStyle(1, 0x2d3a4f, 0.8);
    this.toolPanelGfx.strokeRoundedRect(px, py, TOOL_PANEL.w, TOOL_PANEL.h, 8);

    const sectionHeaderYs = [
      TOOLS.sectionHeaderY,
      TOOLS.hireHeaderY,
      TOOLS.buildHeaderY,
      TOOLS.autoHeaderY,
    ];
    for (let i = 0; i < this.toolSectionLabels.length; i++) {
      this.toolSectionLabels[i].setPosition(btnX, py + sectionHeaderYs[i]);
    }

    for (const btn of this.buttons) {
      const y = py + btn.anchorY;
      btn.bg.setPosition(btnX, y);
      btn.text.setPosition(btnX + SPACE.sm + 2, y + 7);
    }

    this.upgradeBtn.setPosition(btnX, py + (TOOLS.upgradeY - TOOL_PANEL.y));
    this.upgradeTxt.setPosition(btnX + 10, py + (TOOLS.upgradeY - TOOL_PANEL.y) + 7);
    this.autopilotBox.setPosition(btnX, py + (TOOLS.autopilotY - TOOL_PANEL.y));
    this.autopilotMark.setPosition(
      btnX + 3,
      py + (TOOLS.autopilotY - TOOL_PANEL.y) + 1
    );
    this.autopilotLabelText.setPosition(
      btnX + 20,
      py + (TOOLS.autopilotY - TOOL_PANEL.y)
    );
    this.hintText.setX(btnX + 8);
    this.hintText.setY(py + TOOLS.autopilotHintY);
  }

  private paintTopHudStrip(hud: ReturnType<typeof topHudLayout>): void {
    this.topHudBg.clear();
    this.topHudBg.fillStyle(0x12182a, 0.92);
    this.topHudBg.fillRoundedRect(hud.stripX, hud.stripY, hud.stripW, hud.stripH, 8);
    this.topHudBg.lineStyle(1, 0x2d3a4f, 0.75);
    this.topHudBg.strokeRoundedRect(hud.stripX, hud.stripY, hud.stripW, hud.stripH, 8);
    this.topHudBg.lineStyle(1, 0x3d5a80, 0.45);
    this.topHudBg.lineBetween(
      hud.stripX + 12,
      OBJECTIVE_HELP.y + 18,
      hud.stripX + hud.stripW - 12,
      OBJECTIVE_HELP.y + 18
    );
  }

  private drawThreatBar(data: SimUpdatePayload): void {
    const t = THREAT_BAR;
    const hud = topHudLayout(this.scale.width);
    const x = hud.threatBarX;
    const y = hud.threatBarY;
    this.threatGfx.clear();
    this.threatGfx.fillStyle(0x2d3a4f, 1);
    this.threatGfx.fillRoundedRect(x, y, t.w, t.h, 4);

    const s = data.peaceProgress.skirmishes;
    const m = Math.max(1, data.peaceProgress.untilMajor);
    let fillColor = 0x52b788;
    let fillW = 0;
    let label = `Peace ${s}/${m} until major invasion`;
    const atPeace = !data.raidActive && !data.raidTelegraphing;

    if (data.raidTelegraphing) {
      fillW = t.w;
      fillColor = 0xff9f1c;
      label = `Major assault incoming — ${data.raidName ?? 'Raid'}`;
      this.stopThreatPulse();
    } else if (data.raidActive) {
      fillW = t.w;
      fillColor = 0xef476f;
      const kind = data.raidIsMajor ? 'Major raid' : 'Skirmish';
      label = `${kind}: ${data.raidName ?? 'Raid'}`;
      this.stopThreatPulse();
    } else if (atPeace) {
      if (s >= m - 1) fillColor = 0xef476f;
      else if (s >= 1) fillColor = 0xe9c46a;
      else fillColor = 0x52b788;
      fillW = s <= 0 ? 0 : Math.max(10, (s / m) * t.w);
      if (s >= m - 1) this.startThreatPulse();
      else this.stopThreatPulse();
    }

    if (fillW > 0) {
      this.threatGfx.fillStyle(fillColor, 1);
      this.threatGfx.fillRoundedRect(x, y, fillW, t.h, 4);
    }

    for (let i = 1; i < m; i++) {
      const tickX = x + (i / m) * t.w;
      this.threatGfx.lineStyle(1, 0x0f1118, 0.5);
      this.threatGfx.lineBetween(tickX, y + 1, tickX, y + t.h - 1);
    }

    this.threatLabelText.setText(this.truncateThreatLabel(label));
    this.layoutTopCenterTexts(hud, this.raidBanner.visible);
  }

  private truncateThreatLabel(label: string): string {
    const max = 48;
    if (label.length <= max) return label;
    const slice = label.slice(0, max - 1);
    const lastSpace = slice.lastIndexOf(' ');
    const cut = lastSpace > 20 ? slice.slice(0, lastSpace) : slice;
    return `${cut}…`;
  }

  private startThreatPulse(): void {
    if (this.threatPulseTween?.isPlaying()) return;
    this.threatPulseTween = this.tweens.add({
      targets: this.threatGfx,
      alpha: { from: 1, to: 0.45 },
      duration: 480,
      yoyo: true,
      repeat: -1,
    });
  }

  private stopThreatPulse(): void {
    this.threatPulseTween?.stop();
    this.threatPulseTween = undefined;
    this.threatGfx.setAlpha(1);
  }

  private toggleAutopilot(game: GameScene): void {
    this.autopilotOn = !this.autopilotOn;
    this.refreshAutopilotCheckbox();
    game.events.emit(GAME_EVENTS.autopilotToggle, this.autopilotOn);
    this.notify(
      this.autopilotOn
        ? 'Autopilot on — optimal towers & guilds'
        : 'Autopilot off'
    );
  }

  private refreshAutopilotCheckbox(): void {
    this.autopilotBox.setFillStyle(this.autopilotOn ? 0x06d6a0 : 0x2d3a4f);
    this.autopilotMark.setText(this.autopilotOn ? '✓' : '');
  }

  private registerDebugRects(data: SimUpdatePayload): void {
    if (!this.debugOverlay.isEnabled()) return;
    this.debugOverlay.clearRects();
    for (const rect of getDefaultHudRects(data.placementMode !== 'none')) {
      this.debugOverlay.registerRect(rect);
    }
    this.debugOverlay.redraw();
  }

  private drawPanel(x: number, y: number, w: number, h: number) {
    const g = this.add.graphics();
    g.fillStyle(0x16213e, 1);
    g.fillRoundedRect(x, y, w, h, 8);
    g.lineStyle(1, 0x2d3a4f, 0.8);
    g.strokeRoundedRect(x, y, w, h, 8);
    g.setScrollFactor(0).setDepth(1000);
    return g;
  }

  private drawRepBar(value: number): void {
    const x = STATUS_PANEL.x + STATUS_PANEL.pad;
    const y = STATUS.repBarY;
    this.repBar.clear();
    this.repBar.fillStyle(0x2d3a4f, 1);
    this.repBar.fillRoundedRect(x, y, STATUS.repBarW, STATUS.repBarH, 4);
    const fill = (value / 100) * STATUS.repBarW;
    this.repBar.fillStyle(0xf4a261, 1);
    this.repBar.fillRoundedRect(x, y, fill, STATUS.repBarH, 4);
    this.repLabel.setText(`★ Reputation ${Math.round(value)}/100`);
  }

  private setHeroPortraitShown(visible: boolean): void {
    this.heroCardBg.setVisible(visible);
    this.heroCardBg.setActive(visible);
    this.npcPortrait.setVisible(visible);
    this.npcPortrait.setActive(visible);
    if (visible) {
      this.npcPortrait.setAlpha(1);
      this.npcPortrait.setPosition(
        STATUS.heroPortraitPad + STATUS.heroPortraitSize / 2,
        STATUS.heroPortraitSize / 2
      );
      this.npcPortrait.setDisplaySize(
        STATUS.heroPortraitSize,
        STATUS.heroPortraitSize
      );
    } else {
      this.npcPortrait.setAlpha(0);
      this.npcPortrait.setDisplaySize(0, 0);
      this.npcPortrait.setPosition(0, 0);
    }
  }

  /** Portrait shown: text beside image; otherwise align with other status lines. */
  private layoutHeroCardText(withPortrait: boolean): void {
    const textX = withPortrait ? STATUS.heroTextX : 0;
    const wrapW = withPortrait
      ? STATUS.contentW - STATUS.heroTextX
      : STATUS.contentW;
    this.npcNameText.setX(textX);
    this.npcStatusText.setX(textX);
    this.npcStatsText.setX(textX);
    this.npcStatsText.setWordWrapWidth(wrapW, true);
  }

  private updateUnitCard(unit: SelectedUnitCard): void {
    if (unit.portraitKey) {
      this.npcPortrait.setTexture(unit.portraitKey).clearTint();
    } else {
      const key = ensurePlaceholderPortrait(this.textures);
      this.npcPortrait
        .setTexture(key)
        .setTint(unit.portraitTint ?? 0xffffff);
    }
    this.npcNameText.setText(unit.titleLine);
    this.npcStatusText.setText(unit.statusLabel);
    this.npcStatusText.setColor(unit.statusColor);
    const hpPct = unit.maxHp > 0 ? unit.hp / unit.maxHp : 1;
    const hpColor =
      hpPct < 0.35 ? '#ef476f' : hpPct < 0.6 ? '#e9c46a' : '#a8dadc';
    this.npcStatsText.setText(unit.statLines.join('\n'));
    this.npcStatsText.setColor(hpColor);
  }

  private drawMoraleBar(value: number, label: string, _economyMult: number): void {
    const x = STATUS_PANEL.x + STATUS_PANEL.pad;
    const y = STATUS.moraleBarY;
    this.moraleBar.clear();
    this.moraleBar.fillStyle(0x2d3a4f, 1);
    this.moraleBar.fillRoundedRect(x, y, STATUS.repBarW, STATUS.moraleBarH, 4);
    const fill = (value / 100) * STATUS.repBarW;
    this.moraleBar.fillStyle(moraleBarColor(value), 1);
    this.moraleBar.fillRoundedRect(x, y, fill, STATUS.moraleBarH, 4);
    this.moraleLabel.setText(`♥ Morale ${Math.round(value)} · ${label}`);
  }

  private paintStatsEventDivider(): void {
    const x = STATUS_PANEL.x + STATUS_PANEL.pad;
    const y = STATUS.eventLogY - 6;
    this.statsEventDivider.clear();
    this.statsEventDivider.lineStyle(1, 0x3d5a80, 0.35);
    this.statsEventDivider.lineBetween(x, y, x + STATUS.repBarW, y);
  }

  private paintRepMoraleDivider(): void {
    const x = STATUS_PANEL.x + STATUS_PANEL.pad;
    const y = STATUS.repMoraleDividerY;
    this.repMoraleDivider.clear();
    this.repMoraleDivider.lineStyle(1, 0xffffff, 0.08);
    this.repMoraleDivider.lineBetween(x, y, x + STATUS.repBarW, y);
  }

  private paintSelectionDivider(): void {
    const x = STATUS_PANEL.x + STATUS_PANEL.pad;
    const y = STATUS.buildingTitleY - 10;
    this.selectionDivider.clear();
    this.selectionDivider.lineStyle(1, 0x3d5a80, 0.55);
    this.selectionDivider.lineBetween(x, y, x + STATUS.repBarW, y);
  }

  private refreshMemorials(
    memorials: SimUpdatePayload['memorials']
  ): void {
    if (memorials.length === 0) {
      this.memorialText.setText('');
      return;
    }
    const lines = memorials.map((m) => {
      const raid = m.diedInRaid ? ` (${m.diedInRaid})` : '';
      return `† ${m.name} · ${m.class}${raid}`;
    });
    this.memorialText.setText(`Memorial:\n${lines.join('\n')}`);
  }

  private setBuildingHpBarVisible(visible: boolean): void {
    this.buildingHpBar.setVisible(visible);
    if (!visible) {
      this.buildingHpBar.clear();
    }
  }

  private drawBuildingHpBar(
    x: number,
    barY: number,
    hp: number,
    maxHp: number
  ): void {
    this.buildingHpBar.clear();
    if (maxHp <= 0) {
      this.setBuildingHpBarVisible(false);
      return;
    }
    const pct = Phaser.Math.Clamp(hp / maxHp, 0, 1);
    const hpColor =
      pct > 0.6 ? 0x06d6a0 : pct > 0.35 ? 0xe9c46a : 0xef476f;
    this.setBuildingHpBarVisible(true);
    this.buildingHpBar.fillStyle(0x2d3a4f, 1);
    this.buildingHpBar.fillRoundedRect(
      x,
      barY,
      STATUS.repBarW,
      STATUS.buildingHpBarH,
      3
    );
    this.buildingHpBar.fillStyle(hpColor, 1);
    if (pct > 0) {
      this.buildingHpBar.fillRoundedRect(
        x,
        barY,
        STATUS.repBarW * pct,
        STATUS.buildingHpBarH,
        3
      );
    }
  }

  private refreshSelectionPanel(
    building: SelectedBuildingInfo | null | undefined,
    tower: SelectedTowerInfo | null | undefined,
    tileInfo?: SelectedTileInfo | null
  ): void {
    this.paintStatsEventDivider();
    this.paintSelectionDivider();
    const x = STATUS_PANEL.x + STATUS_PANEL.pad;
    const terrainLines = tileInfo?.detailLines ?? [];

    if (tower) {
      this.buildingTitleText.setText(`${tower.label}`);
      const showGuardHp =
        tower.defenderHp !== null &&
        tower.defenderMaxHp !== null &&
        tower.defenderMaxHp > 0;
      if (showGuardHp) {
        this.drawBuildingHpBar(
          x,
          STATUS.buildingHpBarY,
          tower.defenderHp!,
          tower.defenderMaxHp!
        );
        this.buildingDetailText.setY(STATUS.buildingDetailYWithHp);
      } else {
        this.setBuildingHpBarVisible(false);
        this.buildingDetailText.setY(STATUS.buildingDetailY);
      }
      this.buildingDetailText.setText(
        [...terrainLines, ...tower.detailLines].join('\n')
      );
      return;
    }

    if (!building) {
      this.setBuildingHpBarVisible(false);
      this.buildingDetailText.setY(STATUS.buildingDetailY);
      if (tileInfo) {
        this.buildingTitleText.setText(tileInfo.title);
        this.buildingDetailText.setText(tileInfo.detailLines.join('\n'));
      } else {
        this.buildingTitleText.setText('Click map to inspect');
        this.buildingDetailText.setText('');
      }
      return;
    }

    const lv =
      building.guildLevel !== null ? ` · Lv${building.guildLevel}` : '';
    const showHpBar = building.type !== 'graveyard';
    this.buildingTitleText.setText(
      showHpBar
        ? `${building.label}${lv} · HP ${Math.ceil(building.hp)}/${building.maxHp}`
        : `${building.label}${lv}`
    );
    if (showHpBar) {
      this.drawBuildingHpBar(
        x,
        STATUS.buildingHpBarY,
        building.hp,
        building.maxHp
      );
      this.buildingDetailText.setY(STATUS.buildingDetailYWithHp);
    } else {
      this.setBuildingHpBarVisible(false);
      this.buildingDetailText.setY(STATUS.buildingDetailY);
    }
    this.buildingDetailText.setText(
      [...terrainLines, ...building.detailLines].join('\n')
    );
  }

  private refreshToolbarAfford(data: SimUpdatePayload): void {
    this.toolbarCosts = {
      tower: data.towerCost,
      guild: data.guildBuildCost,
    };
    const gold = data.resources.gold;
    const costLabel: Partial<Record<PlacementMode, string>> = {
      explore: `Explore → (${FLAG_PLACE_COST.explore}g)`,
      hunt: `Hunt → (${FLAG_PLACE_COST.hunt}g)`,
      tower: `Tower (${data.towerCost}g)`,
      guild_ranger: `Ranger (${data.guildBuildCost}g)`,
      guild_wizard: `Wizard (${data.guildBuildCost}g)`,
      guild_warrior: `Warrior (${data.guildBuildCost}g)`,
    };
    for (const btn of this.buttons) {
      const can = canAffordPlacementMode(
        btn.mode,
        gold,
        data.towerCost,
        data.guildBuildCost
      );
      if (costLabel[btn.mode]) {
        btn.text.setText(costLabel[btn.mode]!);
      }
      this.setToolEnabled(btn, can);
    }

    const hall = data.selectedBuilding;
    this.upgradeEnabled = hall?.canUpgrade ?? false;
    if (hall?.isGuildHall && hall.upgradeCost !== null) {
      this.upgradeTxt.setText(`Upgrade (${hall.upgradeCost}g)`);
    } else if (hall?.isGuildHall && hall.guildLevel !== null) {
      this.upgradeTxt.setText(
        hall.upgradeCost === null ? 'Hall max level' : 'Upgrade hall'
      );
    } else {
      this.upgradeTxt.setText(
        `Upgrade hall (${GUILD_UPGRADE_COST[2]}–${GUILD_UPGRADE_COST[3]}g)`
      );
    }
    this.setUpgradeEnabled(this.upgradeEnabled, hall?.upgradeCost ?? null);
    this.updateModeHighlight(this.activePlacementMode);
  }

  private setUpgradeEnabled(enabled: boolean, cost: number | null): void {
    const btn = this.upgradeBtn;
    if (!btn?.scene) return;
    if (enabled) {
      btn.setAlpha(0.95);
      btn.setFillStyle(TOOL_COLORS.upgrade, 0.95);
      if (!btn.input) btn.setInteractive({ useHandCursor: true });
      this.upgradeTxt.setAlpha(1);
      this.upgradeTxt.setColor('#f8f9fa');
    } else {
      btn.setAlpha(0.85);
      btn.setFillStyle(0x264653, 0.9);
      btn.setStrokeStyle(1, 0x5c677d, 0.85);
      btn.isStroked = true;
      if (btn.input) btn.disableInteractive();
      this.upgradeTxt.setAlpha(0.95);
      this.upgradeTxt.setColor(cost !== null ? '#f07167' : '#ced4da');
    }
  }

  private setToolEnabled(btn: ToolButton, enabled: boolean): void {
    const bg = btn.bg;
    if (!bg?.scene) return;
    btn.enabled = enabled;
    if (enabled) {
      bg.setAlpha(0.95);
      bg.setFillStyle(btn.baseColor, 0.95);
      if (!bg.input) bg.setInteractive({ useHandCursor: true });
      btn.text.setAlpha(1);
      btn.text.setColor('#f8f9fa');
    } else {
      bg.setAlpha(0.28);
      bg.setFillStyle(0x343a40, 0.7);
      this.resetToolButtonStroke(btn);
      if (bg.input) bg.disableInteractive();
      btn.text.setAlpha(0.95);
      btn.text.setColor('#f07167');
    }
  }

  private makeButton(
    game: GameScene,
    x: number,
    y: number,
    label: string,
    mode: PlacementMode,
    color: number
  ): void {
    const bg = this.add
      .rectangle(x, y, TOOLS.btnW, TOOLS.btnH, color, 0.95)
      .setOrigin(0)
      .setInteractive({ useHandCursor: true });
    const text = this.add
      .text(x + SPACE.sm + 2, y + 7, label, {
        fontSize: '12px',
        fontFamily: UI_FONT,
        color: '#f8f9fa',
        fontStyle: 'bold',
      })
      .setInteractive({ useHandCursor: true });
    bg.setScrollFactor(0).setDepth(1000);
    text.setScrollFactor(0).setDepth(1001);
    const entry: ToolButton = {
      mode,
      bg,
      text,
      baseColor: color,
      enabled: true,
      label,
      anchorY: y - TOOL_PANEL.y,
    };
    const select = () => {
      if (!entry.enabled) {
        this.showPanelHint(
          placementAffordMessage(
            mode,
            this.toolbarCosts.tower,
            this.toolbarCosts.guild
          ),
          entry.anchorY + TOOLS.btnH + 4
        );
        return;
      }
      if (this.activePlacementMode === mode) {
        game.events.emit(GAME_EVENTS.cancelPlacement);
        this.clearPlacementUi();
        return;
      }
      this.resetHintPosition();
      this.activePlacementMode = mode;
      game.events.emit(GAME_EVENTS.setPlacementMode, mode);
      this.updateModeHighlight(mode);
      this.showModeChip(mode);
    };
    bg.on('pointerdown', select);
    text.on('pointerdown', select);
    this.buttons.push(entry);
  }

  private updateModeHighlight(mode: PlacementMode): void {
    for (const btn of this.buttons) {
      if (!btn.bg?.scene) continue;
      const active = mode === btn.mode && mode !== 'none';
      if (active) {
        btn.bg.setStrokeStyle(3, 0x06d6a0, 1);
        btn.bg.isStroked = true;
      } else {
        this.resetToolButtonStroke(btn);
      }
    }
  }

  private resetToolButtonStroke(btn: ToolButton): void {
    if (!btn.bg?.scene) return;
    if (btn.enabled) {
      btn.bg.setStrokeStyle(1, 0x5c677d, 0.55);
      btn.bg.isStroked = true;
    } else {
      btn.bg.setStrokeStyle(0, 0xffffff, 0);
      btn.bg.isStroked = false;
    }
  }

  private showModeChip(mode: PlacementMode, data?: SimUpdatePayload): void {
    this.modeChip.removeAll(true);
    const copy = MODE_CHIP_COPY[mode];
    const costSuffix =
      mode === 'tower'
        ? ` (${data?.towerCost ?? 25}g)`
        : mode === 'explore'
          ? ` (${FLAG_PLACE_COST.explore}g)`
          : mode === 'hunt'
            ? ` (${FLAG_PLACE_COST.hunt}g)`
            : isGuildPlacementMode(mode)
              ? ` (${data?.guildBuildCost ?? 55}g)`
              : '';
    const chipLabel = copy
      ? `${copy.title}${costSuffix}: ${copy.detail} · Esc`
      : '';
    const colors: Record<PlacementMode, number> = {
      none: 0,
      explore: 0x06d6a0,
      hunt: 0xef476f,
      tower: 0x5c677d,
      guild_ranger: 0x52b788,
      guild_wizard: 0x7b6cf6,
      guild_warrior: 0xc1121f,
    };
    const bg = this.add
      .rectangle(0, 0, MODE_CHIP.w, MODE_CHIP.h, colors[mode], 0.95)
      .setOrigin(0.5, 0);
    const label = this.add
      .text(0, 6, chipLabel, {
        fontSize: '11px',
        color: '#1a1a2e',
        align: 'center',
        wordWrap: { width: MODE_CHIP.w - 8 },
      })
      .setOrigin(0.5, 0);
    this.modeChip.setPosition(hudCenterX(this.scale.width), MODE_CHIP.y);
    this.modeChip.add([bg, label]);
    this.modeChip.setVisible(true);
    this.modeChip.setScrollFactor(0).setDepth(1003);
  }

  private hideModeChip(): void {
    this.modeChip.setVisible(false);
    this.modeChip.removeAll(true);
  }

  private dismissRaidBanner(userDismiss = false): void {
    if (userDismiss) {
      const key =
        this.raidBannerCtrl.getVisibleKey() ?? this.lastRaidBannerKey;
      this.raidBannerCtrl.dismiss(key);
      this.raidBannerAutoHiddenKey = null;
    }
    this.raidBannerTimer?.remove();
    this.raidBannerTimer = undefined;
    this.setRaidBanner(null);
  }

  /** Update raid banner only when copy changes to avoid flicker. */
  private setRaidBanner(
    text: string | null,
    severity: RaidBannerSeverity = 'danger',
    persistWhileRaid = false
  ): void {
    this.raidBannerTimer?.remove();
    this.raidBannerTimer = undefined;

    if (!text) {
      this.lastRaidBannerText = '';
      this.raidBanner.setVisible(false);
      this.layoutTopCenterTexts(topHudLayout(this.scale.width), false);
      return;
    }

    const colors: Record<RaidBannerSeverity, { fill: number; stroke: number }> = {
      info: { fill: 0x4cc9f0, stroke: 0x90e0ef },
      warn: { fill: 0xff9f1c, stroke: 0xffd166 },
      danger: { fill: 0xef476f, stroke: 0xff6b6b },
    };
    const c = colors[severity];
    this.raidBannerBg.setFillStyle(c.fill, 0.92);
    this.raidBannerBg.setStrokeStyle(2, c.stroke);

    this.raidBanner.setVisible(true);
    this.layoutTopCenterTexts(
      topHudLayout(this.scale.width),
      true
    );
    if (text !== this.lastRaidBannerText) {
      this.lastRaidBannerText = text;
      this.raidBannerText.setText(text);
    }

    if (!persistWhileRaid) {
      this.raidBannerTimer = this.time.delayedCall(8000, () => {
        this.raidBannerTimer = undefined;
        this.raidBannerAutoHiddenKey =
          this.raidBannerCtrl.getVisibleKey() ?? this.lastRaidBannerKey;
        this.setRaidBanner(null);
      });
    }
  }
}

interface ToolButton {
  mode: PlacementMode;
  bg: Phaser.GameObjects.Rectangle;
  text: Phaser.GameObjects.Text;
  baseColor: number;
  enabled: boolean;
  label: string;
  anchorY: number;
}

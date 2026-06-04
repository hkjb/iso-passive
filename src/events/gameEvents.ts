import type { PlacementMode } from '@/systems/map';
import type { SelectedBuildingInfo } from '@/simulation/buildingInfo';
import type { SelectedTowerInfo } from '@/simulation/towerInfo';
import type { SelectedTileInfo } from '@/ui/tileInspect';
import type { SelectedUnitCard } from '@/simulation/unitInspect';
import type { TaxCollectorStatus } from '@/systems/taxCollectorLogic';
import type { NpcClass, NpcBehavior, Personality, NpcStats } from '@/entities/NPC';
import type { BuildingType } from '@/entities/Building';

/**
 * Single source of truth for cross-scene event names. Emit and listen on the
 * GameScene's own emitter (`scene.events` in GameScene, `scene.get('GameScene').events`
 * in UIScene) so payloads stay on one bus.
 */
export const GAME_EVENTS = {
  simUpdate: 'sim-update',
  setPlacementMode: 'set-placement-mode',
  cancelPlacement: 'cancel-placement',
  upgradeGuildClick: 'upgrade-guild-click',
  autopilotToggle: 'autopilot-toggle',
  placementHover: 'placement-hover',
  placementFailed: 'placement-failed',
  autopilotPlaced: 'autopilot-placed',
  tileSelected: 'tile-selected',
  flagBroadcast: 'flag-broadcast',
  heroFallen: 'hero-fallen',
  gameOver: 'game-over',
  promptStartGame: 'prompt-start-game',
  raidTelegraph: 'raid-telegraph',
  raidStarted: 'raid-started',
  campaignComplete: 'campaign-complete',
} as const;

export interface HeroCardData {
  id: string;
  name: string;
  class: NpcClass;
  personality: Personality;
  portraitKey: string;
  alive: boolean;
  isActive: boolean;
  hp: number;
  maxHp: number;
  behavior: NpcBehavior;
  behaviorLabel: string;
  homeTowerId: string | null;
  stats: NpcStats;
}

export interface SimUpdatePayload {
  resources: { gold: number; population: number; populationCapacity: number };
  tax: TaxCollectorStatus;
  reputation: { value: number; lastRaidName: string | null };
  morale: {
    value: number;
    label: string;
    economyMult: number;
    flagDelayMs: number;
  };
  memorials: {
    name: string;
    class: string;
    diedInRaid: string | null;
  }[];
  npcs: HeroCardData[];
  buildings: { type: BuildingType; guildLevel: number | null }[];
  raidActive: boolean;
  raidTelegraphing: boolean;
  raidName: string | null;
  raidFront: string | null;
  raidIsMajor: boolean;
  enemyCount: number;
  peaceProgress: { skirmishes: number; untilMajor: number };
  growthHint: string;
  invasionFronts: string[];
  placementMode: PlacementMode;
  prestigeSlots: number;
  fieldableSlots: number;
  dormantHeroes: number;
  nextPrestige: number | null;
  marketDiscount: number;
  towerCost: number;
  guildBuildCost: number;
  selectedBuilding: SelectedBuildingInfo | null;
  selectedTower: SelectedTowerInfo | null;
  selectedTile: { x: number; y: number } | null;
  selectedTileInfo: SelectedTileInfo | null;
  selectedUnit: SelectedUnitCard | null;
  autopilotEnabled: boolean;
  gameOver: boolean;
  campaign: {
    levelId: number;
    levelName: string;
    majorsSurvived: number;
    majorsRequired: number;
  } | null;
  worldSeed: number;
  zoomLevel: number;
  poisFound: number;
  poisTotal: number;
  debugLine: string;
  goldIncomePerSec: number;
  /** Observed gold delta per second (spending shows negative). */
  goldNetPerSec: number;
  houseCount: number;
  simMinute: number;
}

export interface TileSelectedPayload {
  x: number;
  y: number;
  building: SelectedBuildingInfo | null;
  tower: SelectedTowerInfo | null;
  tileInfo: SelectedTileInfo | null;
}

export interface PlacementHoverPayload {
  tile: { x: number; y: number };
  validity: 'valid' | 'blocked' | 'water' | 'out';
}

export interface FlagBroadcastPayload {
  count: number;
  type: string;
}

export interface StartGamePromptPayload {
  previewSeed: number;
}

export interface GameOverPayload {
  gold: number;
  population: number;
  worldSeed: number;
  campaignLevel?: { id: number; name: string };
}

export interface CampaignCompletePayload {
  levelId: number;
  levelName: string;
  nextLevelId: number | null;
  worldSeed: number;
  gold: number;
  majorsSurvived: number;
}

export interface RaidTelegraphPayload {
  name: string;
  front: string;
  ms: number;
}

export interface RaidStartedPayload {
  name: string;
  front: string;
  isMajor: boolean;
  tileX: number;
  tileY: number;
}

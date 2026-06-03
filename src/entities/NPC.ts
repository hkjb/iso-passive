export type NpcClass = 'scout' | 'archer' | 'militia' | 'herbalist';
export type Personality = 'cautious' | 'reckless' | 'steady';
export type NpcBehavior =
  | 'idle'
  | 'wandering'
  | 'to_flag'
  | 'to_loot'
  | 'fleeing'
  | 'engaging'
  | 'resting';

export interface NpcStats {
  raidsSurvived: number;
  flagsAnswered: number;
  kills: number;
  companionsFielded: number;
}

export interface NpcMemorial {
  name: string;
  class: NpcClass;
  portraitKey: string;
  diedInRaid: string | null;
  stats: NpcStats;
}

const CLASS_HP: Record<NpcClass, number> = {
  scout: 85,
  archer: 70,
  militia: 120,
  herbalist: 55,
};

export interface NPC {
  id: string;
  name: string;
  class: NpcClass;
  personality: Personality;
  portraitKey: string;
  tileX: number;
  tileY: number;
  hp: number;
  maxHp: number;
  targetTileX: number | null;
  targetTileY: number | null;
  behavior: NpcBehavior;
  engageTargetId: string | null;
  wanderTimerMs: number;
  lastAttackMs: number;
  alive: boolean;
  /** Visible on map and participates in AI when true (prestige-gated). */
  isActive: boolean;
  homeGuildId: string | null;
  /** Stationed at a watch tower — stays near post, skips flag runs. */
  homeTowerId: string | null;
  stats: NpcStats;
}

let npcCounter = 0;

export function createNpc(
  name: string,
  npcClass: NpcClass,
  personality: Personality,
  portraitKey: string,
  tileX: number,
  tileY: number,
  homeGuildId: string | null = null,
  isActive = true,
  homeTowerId: string | null = null
): NPC {
  const maxHp = CLASS_HP[npcClass];
  return {
    id: `npc_${++npcCounter}`,
    name,
    class: npcClass,
    personality,
    portraitKey,
    tileX,
    tileY,
    hp: maxHp,
    maxHp,
    targetTileX: null,
    targetTileY: null,
    behavior: 'idle',
    engageTargetId: null,
    wanderTimerMs: 1500 + Math.random() * 2000,
    lastAttackMs: 0,
    alive: true,
    isActive,
    homeGuildId,
    homeTowerId,
    stats: {
      raidsSurvived: 0,
      flagsAnswered: 0,
      kills: 0,
      companionsFielded: 0,
    },
  };
}

export function npcToMemorial(npc: NPC, raidName: string | null): NpcMemorial {
  return {
    name: npc.name,
    class: npc.class,
    portraitKey: npc.portraitKey,
    diedInRaid: raidName,
    stats: { ...npc.stats },
  };
}

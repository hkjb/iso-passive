import { describe, expect, it } from 'vitest';
import { createNpc } from '@/entities/NPC';
import {
  MILITIA_FLEE_HP_RATIO,
  shouldEngage,
  shouldFlee,
} from './npcAi';

const enemy = { id: 'e1', tileX: 10, tileY: 10, hp: 50 };

describe('militia combat nerve', () => {
  it('engages raiders in range while healthy', () => {
    const npc = createNpc('Test', 'militia', 'reckless', 'p1', 12, 10);
    expect(shouldFlee(npc, enemy)).toBe(false);
    expect(shouldEngage(npc, enemy)).toBe(true);
  });

  it('flees when HP falls below the militia critical threshold', () => {
    const npc = createNpc('Test', 'militia', 'reckless', 'p1', 12, 10);
    npc.hp = npc.maxHp * MILITIA_FLEE_HP_RATIO;
    expect(shouldFlee(npc, enemy)).toBe(true);
    expect(shouldEngage(npc, enemy)).toBe(false);
  });

  it('does not use reckless never-flee for militia', () => {
    const npc = createNpc('Test', 'militia', 'reckless', 'p1', 12, 10);
    npc.hp = 1;
    expect(shouldFlee(npc, enemy)).toBe(true);
  });

  it('still applies personality flee rules to non-militia', () => {
    const archer = createNpc('A', 'archer', 'cautious', 'p2', 12, 10);
    archer.hp = archer.maxHp;
    expect(shouldFlee(archer, enemy)).toBe(true);
  });
});

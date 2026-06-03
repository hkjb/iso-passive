import { describe, expect, it } from 'vitest';
import { recruitClassForHall } from './guildHalls';

describe('guild halls', () => {
  it('ranger hall recruits scouts and archers', () => {
    expect(recruitClassForHall('guild_ranger', 0)).toBe('scout');
    expect(recruitClassForHall('guild_ranger', 1)).toBe('archer');
  });

  it('warrior hall recruits militia', () => {
    expect(recruitClassForHall('guild_warrior', 0)).toBe('militia');
  });

  it('wizard hall recruits herbalist', () => {
    expect(recruitClassForHall('guild_wizard', 0)).toBe('herbalist');
  });
});

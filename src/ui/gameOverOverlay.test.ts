// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GameOverOverlay } from './gameOverOverlay';

describe('GameOverOverlay', () => {
  let overlay: GameOverOverlay;

  beforeEach(() => {
    document.body.innerHTML = '';
    overlay = new GameOverOverlay();
  });

  afterEach(() => {
    overlay.destroy();
  });

  it('shows the played world seed in stats and pre-fills the input', () => {
    overlay.show({ gold: 54, population: 7, worldSeed: 4242 });
    const stats = document.querySelector('[data-stats]');
    expect(stats?.textContent).toContain('Seed 4242');
    expect(stats?.textContent).toContain('Gold 54');
    expect(document.querySelector<HTMLInputElement>('#game-over-seed')?.value).toBe(
      '4242'
    );
  });
});

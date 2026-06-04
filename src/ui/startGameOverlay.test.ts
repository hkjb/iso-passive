// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  StartGameOverlay,
  startSeedRequiresRestart,
} from './startGameOverlay';

describe('StartGameOverlay', () => {
  let overlay: StartGameOverlay;

  beforeEach(() => {
    document.body.innerHTML = '';
    overlay = new StartGameOverlay();
  });

  afterEach(() => {
    overlay.destroy();
  });

  it('is hidden until show()', () => {
    const root = document.getElementById('start-game-overlay');
    expect(root?.hidden).toBe(true);
    expect(overlay.isVisible()).toBe(false);
  });

  it('shows dialog with accessible structure', () => {
    overlay.show({ previewSeed: 4242 });
    expect(overlay.isVisible()).toBe(true);
    const root = document.getElementById('start-game-overlay');
    expect(root?.hidden).toBe(false);
    expect(root?.getAttribute('role')).toBe('dialog');
    expect(document.querySelector('.start-game-brand')?.textContent).toBe(
      'Passive'
    );
    expect(document.getElementById('start-game-title')?.textContent).toContain(
      'Begin your settlement'
    );
    expect(document.querySelector('.start-game-lead')?.textContent).toContain(
      'Survive raids'
    );
    const input = document.querySelector<HTMLInputElement>('#start-game-seed');
    expect(input?.placeholder).toContain('4242');
  });

  it('starts with blank seed when input is empty', () => {
    const onStart = vi.fn();
    overlay.setOnStart(onStart);
    overlay.show({ previewSeed: 99 });
    document.querySelector<HTMLButtonElement>('.start-game-start')!.click();
    expect(onStart).toHaveBeenCalledWith(undefined, undefined);
    expect(overlay.isVisible()).toBe(false);
    expect(document.getElementById('start-game-overlay')?.hidden).toBe(true);
  });

  it('parses numeric seed from input', () => {
    const onStart = vi.fn();
    overlay.setOnStart(onStart);
    overlay.show({ previewSeed: 1 });
    const input = document.querySelector<HTMLInputElement>('#start-game-seed')!;
    input.value = '4242';
    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })
    );
    expect(onStart).toHaveBeenCalledWith(4242, undefined);
  });

  it('lists ten campaign levels', () => {
    overlay.show({ previewSeed: 1 });
    overlay['setTab']('campaign');
    const buttons = document.querySelectorAll('.campaign-level-btn');
    expect(buttons.length).toBe(10);
    expect(document.querySelector('.campaign-level-btn.is-locked')).toBeTruthy();
  });

  it('starts campaign level with fixed seed', () => {
    const onStart = vi.fn();
    overlay.setOnStart(onStart);
    overlay.show({ previewSeed: 1 });
    overlay['setTab']('campaign');
    const level2 = document.querySelector<HTMLButtonElement>(
      '.campaign-level-btn[data-level-id="2"]'
    );
    expect(level2?.disabled).toBe(true);
    document.querySelector<HTMLButtonElement>('.start-game-campaign-play')!.click();
    expect(onStart).toHaveBeenCalledWith(4242, 1);
  });

  it('hashes word seeds from input', () => {
    const onStart = vi.fn();
    overlay.setOnStart(onStart);
    overlay.show({ previewSeed: 1 });
    const input = document.querySelector<HTMLInputElement>('#start-game-seed')!;
    input.value = 'my-town';
    document.querySelector<HTMLButtonElement>('.start-game-start')!.click();
    expect(onStart).toHaveBeenCalledOnce();
    const seed = onStart.mock.calls[0][0];
    expect(typeof seed).toBe('number');
    expect(seed).not.toBe(1);
  });
});

describe('startSeedRequiresRestart', () => {
  it('does not restart when seed is blank or matches preview', () => {
    expect(startSeedRequiresRestart(100, undefined)).toBe(false);
    expect(startSeedRequiresRestart(100, 100)).toBe(false);
  });

  it('restarts when player picks a different seed', () => {
    expect(startSeedRequiresRestart(100, 200)).toBe(true);
  });
});

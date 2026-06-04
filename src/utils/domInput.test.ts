// @vitest-environment happy-dom

import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { isDomTextInputFocused, MapKeyboardPan } from './domInput';

describe('isDomTextInputFocused', () => {
  let input: HTMLInputElement;

  beforeEach(() => {
    input = document.createElement('input');
    document.body.appendChild(input);
  });

  afterEach(() => {
    input.remove();
    (document.activeElement as HTMLElement | null)?.blur?.();
  });

  it('is true when an input is focused', () => {
    input.focus();
    expect(isDomTextInputFocused()).toBe(true);
  });

  it('is false when focus is on body', () => {
    document.body.focus();
    expect(isDomTextInputFocused()).toBe(false);
  });
});

describe('MapKeyboardPan', () => {
  it('does not pan while a text input is focused', () => {
    const input = document.createElement('input');
    document.body.appendChild(input);
    const pan = new MapKeyboardPan(() => false);
    input.focus();
    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'a', bubbles: true })
    );
    expect(pan.deltaForFrame(100).dx).toBe(0);
    pan.destroy();
    input.remove();
  });

  it('pans when no input is focused', () => {
    const pan = new MapKeyboardPan(() => false);
    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'a', bubbles: true })
    );
    expect(pan.deltaForFrame(1000).dx).toBeLessThan(0);
    document.dispatchEvent(new KeyboardEvent('keyup', { key: 'a', bubbles: true }));
    pan.destroy();
  });
});

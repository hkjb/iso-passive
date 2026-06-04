import type Phaser from 'phaser';
import { pointerInHudZone } from '@/ui/hudHitTest';

/** True when focus is in a field that should receive typed characters. */
export function isDomTextInputFocused(): boolean {
  const el = document.activeElement;
  if (!el || !(el instanceof HTMLElement)) return false;
  if (el.isContentEditable) return true;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

/** After the input handles a key, stop propagation so Phaser never sees it. */
export function shieldTextInputFromGameKeys(el: HTMLElement): void {
  const stopBubble = (e: Event) => {
    e.stopPropagation();
  };
  for (const type of ['keydown', 'keyup', 'keypress'] as const) {
    el.addEventListener(type, stopBubble, false);
  }
}

/** Keep Phaser from calling preventDefault on keys while HTML inputs are active. */
export function applyPhaserKeyboardForDom(
  keyboard: Phaser.Input.Keyboard.KeyboardPlugin | null | undefined,
  uiModalOpen: boolean
): void {
  if (!keyboard) return;
  const block = uiModalOpen || isDomTextInputFocused();
  keyboard.enabled = !block;
  if (block) {
    keyboard.clearCaptures();
  }
}

export function bindPhaserKeyboardFocusGuard(
  keyboard: Phaser.Input.Keyboard.KeyboardPlugin | null | undefined,
  isUiModalOpen: () => boolean
): () => void {
  if (!keyboard) return () => {};
  const sync = () => applyPhaserKeyboardForDom(keyboard, isUiModalOpen());
  const onFocus = () => sync();
  document.addEventListener('focusin', onFocus);
  document.addEventListener('focusout', onFocus);
  sync();
  return () => {
    document.removeEventListener('focusin', onFocus);
    document.removeEventListener('focusout', onFocus);
  };
}

const PAN_KEY_NAMES = new Set([
  'w',
  'a',
  's',
  'd',
  'arrowup',
  'arrowdown',
  'arrowleft',
  'arrowright',
]);

function normalizeKey(key: string): string {
  return key.length === 1 ? key.toLowerCase() : key.toLowerCase();
}

/**
 * Map pan via DOM keys (not Phaser addKey) so WASD reaches HTML inputs when focused.
 */
export class MapKeyboardPan {
  private held = new Set<string>();
  private readonly onKeyDown: (e: KeyboardEvent) => void;
  private readonly onKeyUp: (e: KeyboardEvent) => void;
  private readonly onBlur: () => void;

  constructor(private readonly isBlocked: () => boolean) {
    this.onKeyDown = (e: KeyboardEvent) => {
      if (this.isBlocked() || isDomTextInputFocused()) return;
      const k = normalizeKey(e.key);
      if (!PAN_KEY_NAMES.has(k)) return;
      this.held.add(k);
    };
    this.onKeyUp = (e: KeyboardEvent) => {
      this.held.delete(normalizeKey(e.key));
    };
    this.onBlur = () => {
      this.held.clear();
    };

    document.addEventListener('keydown', this.onKeyDown);
    document.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  destroy(): void {
    document.removeEventListener('keydown', this.onKeyDown);
    document.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    this.held.clear();
  }

  /** @returns pan delta in screen pixels before zoom scaling */
  deltaForFrame(deltaMs: number): { dx: number; dy: number } {
    if (this.held.size === 0 || this.isBlocked() || isDomTextInputFocused()) {
      return { dx: 0, dy: 0 };
    }
    const speed = (420 * deltaMs) / 1000;
    let dx = 0;
    let dy = 0;
    if (this.held.has('w') || this.held.has('arrowup')) dy -= speed;
    if (this.held.has('s') || this.held.has('arrowdown')) dy += speed;
    if (this.held.has('a') || this.held.has('arrowleft')) dx -= speed;
    if (this.held.has('d') || this.held.has('arrowright')) dx += speed;
    return { dx, dy };
  }
}

export interface ScreenPoint {
  x: number;
  y: number;
}

/** Map browser wheel coords to Phaser game space (handles Scale.FIT letterboxing). */
export function clientToGamePoint(
  game: Phaser.Game,
  clientX: number,
  clientY: number
): ScreenPoint | null {
  const canvas = game.canvas;
  if (!canvas) return null;
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;
  const scaleX = game.scale.width / rect.width;
  const scaleY = game.scale.height / rect.height;
  return {
    x: (clientX - rect.left) * scaleX,
    y: (clientY - rect.top) * scaleY,
  };
}

export function attachDomWheelZoom(
  game: Phaser.Game,
  onZoom: (point: ScreenPoint, deltaY: number) => void
): () => void {
  const handler = (evt: Event) => {
    const e = evt as WheelEvent;
    e.preventDefault();
    const point = clientToGamePoint(game, e.clientX, e.clientY);
    if (
      !point ||
      pointerInHudZone(point.x, point.y, {
        w: game.scale.width,
        h: game.scale.height,
      })
    ) {
      return;
    }
    onZoom(point, e.deltaY);
  };

  const targets: EventTarget[] = [game.canvas];
  const container = document.getElementById('game-container');
  if (container) targets.push(container);

  for (const t of targets) {
    t.addEventListener('wheel', handler, { passive: false });
  }

  return () => {
    for (const t of targets) {
      t.removeEventListener('wheel', handler);
    }
  };
}

import type Phaser from 'phaser';
import { pointerInHudZone } from '@/ui/hudHitTest';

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

import Phaser from 'phaser';
import { applyCanvasDisplayZoom } from '@/graphics/textQuality';
import { GameScene } from './scenes/GameScene';
import { UIScene } from './scenes/UIScene';

function viewportSize(): { w: number; h: number } {
  const w = Math.max(1, Math.floor(window.innerWidth));
  const h = Math.max(1, Math.floor(window.innerHeight));
  return { w, h };
}

const boot = viewportSize();

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game-container',
  width: boot.w,
  height: boot.h,
  backgroundColor: '#1a1a2e',
  scene: [GameScene, UIScene],
  scale: {
    mode: Phaser.Scale.RESIZE,
    parent: 'game-container',
    autoCenter: Phaser.Scale.NO_CENTER,
    autoRound: true,
  },
  input: {
    mouse: {
      target: 'game-container',
    },
  },
  disableContextMenu: true,
  render: {
    antialias: true,
    pixelArt: false,
  },
};

const game = new Phaser.Game(config);

function logCanvasSize(tag: string): void {
  const canvas = game.canvas;
  console.log(`[scale] ${tag}`, {
    innerWidth: window.innerWidth,
    innerHeight: window.innerHeight,
    parentW: document.getElementById('game-container')?.clientWidth,
    parentH: document.getElementById('game-container')?.clientHeight,
    scaleW: game.scale.width,
    scaleH: game.scale.height,
    canvasWidth: canvas?.width,
    canvasHeight: canvas?.height,
    canvasStyleW: canvas?.style.width,
    canvasStyleH: canvas?.style.height,
  });
}

function resizeGameToParent(): void {
  const parent = document.getElementById('game-container');
  if (!parent) return;
  const { w, h } = viewportSize();
  parent.style.width = `${w}px`;
  parent.style.height = `${h}px`;
  game.scale.resize(w, h);
  applyCanvasDisplayZoom(game);
  const ui = game.scene.getScene('UIScene');
  if (ui?.scene.isActive()) {
    ui.events.emit('display-zoom-changed');
  }
  logCanvasSize('resize');
}

if (typeof window !== 'undefined') {
  window.addEventListener('resize', resizeGameToParent);
  window.visualViewport?.addEventListener('resize', resizeGameToParent);
  if (typeof ResizeObserver !== 'undefined') {
    const parent = document.getElementById('game-container');
    if (parent) {
      new ResizeObserver(() => resizeGameToParent()).observe(parent);
    }
  }
  applyCanvasDisplayZoom(game);
  game.events.once('ready', () => {
    resizeGameToParent();
    requestAnimationFrame(() => {
      resizeGameToParent();
      requestAnimationFrame(resizeGameToParent);
    });
  });
}

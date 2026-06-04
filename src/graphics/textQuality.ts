import Phaser from 'phaser';
import {
  canvasDisplayZoom,
  worldLabelScreenScale,
} from './textQualityScale';

export { canvasDisplayZoom, worldLabelScreenScale } from './textQualityScale';

/** Target on-screen size for map-attached labels (pixels at zoom 1). */
export const WORLD_LABEL_FONT_PX = 11;

const FONT_STACK =
  'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/** Apply display zoom on the Phaser scale manager (call on boot and resize). */
export function applyCanvasDisplayZoom(game: Phaser.Game): void {
  game.scale.setZoom(canvasDisplayZoom());
}

export function worldLabelTextStyle(
  overrides: Phaser.Types.GameObjects.Text.TextStyle = {}
): Phaser.Types.GameObjects.Text.TextStyle {
  return {
    fontFamily: FONT_STACK,
    fontSize: `${WORLD_LABEL_FONT_PX}px`,
    color: '#f1faee',
    fontStyle: 'bold',
    stroke: '#22223b',
    strokeThickness: 2,
    ...overrides,
  };
}

export function floatingLabelTextStyle(
  overrides: Phaser.Types.GameObjects.Text.TextStyle = {}
): Phaser.Types.GameObjects.Text.TextStyle {
  return worldLabelTextStyle({
    fontSize: '13px',
    strokeThickness: 3,
    ...overrides,
  });
}

/** Call once when creating world text (expensive; do not run every frame). */
export function primeWorldLabelText(text: Phaser.GameObjects.Text): void {
  if (typeof text.setResolution === 'function') {
    text.setResolution(canvasDisplayZoom());
  }
}

/** Keep label text the same apparent size while the camera zooms. */
export function configureWorldLabelText(
  text: Phaser.GameObjects.Text,
  cameraZoom: number
): void {
  text.setScale(worldLabelScreenScale(cameraZoom));
}

export function createWorldLabel(
  scene: Phaser.Scene,
  x: number,
  y: number,
  content: string,
  styleOverrides: Phaser.Types.GameObjects.Text.TextStyle = {}
): Phaser.GameObjects.Text {
  const text = scene.add.text(x, y, content, worldLabelTextStyle(styleOverrides));
  primeWorldLabelText(text);
  return text;
}

export function syncContainerLabels(
  container: Phaser.GameObjects.Container,
  cameraZoom: number
): void {
  for (const child of container.list) {
    if (child instanceof Phaser.GameObjects.Text) {
      configureWorldLabelText(child, cameraZoom);
    }
  }
}

function walkGameObjects(
  go: Phaser.GameObjects.GameObject,
  onText: (text: Phaser.GameObjects.Text) => void
): void {
  if (go instanceof Phaser.GameObjects.Text) {
    onText(go);
    return;
  }
  if (go instanceof Phaser.GameObjects.Container) {
    for (const child of go.list) {
      walkGameObjects(child, onText);
    }
  }
}

/** Re-rasterize HUD text after canvas DPR / scale zoom changes. */
export function primeSceneTexts(scene: Phaser.Scene): void {
  for (const child of scene.children.list) {
    walkGameObjects(child, primeWorldLabelText);
  }
}

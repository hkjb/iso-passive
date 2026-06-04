import {
  RAID_BANNER,
  SPACE,
  TOOL_PANEL,
  TOP_HUD,
  bottomChromeTopY,
  type UiRect,
} from './layout';

/** Right-anchored tool column X for the current screen width. */
export function toolPanelX(screenW: number): number {
  return Math.round(screenW - TOOL_PANEL.w - SPACE.sm);
}

/** Screen rectangle where the world camera renders (inset from top/bottom HUD chrome). */
export function mapViewportInsets(screenW: number, screenH: number) {
  const top = TOP_HUD.stripY;
  const bottom = bottomChromeTopY(screenH) - SPACE.xs;
  const width = screenW;
  const height = Math.max(64, bottom - top);
  return { left: 0, right: 0, top, bottom, width, height };
}

/** Non-panel bands (top/bottom) where the map should not receive clicks. */
export function mapGutterRects(screenW: number, screenH: number): UiRect[] {
  const { top, bottom } = mapViewportInsets(screenW, screenH);
  const rects: UiRect[] = [];

  if (top > 0) {
    rects.push({ id: 'gutter-top', x: 0, y: 0, w: screenW, h: top });
  }
  const bottomH = screenH - bottom;
  if (bottomH > 0) {
    rects.push({ id: 'gutter-bottom', x: 0, y: bottom, w: screenW, h: bottomH });
  }

  return rects;
}

/** Raid strip sits above the top HUD band. */
export function raidBannerY(): number {
  return RAID_BANNER.y;
}

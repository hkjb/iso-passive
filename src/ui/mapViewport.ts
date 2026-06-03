import {
  RAID_BANNER,
  SPACE,
  STATUS_PANEL,
  TOOL_PANEL,
  TOP_HUD,
  zoomSliderY,
  type UiRect,
} from './layout';

/** Right-anchored tool column X for the current screen width. */
export function toolPanelX(screenW: number): number {
  return Math.round(screenW - TOOL_PANEL.w - SPACE.sm);
}

/** Screen rectangle where the world camera should render (excludes HUD gutters). */
export function mapViewportInsets(screenW: number, screenH: number) {
  const left = STATUS_PANEL.x + STATUS_PANEL.w + SPACE.sm;
  const right = screenW - toolPanelX(screenW);
  const top = TOP_HUD.stripY;
  const bottom = Math.max(64, zoomSliderY(screenH) - 10);
  const width = Math.max(64, screenW - left - right);
  const height = Math.max(64, bottom - top);
  return { left, right, top, bottom, width, height };
}

/** Opaque gutters that block map input and match panel chrome. */
export function mapGutterRects(screenW: number, screenH: number): UiRect[] {
  const { left, right, top, bottom } = mapViewportInsets(screenW, screenH);
  const midW = Math.max(0, screenW - left - right);
  const rects: UiRect[] = [];

  if (left > 0) {
    rects.push({ id: 'gutter-left', x: 0, y: 0, w: left, h: screenH });
  }
  if (right > 0) {
    rects.push({
      id: 'gutter-right',
      x: screenW - right,
      y: 0,
      w: right,
      h: screenH,
    });
  }
  if (top > 0 && midW > 0) {
    rects.push({ id: 'gutter-top', x: left, y: 0, w: midW, h: top });
  }
  const bottomH = screenH - bottom;
  if (bottomH > 0 && midW > 0) {
    rects.push({ id: 'gutter-bottom', x: left, y: bottom, w: midW, h: bottomH });
  }

  return rects;
}

/** Raid strip sits above the top HUD band. */
export function raidBannerY(): number {
  return RAID_BANNER.y;
}

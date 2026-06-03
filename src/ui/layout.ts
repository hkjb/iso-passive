/** Screen-space layout tokens — single source for HUD spacing. */

export const SCREEN_W = 1280;
export const SCREEN_H = 720;

export const SPACE = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const RADIUS = {
  panel: 8,
  button: 6,
  bar: 4,
} as const;

export const TEXT_LINE = {
  sm: 12,
  md: 14,
  lg: 16,
} as const;

/** Left column — economy, selection, heroes */
export const STATUS_PANEL = {
  x: SPACE.sm,
  y: SPACE.sm,
  w: 268,
  h: 452,
  pad: SPACE.md,
} as const;

/** Right column — build tools & flags */
export const TOOL_PANEL = {
  x: SCREEN_W - 188 - SPACE.sm,
  y: SPACE.sm,
  w: 188,
  h: 388,
  pad: SPACE.md,
} as const;

/** Top-center HUD strip (threat + objectives), below raid banner */
export const TOP_HUD = {
  centerX: SCREEN_W / 2,
  stripY: 48,
  w: 420,
  h: 96,
} as const;

/** Invasion threat meter inside top strip */
export const THREAT_BAR = {
  centerX: SCREEN_W / 2,
  labelY: 50,
  y: 62,
  w: 380,
  h: 14,
} as const;

export const OBJECTIVE_HELP = {
  y: 88,
  textY: 114,
} as const;

/** Bottom-center zoom control (positioned via {@link layoutZoomSlider}) */
export const ZOOM_SLIDER = {
  w: 280,
  h: 20,
} as const;

export function layoutZoomSlider(screenW: number, gameHeight = SCREEN_H) {
  const cx = hudCenterX(screenW);
  const y = zoomSliderY(gameHeight);
  return {
    cx,
    y,
    x: cx - ZOOM_SLIDER.w / 2,
    trackY: y + ZOOM_SLIDER.h / 2,
    labelY: y - 12,
  };
}

export const STATUS = {
  goldMainY: 18,
  goldSubY: 48,
  popY: 48,
  repLabelY: 72,
  repBarY: 88,
  repBarH: 6,
  repBarW: 236,
  contentW: 236,
  repTierY: 106,
  repMoraleDividerY: 146,
  slotLineY: 132,
  moraleLabelY: 158,
  moraleBarY: 176,
  moraleBarH: 6,
  eventLogY: 200,
  eventLogH: 44,
  buildingTitleY: 262,
  buildingHpBarY: 272,
  buildingHpBarH: 5,
  buildingDetailY: 282,
  buildingDetailH: 38,
  heroCardY: 328,
  heroCardH: 56,
  heroPortraitSize: 40,
  heroTextX: 48,
  heroListY: 388,
  heroListMaxH: 28,
  memorialY: 422,
  memorialH: 28,
} as const;

export const TOOLS = {
  btnX: TOOL_PANEL.x + TOOL_PANEL.pad,
  btnW: TOOL_PANEL.w - TOOL_PANEL.pad * 2,
  btnH: 28,
  panelTopPad: 10,
  sectionGap: 10,
  scoutBtnGap: 4,
  sectionHeaderY: 38,
  exploreY: 52,
  huntY: 84,
  hireHeaderY: 122,
  rangerY: 138,
  wizardY: 170,
  warriorY: 202,
  buildHeaderY: 240,
  towerY: 256,
  upgradeY: 288,
  autoHeaderY: 326,
  autopilotY: 342,
  autopilotHintY: 366,
  hintY: 326,
  hintW: TOOL_PANEL.w - TOOL_PANEL.pad * 2,
} as const;

/** Raid strip — same width as {@link TOP_HUD} for alignment */
export const RAID_BANNER = {
  centerX: SCREEN_W / 2,
  y: 8,
  w: TOP_HUD.w,
  h: 36,
  dismissInset: 28,
} as const;

/** Horizontal center of screen-space HUD (raid banner, mode chip, top strip). */
export function hudCenterX(screenW = SCREEN_W): number {
  return screenW / 2;
}

/** Center X for text inside the left status column content area. */
export function statusContentCenterX(): number {
  return STATUS_PANEL.x + STATUS_PANEL.pad + STATUS.contentW / 2;
}

export const MODE_CHIP = {
  x: SCREEN_W / 2,
  y: 148,
  w: 260,
  h: 36,
} as const;

export function zoomSliderY(gameHeight = SCREEN_H): number {
  return gameHeight - 52;
}

export function footerY(gameHeight = SCREEN_H): number {
  return gameHeight - 28;
}

export const FOOTER = {
  x: 0,
  y: SCREEN_H - 28,
  w: SCREEN_W,
  h: 28,
} as const;

export interface UiRect {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

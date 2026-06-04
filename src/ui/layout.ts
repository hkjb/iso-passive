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
  h: 456,
  pad: SPACE.md,
} as const;

/** Right column — build tools & flags */
export const TOOL_PANEL = {
  x: SCREEN_W - 188 - SPACE.sm,
  y: SPACE.sm,
  w: 188,
  h: 432,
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

/** Bottom band: divider → label → slider → footer help (stacked upward). */
const BOTTOM_HUD = {
  footerHelpH: 26,
  gapFooterToSlider: 10,
  gapLabelToSlider: 6,
  labelLineH: 12,
  gapAboveDivider: 8,
} as const;

export function layoutZoomSlider(screenW: number, gameHeight = SCREEN_H) {
  const cx = hudCenterX(screenW);
  const footerTop = footerY(gameHeight);
  const y = footerTop - BOTTOM_HUD.gapFooterToSlider - ZOOM_SLIDER.h;
  const labelY = y - BOTTOM_HUD.gapLabelToSlider;
  const dividerY =
    labelY - BOTTOM_HUD.labelLineH - BOTTOM_HUD.gapAboveDivider;
  return {
    cx,
    y,
    x: cx - ZOOM_SLIDER.w / 2,
    trackY: y + ZOOM_SLIDER.h / 2,
    labelY,
    dividerY,
  };
}

export const STATUS = {
  goldMainY: 18,
  goldSubY: 48,
  popY: 48,
  repLabelY: 72,
  /** Label line (mdAccent) + gap before the fill bar. */
  repBarY: 72 + TEXT_LINE.md + SPACE.sm,
  repBarH: 6,
  repBarW: 236,
  contentW: 236,
  repTierY: 112,
  /** Below two-line prestige tier block (sm + lineSpacing 8). */
  slotLineY: 146,
  repMoraleDividerY: 162,
  moraleLabelY: 174,
  moraleBarY: 190,
  moraleBarH: 6,
  eventLogY: 212,
  eventLogH: 44,
  buildingTitleY: 266,
  /** HP bar only shown when a building/tower is selected. */
  buildingHpBarY: 284,
  buildingHpBarH: 5,
  buildingDetailY: 282,
  buildingDetailYWithHp: 294,
  buildingDetailH: 38,
  heroCardY: 334,
  heroCardH: 56,
  heroPortraitPad: 8,
  heroPortraitSize: 40,
  heroTextGap: 8,
  heroTextX: 8 + 40 + 8,
  heroListY: 396,
  heroListMaxH: 28,
  memorialY: 428,
  memorialH: 28,
} as const;

/** Right toolbar — Y offsets are panel-relative (add {@link TOOL_PANEL.y}). */
function buildToolsLayout() {
  const btnH = 28;
  const scoutBtnGap = 4;
  const sectionGap = 10;
  const hireHeaderGap = 16;

  const sectionHeaderY = 38;
  const exploreY = 60;
  const huntY = exploreY + btnH + scoutBtnGap;
  const hireHeaderY = huntY + btnH + sectionGap;
  const rangerY = hireHeaderY + hireHeaderGap;
  const wizardY = rangerY + btnH + scoutBtnGap;
  const warriorY = wizardY + btnH + scoutBtnGap;

  const buildSectionGap = 18;
  const buildHeaderY = warriorY + btnH + buildSectionGap;
  const buildHeaderGap = 20;
  const towerY = buildHeaderY + buildHeaderGap;
  const buildBtnGap = SPACE.sm;
  const upgradeY = towerY + btnH + buildBtnGap;

  const autoSectionGap = SPACE.md;
  const autoHeaderY = upgradeY + btnH + autoSectionGap;
  const autoHeaderGap = 22;
  const autopilotY = autoHeaderY + autoHeaderGap;
  const autopilotHintY = autopilotY + SPACE.lg;

  return {
    btnX: TOOL_PANEL.x + TOOL_PANEL.pad,
    btnW: TOOL_PANEL.w - TOOL_PANEL.pad * 2,
    btnH,
    panelTopPad: 10,
    sectionGap,
    scoutBtnGap,
    hireHeaderGap,
    buildSectionGap,
    buildHeaderGap,
    buildBtnGap,
    autoSectionGap,
    autoHeaderGap,
    sectionHeaderY,
    exploreY,
    huntY,
    hireHeaderY,
    rangerY,
    wizardY,
    warriorY,
    buildHeaderY,
    towerY,
    upgradeY,
    autoHeaderY,
    autopilotY,
    autopilotHintY,
    hintY: autopilotHintY,
    hintW: TOOL_PANEL.w - TOOL_PANEL.pad * 2,
  };
}

export const TOOLS = buildToolsLayout();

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
  return layoutZoomSlider(SCREEN_W, gameHeight).y;
}

export function bottomChromeTopY(gameHeight = SCREEN_H): number {
  return layoutZoomSlider(SCREEN_W, gameHeight).dividerY;
}

export function footerY(gameHeight = SCREEN_H): number {
  return gameHeight - BOTTOM_HUD.footerHelpH;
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

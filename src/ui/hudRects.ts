import {
  FOOTER,
  MODE_CHIP,
  RAID_BANNER,
  SCREEN_W,
  STATUS,
  STATUS_PANEL,
  TOOL_PANEL,
  TOOLS,
  ZOOM_SLIDER,
  footerY,
  layoutZoomSlider,
  type UiRect,
} from './layout';
import { toolPanelX } from './mapViewport';

/** Regions that block map pointer input — single source of truth. */
export function getInputBlockingHudRects(
  includeModeChip = true,
  gameHeight?: number,
  screenW = SCREEN_W
): UiRect[] {
  const gh = gameHeight ?? FOOTER.y + FOOTER.h;
  const fy = footerY(gh);
  const zoom = layoutZoomSlider(screenW, gh);
  const rects: UiRect[] = [
    {
      id: 'status-panel',
      x: STATUS_PANEL.x,
      y: STATUS_PANEL.y,
      w: STATUS_PANEL.w,
      h: STATUS_PANEL.h,
    },
    {
      id: 'tool-panel',
      x: toolPanelX(screenW),
      y: TOOL_PANEL.y,
      w: TOOL_PANEL.w,
      h: TOOL_PANEL.h,
    },
    {
      id: 'raid-banner',
      x: RAID_BANNER.centerX - RAID_BANNER.w / 2,
      y: RAID_BANNER.y,
      w: RAID_BANNER.w,
      h: RAID_BANNER.h + 12,
    },
    {
      id: 'footer',
      x: FOOTER.x,
      y: fy,
      w: FOOTER.w,
      h: FOOTER.h,
    },
    {
      id: 'zoom-slider',
      x: zoom.x,
      y: zoom.dividerY,
      w: ZOOM_SLIDER.w,
      h: zoom.y + ZOOM_SLIDER.h - zoom.dividerY + 4,
    },
  ];

  if (includeModeChip) {
    rects.push({
      id: 'mode-chip',
      x: MODE_CHIP.x - MODE_CHIP.w / 2,
      y: MODE_CHIP.y,
      w: MODE_CHIP.w,
      h: MODE_CHIP.h,
    });
  }

  return rects;
}

export function pointInRect(x: number, y: number, rect: UiRect): boolean {
  return (
    x >= rect.x &&
    x <= rect.x + rect.w &&
    y >= rect.y &&
    y <= rect.y + rect.h
  );
}

export function getDefaultHudRects(includeModeChip = false): UiRect[] {
  const pad = STATUS_PANEL.pad;
  const sx = STATUS_PANEL.x + pad;

  const rects: UiRect[] = [
    {
      id: 'status-panel',
      x: STATUS_PANEL.x,
      y: STATUS_PANEL.y,
      w: STATUS_PANEL.w,
      h: STATUS_PANEL.h,
    },
    {
      id: 'tool-panel',
      x: TOOL_PANEL.x,
      y: TOOL_PANEL.y,
      w: TOOL_PANEL.w,
      h: TOOL_PANEL.h,
    },
    {
      id: 'economy-block',
      x: sx,
      y: STATUS.goldMainY,
      w: STATUS.contentW,
      h: STATUS.popY + 14 - STATUS.goldMainY,
    },
    {
      id: 'rep-block',
      x: sx,
      y: STATUS.repLabelY,
      w: STATUS.contentW,
      h: STATUS.repBarY + STATUS.repBarH - STATUS.repLabelY + 8,
    },
    {
      id: 'rep-tier-block',
      x: sx,
      y: STATUS.repTierY,
      w: STATUS.contentW,
      h: STATUS.repMoraleDividerY - STATUS.repTierY,
    },
    {
      id: 'morale-block',
      x: sx,
      y: STATUS.moraleLabelY,
      w: STATUS.contentW,
      h: STATUS.moraleBarY + STATUS.moraleBarH - STATUS.moraleLabelY + 10,
    },
    {
      id: 'event-log',
      x: sx,
      y: STATUS.eventLogY,
      w: STATUS.contentW,
      h: STATUS.eventLogH,
    },
    {
      id: 'selection-block',
      x: sx,
      y: STATUS.buildingTitleY - 4,
      w: STATUS.contentW,
      h:
        STATUS.buildingDetailY +
        STATUS.buildingDetailH -
        STATUS.buildingTitleY +
        4,
    },
    {
      id: 'hero-card',
      x: sx,
      y: STATUS.heroCardY,
      w: STATUS.contentW,
      h: STATUS.heroCardH,
    },
    {
      id: 'hero-list',
      x: sx,
      y: STATUS.heroListY,
      w: STATUS.contentW,
      h: STATUS.heroListMaxH,
    },
    {
      id: 'memorial-block',
      x: sx,
      y: STATUS.memorialY,
      w: STATUS.contentW,
      h: STATUS.memorialH,
    },
    {
      id: 'hint-box',
      x: TOOL_PANEL.x + TOOL_PANEL.pad,
      y: TOOL_PANEL.y + TOOLS.autopilotHintY,
      w: TOOLS.hintW,
      h: 28,
    },
    {
      id: 'btn-explore',
      x: TOOLS.btnX,
      y: TOOLS.exploreY,
      w: TOOLS.btnW,
      h: TOOLS.btnH,
    },
    {
      id: 'btn-hunt',
      x: TOOLS.btnX,
      y: TOOLS.huntY,
      w: TOOLS.btnW,
      h: TOOLS.btnH,
    },
    {
      id: 'btn-ranger',
      x: TOOLS.btnX,
      y: TOOLS.rangerY,
      w: TOOLS.btnW,
      h: TOOLS.btnH,
    },
    {
      id: 'btn-wizard',
      x: TOOLS.btnX,
      y: TOOLS.wizardY,
      w: TOOLS.btnW,
      h: TOOLS.btnH,
    },
    {
      id: 'btn-warrior',
      x: TOOLS.btnX,
      y: TOOLS.warriorY,
      w: TOOLS.btnW,
      h: TOOLS.btnH,
    },
    {
      id: 'btn-tower',
      x: TOOLS.btnX,
      y: TOOLS.towerY,
      w: TOOLS.btnW,
      h: TOOLS.btnH,
    },
    {
      id: 'btn-upgrade',
      x: TOOLS.btnX,
      y: TOOLS.upgradeY,
      w: TOOLS.btnW,
      h: TOOLS.btnH,
    },
  ];

  if (includeModeChip) {
    rects.push({
      id: 'mode-chip',
      x: MODE_CHIP.x - MODE_CHIP.w / 2,
      y: MODE_CHIP.y,
      w: MODE_CHIP.w,
      h: MODE_CHIP.h,
    });
  }

  return rects;
}

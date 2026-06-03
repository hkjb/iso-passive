import {
  OBJECTIVE_HELP,
  RAID_BANNER,
  THREAT_BAR,
  TOP_HUD,
  hudCenterX,
} from './layout';

/** Screen-space positions for the centered top HUD column. */
export function topHudLayout(screenW: number) {
  const cx = hudCenterX(screenW);
  const stripX = cx - TOP_HUD.w / 2;
  return {
    cx,
    stripX,
    stripW: TOP_HUD.w,
    stripY: TOP_HUD.stripY,
    stripH: TOP_HUD.h,
    raidY: RAID_BANNER.y,
    raidW: RAID_BANNER.w,
    threatLabelY: THREAT_BAR.labelY,
    threatBarX: cx - THREAT_BAR.w / 2,
    threatBarY: THREAT_BAR.y,
    threatBarW: THREAT_BAR.w,
    objectiveBtnY: OBJECTIVE_HELP.y,
    objectiveTextY: OBJECTIVE_HELP.textY,
  };
}

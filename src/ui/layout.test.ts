import { describe, expect, it } from 'vitest';
import { analyzeUiRects, filterIssues } from './analyzeLayout';
import { getDefaultHudRects } from './hudRects';
import {
  MODE_CHIP,
  SCREEN_H,
  SCREEN_W,
  STATUS,
  STATUS_PANEL,
  THREAT_BAR,
  TOOL_PANEL,
  TOOLS,
  ZOOM_SLIDER,
  footerY,
  hudCenterX,
  layoutZoomSlider,
  statusContentCenterX,
} from './layout';

describe('HUD layout', () => {
  it('has no overlapping regions in default HUD', () => {
    const issues = analyzeUiRects(getDefaultHudRects());
    const errors = filterIssues(issues, 'error');
    expect(errors).toEqual([]);
  });

  it('has no overlaps when mode chip is visible', () => {
    const issues = analyzeUiRects(getDefaultHudRects(true));
    const errors = filterIssues(issues, 'error');
    expect(errors).toEqual([]);
  });

  it('has no layout warnings when mode chip is visible', () => {
    const issues = analyzeUiRects(getDefaultHudRects(true));
    expect(issues).toEqual([]);
  });

  it('keeps toolbar buttons inside tool panel', () => {
    for (const y of [
      TOOLS.exploreY,
      TOOLS.huntY,
      TOOLS.rangerY,
      TOOLS.wizardY,
      TOOLS.warriorY,
      TOOLS.towerY,
      TOOLS.upgradeY,
    ]) {
      expect(y).toBeGreaterThanOrEqual(TOOL_PANEL.y);
      expect(y + TOOLS.btnH).toBeLessThanOrEqual(TOOLS.hintY);
    }
  });

  it('separates status and tool columns with gap', () => {
    expect(STATUS_PANEL.x + STATUS_PANEL.w + 8).toBeLessThanOrEqual(
      TOOL_PANEL.x
    );
  });

  it('fits status content inside status panel', () => {
    expect(STATUS.memorialY + STATUS.memorialH).toBeLessThanOrEqual(
      STATUS_PANEL.y + STATUS_PANEL.h
    );
  });

  it('stacks gold and reputation blocks', () => {
    expect(STATUS.goldSubY).toBeGreaterThanOrEqual(STATUS.goldMainY + 26);
    expect(STATUS.repBarY).toBeGreaterThanOrEqual(STATUS.repLabelY + 20);
    expect(STATUS.repBarY + STATUS.repBarH + 6).toBeLessThanOrEqual(STATUS.repTierY);
    expect(STATUS.repTierY + 34).toBeLessThanOrEqual(STATUS.slotLineY);
    expect(STATUS.slotLineY + 14).toBeLessThanOrEqual(STATUS.repMoraleDividerY);
    expect(STATUS.repMoraleDividerY + 8).toBeLessThanOrEqual(STATUS.moraleLabelY);
    expect(STATUS.moraleBarY + STATUS.moraleBarH + 10).toBeLessThanOrEqual(
      STATUS.eventLogY
    );
  });

  it('places scout label above flag buttons with gap', () => {
    expect(TOOLS.exploreY).toBeGreaterThanOrEqual(TOOLS.sectionHeaderY + 18);
    expect(TOOLS.huntY).toBe(TOOLS.exploreY + TOOLS.btnH + TOOLS.scoutBtnGap);
  });

  it('keeps scout and hire spacing while loosening build and automate', () => {
    expect(TOOLS.hireHeaderY).toBe(TOOLS.huntY + TOOLS.btnH + TOOLS.sectionGap);
    expect(TOOLS.rangerY).toBe(TOOLS.hireHeaderY + TOOLS.hireHeaderGap);
    expect(TOOLS.buildHeaderY - (TOOLS.warriorY + TOOLS.btnH)).toBeGreaterThan(
      TOOLS.sectionGap
    );
    expect(TOOLS.towerY - TOOLS.buildHeaderY).toBeGreaterThanOrEqual(
      TOOLS.buildHeaderGap
    );
    expect(TOOLS.upgradeY).toBe(TOOLS.towerY + TOOLS.btnH + TOOLS.buildBtnGap);
    expect(TOOLS.autoHeaderY - (TOOLS.upgradeY + TOOLS.btnH)).toBeGreaterThanOrEqual(
      TOOLS.autoSectionGap
    );
    expect(TOOLS.autopilotY - TOOLS.autoHeaderY).toBeGreaterThanOrEqual(
      TOOLS.autoHeaderGap
    );
  });

  it('places autopilot row between upgrade and hint', () => {
    expect(TOOLS.autoHeaderY).toBeGreaterThanOrEqual(TOOLS.upgradeY + TOOLS.btnH + 8);
    expect(TOOLS.autopilotY).toBeGreaterThanOrEqual(TOOLS.autoHeaderY + 20);
    expect(TOOLS.autopilotY + 18).toBeLessThanOrEqual(TOOLS.autopilotHintY);
    expect(TOOLS.autopilotHintY + 14).toBeLessThanOrEqual(TOOL_PANEL.y + TOOL_PANEL.h);
    expect(TOOLS.huntY).toBe(TOOLS.exploreY + TOOLS.btnH + 4);
  });

  it('places mode chip below threat bar', () => {
    expect(MODE_CHIP.y).toBeGreaterThanOrEqual(THREAT_BAR.y + THREAT_BAR.h + 8);
    expect(MODE_CHIP.x).toBe(SCREEN_W / 2);
  });

  it('keeps zoom label above the bottom chrome divider', () => {
    const zoom = layoutZoomSlider(SCREEN_W, SCREEN_H);
    expect(zoom.dividerY).toBeLessThan(zoom.labelY - 10);
    expect(zoom.labelY).toBeLessThan(zoom.y);
    expect(zoom.y + ZOOM_SLIDER.h).toBeLessThanOrEqual(footerY(SCREEN_H) - 6);
  });

  it('centers HUD overlays on the live screen width', () => {
    expect(hudCenterX(1400)).toBe(700);
    expect(hudCenterX()).toBe(SCREEN_W / 2);
    expect(statusContentCenterX()).toBe(
      STATUS_PANEL.x + STATUS_PANEL.pad + STATUS.contentW / 2
    );
  });

  it('stacks status sections without overlap', () => {
    expect(STATUS.moraleBarY + STATUS.moraleBarH + 10).toBeLessThanOrEqual(
      STATUS.eventLogY
    );
    expect(STATUS.eventLogY + STATUS.eventLogH + 10).toBeLessThanOrEqual(
      STATUS.buildingTitleY
    );
    expect(STATUS.buildingDetailY + STATUS.buildingDetailH + 8).toBeLessThanOrEqual(
      STATUS.heroCardY
    );
    expect(STATUS.buildingHpBarY).toBeGreaterThanOrEqual(
      STATUS.buildingTitleY + 14
    );
    expect(STATUS.buildingDetailYWithHp).toBeGreaterThanOrEqual(
      STATUS.buildingHpBarY + STATUS.buildingHpBarH + 4
    );
    expect(STATUS.heroListY + STATUS.heroListMaxH + 4).toBeLessThanOrEqual(
      STATUS.memorialY
    );
  });
});

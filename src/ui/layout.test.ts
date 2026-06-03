import { describe, expect, it } from 'vitest';
import { analyzeUiRects, filterIssues } from './analyzeLayout';
import { getDefaultHudRects } from './hudRects';
import {
  MODE_CHIP,
  SCREEN_W,
  STATUS,
  STATUS_PANEL,
  THREAT_BAR,
  TOOL_PANEL,
  TOOLS,
  hudCenterX,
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
    expect(STATUS.repBarY + STATUS.repBarH + 6).toBeLessThanOrEqual(STATUS.repTierY);
    expect(STATUS.slotLineY + 18).toBeLessThanOrEqual(STATUS.moraleLabelY);
    expect(STATUS.repTierY + 20).toBeLessThanOrEqual(STATUS.slotLineY);
    expect(STATUS.slotLineY + 20).toBeLessThanOrEqual(STATUS.moraleLabelY);
    expect(STATUS.moraleBarY + STATUS.moraleBarH + 10).toBeLessThanOrEqual(
      STATUS.eventLogY
    );
  });

  it('places autopilot row between upgrade and hint', () => {
    expect(TOOLS.autopilotY).toBeGreaterThanOrEqual(TOOLS.autoHeaderY + 12);
    expect(TOOLS.autopilotY + 16).toBeLessThanOrEqual(TOOLS.autopilotHintY);
    expect(TOOLS.autopilotHintY).toBeLessThanOrEqual(TOOL_PANEL.y + TOOL_PANEL.h);
    expect(TOOLS.huntY).toBe(TOOLS.exploreY + TOOLS.btnH + 4);
  });

  it('places mode chip below threat bar', () => {
    expect(MODE_CHIP.y).toBeGreaterThanOrEqual(THREAT_BAR.y + THREAT_BAR.h + 8);
    expect(MODE_CHIP.x).toBe(SCREEN_W / 2);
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
    expect(STATUS.heroListY + STATUS.heroListMaxH + 4).toBeLessThanOrEqual(
      STATUS.memorialY
    );
  });
});

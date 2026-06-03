import { describe, expect, it } from 'vitest';
import { pointerInHudZone } from './hudHitTest';
import { FOOTER, STATUS_PANEL, TOOL_PANEL } from './layout';

describe('pointerInHudZone', () => {
  it('blocks status panel', () => {
    expect(pointerInHudZone(STATUS_PANEL.x + 20, STATUS_PANEL.y + 40)).toBe(true);
  });

  it('blocks tool panel', () => {
    expect(pointerInHudZone(TOOL_PANEL.x + 40, TOOLS_ROW())).toBe(true);
  });

  it('blocks footer hint bar', () => {
    expect(pointerInHudZone(640, FOOTER.y + 8)).toBe(true);
  });

  it('allows map center clicks', () => {
    expect(pointerInHudZone(640, 400)).toBe(false);
  });
});

function TOOLS_ROW(): number {
  return TOOL_PANEL.y + 80;
}

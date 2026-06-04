import Phaser from 'phaser';
import type { UiRect } from './layout';
import { analyzeUiRects } from './analyzeLayout';
import { getDefaultHudRects } from './hudRects';

export type { DebugIssue } from './analyzeLayout';
export { analyzeUiRects, getDefaultHudRects };

export class UiDebugOverlay {
  private gfx: Phaser.GameObjects.Graphics;
  private labelContainer: Phaser.GameObjects.Container;
  private reportText: Phaser.GameObjects.Text;
  private enabled = false;
  private rects: UiRect[] = [];

  constructor(private scene: Phaser.Scene) {
    this.gfx = scene.add.graphics().setScrollFactor(0).setDepth(2000);
    this.labelContainer = scene.add.container(0, 0).setScrollFactor(0).setDepth(2001);
    this.reportText = scene.add
      .text(8, 290, '', {
        fontSize: '11px',
        color: '#ff6b6b',
        wordWrap: { width: 300 },
      })
      .setScrollFactor(0)
      .setDepth(2002)
      .setVisible(false)
      .setAlpha(0);

    scene.input.keyboard?.on('keydown-F9', () => this.toggle());
  }

  registerRect(rect: UiRect): void {
    this.rects.push(rect);
  }

  clearRects(): void {
    this.rects = [];
    this.labelContainer.removeAll(true);
  }

  toggle(): boolean {
    this.enabled = !this.enabled;
    this.gfx.setVisible(this.enabled);
    this.labelContainer.setVisible(this.enabled);
    this.reportText.setVisible(this.enabled);
    this.reportText.setAlpha(this.enabled ? 1 : 0);
    if (this.enabled) this.redraw();
    else this.reportText.setText('');
    return this.enabled;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  analyze(): ReturnType<typeof analyzeUiRects> {
    return analyzeUiRects(this.rects);
  }

  redraw(): void {
    if (!this.enabled) return;
    this.gfx.clear();
    this.labelContainer.removeAll(true);
    const issues = this.analyze();

    for (const r of this.rects) {
      this.gfx.lineStyle(1, 0x00d4ff, 0.85);
      this.gfx.strokeRect(r.x, r.y, r.w, r.h);
      const lbl = this.scene.add
        .text(r.x + 2, r.y + 2, r.id, { fontSize: '9px', color: '#00d4ff' })
        .setScrollFactor(0)
        .setDepth(2001);
      this.labelContainer.add(lbl);
    }

    for (const issue of issues) {
      if (issue.severity === 'error' && issue.rects?.length === 2) {
        const [a, b] = issue.rects
          .map((id) => this.rects.find((r) => r.id === id))
          .filter(Boolean) as UiRect[];
        if (a && b) {
          this.gfx.lineStyle(2, 0xff006e, 0.9);
          this.gfx.strokeRect(
            Math.min(a.x, b.x) - 2,
            Math.min(a.y, b.y) - 2,
            Math.max(a.x + a.w, b.x + b.w) - Math.min(a.x, b.x) + 4,
            Math.max(a.y + a.h, b.y + b.h) - Math.min(a.y, b.y) + 4
          );
        }
      }
    }

    const lines = issues.map((i) => `[${i.severity}] ${i.message}`);
    this.reportText.setText(
      lines.length ? `UI Debug (F9)\n${lines.join('\n')}` : 'UI Debug (F9) — no issues'
    );
  }
}

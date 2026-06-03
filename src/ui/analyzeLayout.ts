import { SCREEN_H, SCREEN_W, type UiRect } from './layout';

export interface DebugIssue {
  severity: 'error' | 'warn' | 'info';
  message: string;
  rects?: string[];
}

export const MIN_TOUCH_TARGET = 28;
export const MIN_GAP = 4;

export function analyzeUiRects(rects: UiRect[]): DebugIssue[] {
  const issues: DebugIssue[] = [];

  for (const r of rects) {
    if (r.w < MIN_TOUCH_TARGET) {
      issues.push({
        severity: 'warn',
        message: `${r.id}: width ${r.w}px < ${MIN_TOUCH_TARGET}px touch target`,
        rects: [r.id],
      });
    }
    if (r.h < MIN_TOUCH_TARGET) {
      issues.push({
        severity: 'warn',
        message: `${r.id}: height ${r.h}px < ${MIN_TOUCH_TARGET}px`,
        rects: [r.id],
      });
    }
    if (r.x < 0 || r.y < 0 || r.x + r.w > SCREEN_W || r.y + r.h > SCREEN_H) {
      issues.push({
        severity: 'error',
        message: `${r.id}: clipped off-screen`,
        rects: [r.id],
      });
    }
  }

  for (let i = 0; i < rects.length; i++) {
    for (let j = i + 1; j < rects.length; j++) {
      const a = rects[i];
      const b = rects[j];
      if (rectContains(a, b) || rectContains(b, a)) {
        continue;
      }
      if (rectsOverlap(a, b)) {
        issues.push({
          severity: 'error',
          message: `Overlap: ${a.id} ∩ ${b.id}`,
          rects: [a.id, b.id],
        });
      } else if (rectGap(a, b) < MIN_GAP) {
        issues.push({
          severity: 'warn',
          message: `Tight gap (${rectGap(a, b)}px): ${a.id} & ${b.id}`,
          rects: [a.id, b.id],
        });
      }
    }
  }

  return issues;
}

export function rectsOverlap(a: UiRect, b: UiRect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function rectContains(outer: UiRect, inner: UiRect): boolean {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.w <= outer.x + outer.w &&
    inner.y + inner.h <= outer.y + outer.h
  );
}

export function rectGap(a: UiRect, b: UiRect): number {
  const dx = Math.max(0, Math.max(a.x - (b.x + b.w), b.x - (a.x + a.w)));
  const dy = Math.max(0, Math.max(a.y - (b.y + b.h), b.y - (a.y + a.h)));
  return Math.max(dx, dy);
}

export function filterIssues(
  issues: DebugIssue[],
  severity: DebugIssue['severity']
): DebugIssue[] {
  return issues.filter((i) => i.severity === severity);
}

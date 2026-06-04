export interface ToastItem {
  id: number;
  message: string;
}

/** FIFO transient tool-panel messages; dismiss advances without re-showing the same item. */
export class ToastQueue {
  private queue: ToastItem[] = [];
  private nextId = 1;
  private active: ToastItem | null = null;
  private activeUntilMs = 0;
  private baselineHint = '';
  private readonly defaultDurationMs: number;

  constructor(defaultDurationMs = 4500) {
    this.defaultDurationMs = defaultDurationMs;
  }

  setBaseline(hint: string): void {
    this.baselineHint = hint;
  }

  enqueue(
    message: string,
    durationMs = this.defaultDurationMs,
    /** Game clock (e.g. Phaser `scene.time.now`) — must match tick/dismiss/isActive. */
    nowMs: number
  ): void {
    const trimmed = message.trim();
    if (!trimmed) return;
    if (this.active?.message === trimmed) return;
    if (this.queue.some((t) => t.message === trimmed)) return;
    this.queue.push({ id: this.nextId++, message: trimmed });
    if (!this.active) {
      this.activateNext(durationMs, nowMs);
    }
  }

  /** User closed the current toast — skip it and show the next queued item. */
  dismiss(nowMs: number): void {
    this.active = null;
    this.activeUntilMs = 0;
    this.activateNext(this.defaultDurationMs, nowMs);
  }

  /** Returns true when the visible message changed. */
  tick(nowMs: number): boolean {
    if (!this.active || nowMs < this.activeUntilMs) return false;
    this.active = null;
    this.activeUntilMs = 0;
    this.activateNext(this.defaultDurationMs, nowMs);
    return true;
  }

  isActive(nowMs: number): boolean {
    return this.active !== null && nowMs < this.activeUntilMs;
  }

  getDisplayText(nowMs: number): string {
    if (this.isActive(nowMs)) return this.active!.message;
    return this.baselineHint;
  }

  clear(): void {
    this.queue = [];
    this.active = null;
    this.activeUntilMs = 0;
  }

  private activateNext(durationMs: number, nowMs: number): void {
    while (this.queue.length > 0) {
      const next = this.queue.shift()!;
      this.active = next;
      this.activeUntilMs = nowMs + durationMs;
      return;
    }
    this.active = null;
    this.activeUntilMs = 0;
  }
}

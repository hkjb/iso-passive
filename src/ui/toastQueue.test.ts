import { describe, expect, it } from 'vitest';
import { ToastQueue } from './toastQueue';

describe('ToastQueue', () => {
  it('shows baseline when idle', () => {
    const q = new ToastQueue(1000);
    q.setBaseline('idle hint');
    expect(q.getDisplayText(0)).toBe('idle hint');
    expect(q.isActive(0)).toBe(false);
  });

  it('enqueues and expires toasts', () => {
    const q = new ToastQueue(1000);
    q.setBaseline('idle');
    q.enqueue('first', 1000, 0);
    expect(q.getDisplayText(0)).toBe('first');
    expect(q.isActive(500)).toBe(true);
    expect(q.tick(1001)).toBe(true);
    expect(q.getDisplayText(1001)).toBe('idle');
  });

  it('dismiss skips current toast without re-showing it', () => {
    const q = new ToastQueue(5000);
    q.enqueue('gone', 5000, 0);
    q.dismiss(100);
    expect(q.getDisplayText(100)).toBe('');
    q.enqueue('next', 5000, 100);
    expect(q.getDisplayText(100)).toBe('next');
  });

  it('dedupes identical consecutive enqueue', () => {
    const q = new ToastQueue(1000);
    q.enqueue('same', 1000, 0);
    q.enqueue('same', 1000, 0);
    q.dismiss(0);
    expect(q.getDisplayText(0)).toBe('');
  });
});

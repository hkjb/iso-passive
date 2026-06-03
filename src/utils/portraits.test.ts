import { describe, expect, it } from 'vitest';
import { portraitCacheKey } from './portraits';

describe('portraits', () => {
  it('uses safe texture keys without spaces', () => {
    const key = portraitCacheKey('Aldric Ashford', 'scout');
    expect(key).not.toMatch(/\s/);
    expect(key).toMatch(/^prt_/);
    expect(portraitCacheKey('Aldric Ashford', 'scout')).toBe(key);
  });
});

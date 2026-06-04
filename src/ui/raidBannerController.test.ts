import { describe, expect, it } from 'vitest';
import {
  RaidBannerController,
  buildRaidBannerView,
  raidBannerKey,
} from './raidBannerController';

const base = {
  raidName: 'Autumn Raid',
  raidFront: 'North',
  raidIsMajor: false,
  enemyCount: 2,
  raidTelegraphing: false,
  raidActive: false,
};

describe('raidBannerKey', () => {
  it('returns null in peace', () => {
    expect(raidBannerKey(base)).toBeNull();
  });

  it('keys telegraph and active separately', () => {
    expect(
      raidBannerKey({ ...base, raidTelegraphing: true })
    ).toBe('telegraph:Autumn Raid');
    expect(raidBannerKey({ ...base, raidActive: true })).toBe(
      'active:Autumn Raid:skirmish'
    );
  });
});

describe('RaidBannerController', () => {
  it('stays hidden after dismiss for the same phase', () => {
    const c = new RaidBannerController();
    const active = { ...base, raidActive: true };
    const key = raidBannerKey(active)!;
    expect(c.resolve(active)?.text).toContain('Skirmish');
    c.dismiss(key);
    expect(c.resolve(active)).toBeNull();
  });

  it('clears suppressions when peace returns', () => {
    const c = new RaidBannerController();
    const active = { ...base, raidActive: true };
    c.dismiss(raidBannerKey(active)!);
    expect(c.resolve(active)).toBeNull();
    expect(c.resolve(base)).toBeNull();
    expect(c.resolve({ ...base, raidActive: true })?.severity).toBe('danger');
  });

  it('shows telegraph after dismiss if active phase begins', () => {
    const c = new RaidBannerController();
    c.dismiss(raidBannerKey({ ...base, raidTelegraphing: true })!);
    expect(c.resolve({ ...base, raidTelegraphing: true })).toBeNull();
    expect(c.resolve({ ...base, raidActive: true })?.severity).toBe('danger');
  });
});

describe('buildRaidBannerView', () => {
  it('builds major line', () => {
    const v = buildRaidBannerView({
      ...base,
      raidActive: true,
      raidIsMajor: true,
      enemyCount: 9,
    });
    expect(v?.text).toContain('MAJOR');
    expect(v?.persistWhileRaid).toBe(true);
  });
});

import { describe, expect, it } from 'vitest';
import { isWellnessWriteFailed } from '../useAthleteCheckins';
import { friendlyGearError } from '../../features/gear/useAthleteGear';

describe('寫入失敗要明確顯示', () => {
  it('HRV／睡眠寫入：錯誤或回傳 false 視為失敗，未填寫或未建表不算', () => {
    expect(isWellnessWriteFailed({ __failed: true })).toBe(true);
    expect(isWellnessWriteFailed({ ok: false, missing: false })).toBe(true);
    expect(isWellnessWriteFailed({ ok: false, skipped: true })).toBe(false);
    expect(isWellnessWriteFailed({ ok: false, missing: true })).toBe(false);
    expect(isWellnessWriteFailed({ ok: true })).toBe(false);
    expect(isWellnessWriteFailed(undefined)).toBe(false);
  });

  it('鞋款錯誤不顯示資料庫原文', () => {
    const msg = friendlyGearError(new Error('permission denied for table athlete_gear'));
    expect(msg).not.toMatch(/permission|athlete_gear/);
    expect(msg).toMatch(/重新登入/);
  });
});

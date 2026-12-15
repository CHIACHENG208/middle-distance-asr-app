import { describe, expect, it } from 'vitest';
import { buildAthleteIndex, describeAuditRow } from '../auditLogModel';

const ATH_ID = '11111111-2222-3333-4444-555555555555';
const athletes = [{ id: ATH_ID, name: '王小明', grade: '國二', groupId: 'distance' }];
const groups = [{ id: 'distance', name: '中長跑組', short_name: '中長跑' }];
const index = buildAthleteIndex(athletes, groups);
const staff = new Map([['mdjh', { username: 'mdjh', display_name: '林教練' }]]);

describe('資安稽核日誌顯示', () => {
  it('時間轉成台北時間', () => {
    const row = describeAuditRow({ id: 1, occurred_at: '2026-12-14T23:05:00+00:00', event_type: 'COACH_LOGIN_OK', actor_role: 'super_admin', actor_label: 'mdjh' }, index, staff);
    expect(row.timeText).toBe('2026-12-15 07:05:00');
    expect(row.eventLabel).toBe('教練／防護員登入');
    expect(row.actor).toBe('總管｜mdjh（林教練）');
  });

  it('選手登入：操作者顯示選手姓名，對象為本人', () => {
    const row = describeAuditRow({ id: 2, event_type: 'ATHLETE_LOGIN_OK', actor_role: 'athlete', target_athlete_id: ATH_ID }, index, staff);
    expect(row.actor).toBe('選手｜王小明（國二・中長跑）');
    expect(row.target).toBe('本人');
  });

  it('選手透過功能操作（actor_label 為 athlete:ID）也能顯示姓名', () => {
    const row = describeAuditRow({ id: 3, event_type: 'ATHLETE_WEARABLE_SYNC_TOGGLED', actor_role: 'athlete', actor_label: `athlete:${ATH_ID}`, target_athlete_id: ATH_ID }, index, staff);
    expect(row.actor).toBe('選手｜王小明（國二・中長跑）');
  });

  it('選手登入失敗：對象顯示被嘗試的選手', () => {
    const row = describeAuditRow({ id: 4, event_type: 'ATHLETE_LOGIN_FAIL', actor_role: 'anon', target_athlete_id: ATH_ID }, index, staff);
    expect(row.actor).toBe('未登入（嘗試以選手身分登入）');
    expect(row.target).toBe('王小明（國二・中長跑）');
  });

  it('教練操作選手資料：對象顯示選手；找不到的選手標示已移除', () => {
    const row = describeAuditRow({ id: 5, event_type: 'ATHLETE_DATA_EXPORTED', actor_role: 'coach', actor_label: 'coachA', target_athlete_id: 'aaaaaaaa-0000-0000-0000-000000000000' }, index, staff);
    expect(row.actor).toBe('教練｜coachA');
    expect(row.target).toBe('已移除或去識別化的選手（aaaaaaaa）');
  });
});

import { describe, expect, it } from 'vitest';
import {
  QUALIFYING_STANDARDS_116,
  QUALIFYING_STANDARDS_116_VERSION,
  buildQualifyingStandardRows116,
} from '../../../data/qualifyingStandards116';
import { DEFAULT_APP_CONFIG, normalizeAppConfig } from '../../../utils/storage';
import {
  buildAnnualRecordsBoard,
  getAvailableRecordYears,
  getTeamRecordKey,
} from '../annualRecordsModel';

describe('116 全中運參賽標準與年度紀錄看板', () => {
  it('116 全中運國男組／國女組標準數值完整且自動覆寫舊版設定', () => {
    expect(QUALIFYING_STANDARDS_116.male['100m'].display).toBe('11.58');
    expect(QUALIFYING_STANDARDS_116.female['100m'].display).toBe('13.04');
    expect(QUALIFYING_STANDARDS_116.male['1500m'].display).toBe('4:29.00');
    expect(QUALIFYING_STANDARDS_116.female['1500m'].display).toBe('5:21.00');
    expect(QUALIFYING_STANDARDS_116.male['跳高'].display).toBe('1.76');
    expect(QUALIFYING_STANDARDS_116.female['跳遠'].display).toBe('5.00');
    expect(QUALIFYING_STANDARDS_116.male['全能運動'].value).toBe(2550);
    expect(QUALIFYING_STANDARDS_116.female['全能運動'].value).toBe(2300);

    const rows = buildQualifyingStandardRows116();
    expect(rows).toHaveLength(44); // 國男 22 項 + 國女 22 項

    // 舊版沒有 qualifying_standards_version 或版本不符時，自動覆寫為 116 全中運標準
    const legacyMigrated = normalizeAppConfig({
      qualifying_standards: [{ id: 'std-b-100m', sex: 'male', event: '100m', mark: '11.45' }],
    });
    expect(legacyMigrated.qualifying_standards_version).toBe(QUALIFYING_STANDARDS_116_VERSION);
    expect(legacyMigrated.qualifying_standards.find((r) => r.sex === 'male' && r.event === '100m')?.mark).toBe(
      '11.58'
    );
    expect(DEFAULT_APP_CONFIG.qualifying_standards_version).toBe(QUALIFYING_STANDARDS_116_VERSION);
  });

  it('年度紀錄依男女分組顯示所有標準項目（含尚無成績項目）並掛載田徑隊最高紀錄', () => {
    const athletes = [
      { id: 'a1', name: '林大明', sex: 'male', grade: '國三', groupId: 'sprint' },
      { id: 'a2', name: '陳小美', sex: 'female', grade: '國二', groupId: 'distance' },
    ];
    const results = [
      { id: 'r1', athleteId: 'a1', event: '100m', mark: '11.50', meetDate: '2026-03-15', meetName: '春季盃' },
      { id: 'r2', athleteId: 'a1', event: '100m', mark: '11.75', meetDate: '2025-10-10', meetName: '秋季盃' },
      { id: 'r3', athleteId: 'a2', event: '1500m', mark: '5:25.00', meetDate: '2026-04-02', meetName: '市中運' },
    ];
    const teamRecords = {
      [getTeamRecordKey('male', '100m')]: {
        mark: '11.12',
        holderName: '學長甲',
        year: '112年',
        meetName: '全中運',
      },
    };

    const years = getAvailableRecordYears(athletes, results, '2026');
    expect(years).toEqual(['2026', '2025']);

    const male2026 = buildAnnualRecordsBoard({
      athletes,
      results,
      teamRecords,
      sex: 'male',
      year: '2026',
    });
    expect(male2026.totalEvents).toBe(22);
    expect(male2026.recordedEvents).toBe(1);
    expect(male2026.qualifiedEntries).toBe(1); // 11.50 <= 11.58 達標

    const m100 = male2026.sections.find((s) => s.event === '100m');
    expect(m100.entries).toHaveLength(1);
    expect(m100.entries[0].qualifying.qualified).toBe(true);
    expect(m100.teamRecord?.holderName).toBe('學長甲');

    // 無成績項目（例如標槍）依然必須顯示
    const mJavelin = male2026.sections.find((s) => s.event === '標槍');
    expect(mJavelin).toBeTruthy();
    expect(mJavelin.entries).toHaveLength(0);
    expect(mJavelin.standard?.mark).toBe('48.00');
    expect(mJavelin.teamRecord).toBeNull();

    // 國女組不混入男生紀錄，且顯示全部 22 項
    const female2026 = buildAnnualRecordsBoard({
      athletes,
      results,
      teamRecords,
      sex: 'female',
      year: '2026',
    });
    expect(female2026.totalEvents).toBe(22);
    expect(female2026.recordedEvents).toBe(1);
    expect(female2026.sections.find((s) => s.event === '100m').entries).toHaveLength(0);
    expect(female2026.sections.find((s) => s.event === '1500m').entries).toHaveLength(1);
    expect(female2026.sections.find((s) => s.event === '1500m').entries[0].qualifying.qualified).toBe(false);
  });
});

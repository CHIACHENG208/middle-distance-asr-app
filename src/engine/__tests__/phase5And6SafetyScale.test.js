import { describe, expect, it } from 'vitest';
import { calcDaysRemaining, TRASH_RETENTION_DAYS } from '../../hooks/useTrashBin';
import {
  DEFAULT_TEAM_LOG_LOOKBACK_DAYS,
  getLookbackCutoffDate,
} from '../../services/supabaseClient';
import { sanitizeAthletesForStudent } from '../../utils/studentPrivacy';
import { mergePendingCheckinsIntoAthletes } from '../../utils/offlineQueue';
import { buildCompletionKey } from '../../services/sessionCompletionService';
import { normalizeAppConfig } from '../../utils/storage';

describe('Phase 5–6：垃圾桶軟刪除、30 天追溯、隱私隔離與離線佇列合併', () => {
  it('1. 垃圾桶 30 天保留倒數計算與邊界安全', () => {
    const nowIso = new Date().toISOString();
    expect(calcDaysRemaining(nowIso)).toBe(TRASH_RETENTION_DAYS);

    const oldDate = new Date(Date.now() - 25 * 86400000).toISOString();
    expect(calcDaysRemaining(oldDate)).toBe(5);

    const expiredDate = new Date(Date.now() - 35 * 86400000).toISOString();
    expect(calcDaysRemaining(expiredDate)).toBe(0);
  });

  it('2. 全隊預設追溯 60 天（湊滿 28 天個人基線所需），截止日計算正確', () => {
    expect(DEFAULT_TEAM_LOG_LOOKBACK_DAYS).toBe(60);
    const cutoff = getLookbackCutoffDate(30);
    expect(cutoff).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const diffDays = Math.round((Date.now() - Date.parse(`${cutoff}T00:00:00Z`)) / 86400000);
    expect(diffDays).toBeGreaterThanOrEqual(29);
    expect(diffDays).toBeLessThanOrEqual(31);
  });

  it('3. 選手端隱私隔離清除隊友之 API Key、日誌、生日與傷病備註', () => {
    const rawTeam = [
      {
        id: 'ath-1',
        name: '王小明',
        groupId: 'distance',
        grade: '國二',
        classSeat: '80101',
        intervalsApiKey: 'secret-key-1',
        birthDate: '2012-01-01',
        notes: '個人筆記',
        trainingLog: [{ id: 'l1', date: '2026-12-06', distanceKm: 6 }],
      },
      {
        id: 'ath-2',
        name: '陳大華',
        groupId: 'jumps',
        grade: '國三',
        classSeat: '90205',
        intervalsApiKey: 'secret-key-2',
        birthDate: '2011-05-05',
        notes: '膝蓋隱私紀錄',
        injuryStatus: ['左膝不適'],
        trainingLog: [{ id: 'l2', date: '2026-12-06', distanceKm: 4 }],
      },
    ];

    const sanitized = sanitizeAthletesForStudent(rawTeam, 'ath-1');
    // 本人保留訓練日誌但隱藏明文 API Key
    expect(sanitized[0].trainingLog).toHaveLength(1);
    expect(sanitized[0].intervalsApiKey).toBe('');
    // 隊友保留辨識欄位但徹底清空隱私與日誌
    expect(sanitized[1].name).toBe('陳大華');
    expect(sanitized[1].classSeat).toBe('90205');
    expect(sanitized[1].intervalsApiKey).toBe('');
    expect(sanitized[1].birthDate).toBe('');
    expect(sanitized[1].notes).toBe('');
    expect(sanitized[1].injuryStatus).toEqual([]);
    expect(sanitized[1].trainingLog).toEqual([]);
  });

  it('4. 離線待補送佇列合併不覆蓋雲端紀錄且防止重複、完訓 key 與設定正規化', () => {
    const athletes = [
      { id: 'ath-1', name: '王小明', trainingLog: [{ id: 'cloud-1', date: '2026-12-05', cr10: 5 }] },
    ];
    const pendingQueue = [
      {
        type: 'checkin',
        athleteId: 'ath-1',
        log: { id: 'offline-2', date: '2026-12-06', cr10: 7 },
      },
    ];
    const merged = mergePendingCheckinsIntoAthletes(athletes, pendingQueue);
    expect(merged[0].trainingLog).toHaveLength(2);
    expect(merged[0].trainingLog[1].id).toBe('offline-2');

    expect(buildCompletionKey('ath-1', '2026-12-07', 'mon', 's1')).toBe('ath-1:2026-12-07:mon:s1');
    const cfg = normalizeAppConfig({});
    expect(cfg.athlete_ui.allow_self_register).toBe(false);
    expect(Array.isArray(cfg.competitions)).toBe(true);
  });
});

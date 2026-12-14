import { describe, expect, it } from 'vitest';
import {
  buildDbTrainingLogRows,
  buildLegacyDbTrainingLogRows,
  runActivitySanityChecks,
} from '../../../netlify/functions/sync-garmin.mjs';
import { recalculatePmcSeries } from '../../../netlify/functions/recalc-pmc.mjs';
import {
  issuePrecutoverToken,
  sanitizeIntervalsApiKey,
  sanitizeIntervalsAthleteId,
  verifyPrecutoverToken,
} from '../../../netlify/functions/_lib/verifyCaller.mjs';

describe('模組 E：Netlify Functions 後端核心自動化測試', () => {
  it('1. sync-garmin.mjs 完整持久化 5 項進階欄位並支援舊表安全回退', () => {
    const sample = [
      {
        athlete_id: 'ath-1',
        external_id: 'icu-999',
        log_date: '2026-12-07',
        source: 'Garmin',
        activity_type: 'Track',
        title: '間歇 8x400m',
        distance_km: 6.4,
        duration_min: 42,
        avg_hr: 168,
        max_hr: 192,
        cadence_spm: 186,
        power_w: 315,
        trimp: 96.4,
        hrv_ms: 68,
        rhr_bpm: 48,
        sleep_hours: 7.5,
        ctl: 52,
        atl: 58,
        tsb: -6,
        acwr: 1.12,
      },
    ];
    const fullRows = buildDbTrainingLogRows(sample);
    expect(fullRows[0].activity_type).toBe('Track');
    expect(fullRows[0].max_hr).toBe(192);
    expect(fullRows[0].cadence_spm).toBe(186);
    expect(fullRows[0].power_w).toBe(315);
    expect(fullRows[0].rhr_bpm).toBe(48);

    const legacyRows = buildLegacyDbTrainingLogRows(sample);
    expect(legacyRows[0].activity_type).toBeUndefined();
    expect(legacyRows[0].max_hr).toBeUndefined();
    expect(legacyRows[0].distance_km).toBe(6.4);
  });

  it('2. sync-garmin.mjs 5 項資料健康度自動檢核正確捕捉異常速度／短時紀錄', () => {
    const cleanChecks = runActivitySanityChecks('Run', {
      duration_min: 40,
      distance_km: 8.0,
      avg_hr: 155,
      hrv_ms: 65,
    });
    expect(cleanChecks).toHaveLength(0);

    const gpsDriftChecks = runActivitySanityChecks('Run', {
      duration_min: 10,
      distance_km: 12.0, // 超人類配速 GPS 漂移 (< 2:10/km)
      avg_hr: 150,
      hrv_ms: 60,
    });
    expect(gpsDriftChecks.some((c) => c.level === 'error')).toBe(true);
  });

  it('3. recalc-pmc.mjs 支援有心率 TRIMP 與無心率 sRPE÷4.0 雙軌平權且回傳三軌 EWMA', () => {
    // 無心率手錶選手：僅填 duration_min 與 cr10
    const noWatchRes = recalculatePmcSeries(
      [
        { log_date: '2026-12-01', duration_min: 60, cr10: 6, plyo_pvl: 90, sprint_sel: 140 },
        { log_date: '2026-12-02', duration_min: 45, cr10: 8, plyo_pvl: 120, sprint_sel: 180 },
      ],
      { initialCtl: 40, initialAtl: 40 }
    );
    expect(noWatchRes.series).toHaveLength(2);
    expect(noWatchRes.series[0].srpe_load).toBe(360);
    expect(noWatchRes.series[0].effective_load).toBe(90); // 360 / 4.0
    expect(noWatchRes.series[0].load_source).toBe('sRPE');
    expect(noWatchRes.latest.atl).toBeGreaterThan(40);
    expect(noWatchRes.threeTrackEwma.pvl.acute).toBeGreaterThan(90);
    expect(noWatchRes.threeTrackEwma.sel.acute).toBeGreaterThan(140);

    // 有心率手錶選手：優先採 TRIMP
    const watchRes = recalculatePmcSeries(
      [{ log_date: '2026-12-01', duration_min: 50, avg_hr: 165, cr10: 6 }],
      { initialCtl: 50, initialAtl: 50, rhr: 48, hrMax: 196, sex: 'male' }
    );
    expect(watchRes.series[0].trimp).toBeGreaterThan(50);
    expect(watchRes.series[0].load_source).toBe('HR');
  });

  it('4. Garmin / Intervals.icu 金鑰清理、網址 ID 萃取與 Precutover HMAC 憑證簽章驗證', () => {
    process.env.COACH_AUTH_PEPPER = 'c'.repeat(64);
    expect(sanitizeIntervalsApiKey('  "API_KEY:abc123xyz987" \n')).toBe('abc123xyz987');
    expect(sanitizeIntervalsAthleteId('https://intervals.icu/athlete/i654321/activities')).toBe('i654321');
    expect(sanitizeIntervalsAthleteId('0')).toBe('');

    const tok = issuePrecutoverToken({ kind: 'staff', username: 'mdjh', role: 'super_admin' });
    const verified = verifyPrecutoverToken(tok);
    expect(verified).toMatchObject({ kind: 'staff', username: 'mdjh', role: 'super_admin' });

    // 竄改簽章或過期一律拒絕
    expect(verifyPrecutoverToken(`${tok}tamper`)).toBeNull();
    const expired = issuePrecutoverToken({ kind: 'staff', username: 'mdjh', exp: Date.now() - 1000 });
    expect(verifyPrecutoverToken(expired)).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import {
  normalizeIntervalsPayload,
  runActivitySanityChecks,
} from '../../../netlify/functions/sync-garmin.mjs';
import { recalculatePmcSeries } from '../../../netlify/functions/recalc-pmc.mjs';
import { DEFAULT_ATHLETES } from '../../data/defaultAthletes';
import {
  DEFAULT_TRAINING_GROUPS,
  getWorkoutGroupIds,
  normalizeTrainingGroup,
} from '../../data/defaultGroups';
import { ALL_DEFAULT_WORKOUTS, DEFAULT_WORKOUTS, JUMP_WORKOUTS } from '../../data/defaultWorkouts';
import { buildWeeklyTemplate } from '../../data/defaultWeeklyPlan';
import { calculateWorkoutPrescription } from '../paceCalculator';
import { formatWorkoutForLine } from '../../utils/clipboardFormatter';
import { mergeSyncedGarminData } from '../../lib/garminSyncService';
import {
  appAthleteToDb,
  dbAthleteToApp,
  sanitizeSupabaseUrl,
  verifyCoachLogin,
} from '../../services/supabaseClient';
import {
  calcTrimp,
  computeFullAthleteAnalytics,
  normalizeAthleteTelemetry,
} from '../metricsEngine';
import { calcMas, computeAthleteMetrics } from '../physiology';
import {
  DEFAULT_APP_CONFIG,
  normalizeAppConfig,
  stripDemoDataFromAthlete,
  validateBackupPayload,
} from '../../utils/storage';
import { assignWorkoutToWeeklyPlan } from '../../utils/weeklyAssigner';

describe('v2.0 Supabase 雲端架構、明德國中 5 位真實選手與 Garmin 同步驗算', () => {
  it('1. 明德國中 5 位真實選手之性別、年齡 (13–14)、3000m 校準 MAS 與男女 TRIMP 係數零誤差', () => {
    const expectedNames = ['黃子橙', '何子浩', '黃奕睿', '蔡幸研', '顏宇婕'];
    expect(DEFAULT_ATHLETES.map((a) => a.name)).toEqual(expectedNames);

    const huang = DEFAULT_ATHLETES[0]; // 國二男 14歲, 3000m 679.04s
    const he = DEFAULT_ATHLETES[1]; // 國二男 14歲, 2000m障礙 7:24.80
    const cai = DEFAULT_ATHLETES[3]; // 國二女 14歲, 3000m 721.54s
    const yan = DEFAULT_ATHLETES[4]; // 國一女 13歲, 3000m 736.65s

    expect(huang.age).toBe(14);
    expect(yan.age).toBe(13);
    expect(yan.grade).toBe('國一');
    expect(he.personalBests.some((p) => p.event === '2000m障礙' && p.mark === '7:24.80')).toBe(true);

    // 驗證 3000m 時長校準 MAS 與待補測 MSS 標記
    for (const ath of DEFAULT_ATHLETES) {
      expect(ath.mssStatus).toBe('estimated');
      expect(ath.age).toBeGreaterThanOrEqual(13);
      expect(ath.age).toBeLessThanOrEqual(14);
      const m = computeAthleteMetrics(ath);
      expect(m.mas).toBeCloseTo(calcMas('3000m', ath.masValue), 5);
      // 驗證青少年 Tanaka HRmax（14歲 -> 198 bpm, 13歲 -> 199 bpm）
      const full = computeFullAthleteAnalytics(ath);
      expect(full.hrMax).toBe(Math.round(208 - 0.7 * ath.age));
    }

    // 驗證男女 Banister TRIMP 係數自動切換（相同時間與心率儲備下，男女分式輸出不同）
    const maleTrimp = calcTrimp(45, 165, 52, 198, huang.sex);
    const femaleTrimp = calcTrimp(45, 165, 52, 198, cai.sex);
    expect(huang.sex).toBe('male');
    expect(cai.sex).toBe('female');
    expect(maleTrimp).not.toBeCloseTo(femaleTrimp, 1);
  });

  it('2. Supabase URL 清理防護（自動移除誤填尾端 /rest/v1/ 避免 404）與 DB 雙向映射無損', () => {
    expect(sanitizeSupabaseUrl('https://updlfdgjmmtqcnyqyocq.supabase.co/rest/v1/')).toBe(
      'https://updlfdgjmmtqcnyqyocq.supabase.co'
    );
    expect(sanitizeSupabaseUrl('https://updlfdgjmmtqcnyqyocq.supabase.co/rest/v1')).toBe(
      'https://updlfdgjmmtqcnyqyocq.supabase.co'
    );
    expect(sanitizeSupabaseUrl('https://updlfdgjmmtqcnyqyocq.supabase.co/')).toBe(
      'https://updlfdgjmmtqcnyqyocq.supabase.co'
    );

    // 驗證選手資料表 (athletes) 寫出再讀回無損保留年級、PB 與 2000m障礙
    const he = DEFAULT_ATHLETES[1];
    const dbRow = appAthleteToDb(he);
    expect(dbRow.name).toBe('何子浩');
    expect(dbRow.grade).toBe('國二');
    expect(dbRow.mss_status).toBe('estimated');
    expect(dbRow.pb_2000msc).toBe('7:24.80');
    expect(dbRow.mas_value).toBeCloseTo(714.21, 2);

    const restored = dbAthleteToApp(
      { ...dbRow, id: '11111111-1111-1111-1111-111111111111' },
      []
    );
    expect(restored.name).toBe('何子浩');
    expect(restored.grade).toBe('國二');
    expect(restored.mssStatus).toBe('estimated');
    expect(restored.personalBests.some((p) => p.event === '2000m障礙')).toBe(true);
  });

  it('3. Intervals.icu 活動與 Wellness 正規化正確過濾跑步並換算步頻與負荷', () => {
    const mockActivities = [
      {
        id: 'act-901',
        type: 'Run',
        name: '4x1000m 閾值間歇',
        start_date_local: '2026-12-02T16:30:00',
        distance: 9250,
        moving_time: 2700,
        average_heartrate: 165.4,
        max_heartrate: 184,
        average_cadence: 93,
        icu_average_watts: 332,
        trimp: 112.44,
      },
      {
        id: 'act-902',
        type: 'Ride',
        name: '通勤單車',
        start_date_local: '2026-12-02T08:00:00',
        distance: 15000,
        moving_time: 2400,
      },
    ];
    const mockWellness = [
      {
        id: '2026-12-02',
        hrv: 74.2,
        restingHR: 46,
        sleepSecs: 28080,
        sleepScore: 88,
        ctl: 62.4,
        atl: 71.1,
      },
    ];

    const { records, latestWellness } = normalizeIntervalsPayload(
      mockActivities,
      mockWellness,
      '11111111-1111-1111-1111-111111111111'
    );

    expect(records).toHaveLength(1);
    expect(records[0].external_id).toBe('icu-act-901');
    expect(records[0].distance_km).toBe(9.25);
    expect(records[0].duration_min).toBe(45);
    expect(records[0].cadence_spm).toBe(186);
    expect(records[0].hrv_ms).toBe(74);
    expect(records[0].sleep_hours).toBe(7.8);
    expect(records[0].acwr).toBeCloseTo(71.1 / 62.4, 2);
    expect(latestWellness.hrvMs).toBe(74);
  });

  it('4. 前端合併 Garmin 同步資料具備 externalId 自動去重並更新晨間 HRV 與睡眠', () => {
    const baseAth = normalizeAthleteTelemetry(DEFAULT_ATHLETES[0]);
    const syncPayload = {
      syncedAt: '2026-12-03T08:00:00.000Z',
      latestWellness: { date: '2026-12-03', hrvMs: 82, rhrBpm: 50, sleepHours: 8.1, sleepScore: 91 },
      activities: [
        {
          external_id: 'icu-act-901',
          log_date: '2026-12-02',
          title: 'Garmin 節奏跑',
          distance_km: 10.2,
          duration_min: 46,
          avg_hr: 162,
          trimp: 105.0,
        },
      ],
    };

    const first = mergeSyncedGarminData(baseAth, syncPayload);
    expect(first.addedCount).toBe(1);
    expect(first.updatedAthlete.hrv.todayRmssd).toBe(82);
    expect(first.updatedAthlete.sleep.hours).toBe(8.1);

    const second = mergeSyncedGarminData(first.updatedAthlete, syncPayload);
    expect(second.addedCount).toBe(0);
    expect(second.updatedAthlete.trainingLog.length).toBe(
      first.updatedAthlete.trainingLog.length
    );
  });

  it('5. 伺服器端 /api/recalc-pmc、動態門檻與週課表一鍵指派皆運作正常', () => {
    const res = recalculatePmcSeries(
      [
        { log_date: '2026-12-01', duration_min: 50, avg_hr: 168 },
        { log_date: '2026-12-02', duration_min: 35, avg_hr: 144 },
      ],
      { initialCtl: 46, initialAtl: 45, rhr: 52, hrMax: 198, sex: 'male' }
    );
    expect(res.updatedCount).toBe(2);
    expect(res.latest.ctl).toBeGreaterThan(46);

    const ath = normalizeAthleteTelemetry({
      ...DEFAULT_ATHLETES[0],
      pmcInitial: { ctl: 50, atl: 62 },
      trainingLog: [{ id: 'x1', date: '2026-12-02', durationMin: 60, trimp: 85, cr10: 6 }],
    });
    const defaultEval = computeFullAthleteAnalytics(ath, {
      thresholds: { acwr_warning: 1.3, acwr_danger: 1.5 },
      endDate: '2026-12-02',
    });
    const strictEval = computeFullAthleteAnalytics(ath, {
      thresholds: { acwr_warning: 1.2, acwr_danger: 1.4 },
      endDate: '2026-12-02',
    });
    expect(defaultEval.readinessEval.alerts.some((a) => a.source === 'ACWR')).toBe(false);
    expect(strictEval.readinessEval.alerts.some((a) => a.source === 'ACWR')).toBe(true);

    const blankPlan = buildWeeklyTemplate('blank');
    const afterSun = assignWorkoutToWeeklyPlan(blankPlan, {
      dayKey: 'sun',
      periodLabel: '上午',
      category: 'main',
      workoutId: 'w01',
    });
    expect(afterSun.days.find((d) => d.dayKey === 'sun').sessionCount).toBe(1);

    const cfg = normalizeAppConfig({ athlete_ui: { show_trimp: true } });
    expect(cfg.athlete_ui.show_trimp).toBe(true);
    expect(cfg.thresholds.acwr_warning).toBe(DEFAULT_APP_CONFIG.thresholds.acwr_warning);
  });

  it('6. v4.0 零信任教練驗證：已徹底拔除前端本地離線雜湊繞過，未經後端 /api/auth-coach 一律拒絕放行', async () => {
    const offlineDefaultRes = await verifyCoachLogin('mdjh', 'mdjh');
    expect(offlineDefaultRes.ok).toBe(false);
    const badRes = await verifyCoachLogin('mdjh', 'wrong-password');
    expect(badRes.ok).toBe(false);
  });

  it('7. v2.1 多組別田徑架構：3 大預設組別、跨組課表共享標籤與專項欄位映射無損', () => {
    expect(DEFAULT_TRAINING_GROUPS.map((g) => g.id)).toEqual(['distance', 'sprint', 'jumps']);

    // 速度類課表預設自動開放中長跑、短跑與跳部共用
    const speedWorkouts = DEFAULT_WORKOUTS.filter((w) => w.goal === 'speed');
    expect(speedWorkouts.length).toBeGreaterThan(0);
    for (const sw of speedWorkouts) {
      expect(getWorkoutGroupIds(sw)).toEqual(['distance', 'sprint', 'jumps']);
    }

    // 驗證跳部選手 specialtyMetrics 與 groupId 雙向 DB 映射
    const jumper = normalizeAthleteTelemetry({
      id: '22222222-2222-2222-2222-222222222222',
      name: '林跳遠',
      groupId: 'jumps',
      grade: '國三',
      mainEvent: '跳遠',
      masMethod: '3000m',
      masValue: 780,
      mssMethod: '30m_fly',
      mssValue: 3.35,
      specialtyMetrics: { pbLongJump: '6.45m', approachMss: 8.9, rsi: 2.4 },
    });
    const dbRow = appAthleteToDb(jumper, { includeV21Columns: true });
    expect(dbRow.group_id).toBe('jumps');
    expect(dbRow.specialty_metrics.rsi).toBe(2.4);

    const restored = dbAthleteToApp(dbRow, []);
    expect(restored.groupId).toBe('jumps');
    expect(restored.specialtyMetrics.pbLongJump).toBe('6.45m');

    // 自訂擴充組別正規化（例如投擲組）
    const throwsGrp = normalizeTrainingGroup({
      id: 'throws',
      name: '投擲組',
      short_name: '投擲',
      color: 'violet',
      default_events: ['鉛球', '鐵餅', '標槍'],
    });
    expect(throwsGrp.short_name).toBe('投擲');
    expect(throwsGrp.default_events).toContain('標槍');
  });

  it('8. v2.2 16 組跳部／重訓／增強式標準課表 (J01–J16) 配速相容、零 NaN 與 LINE 條列匯出', () => {
    expect(JUMP_WORKOUTS).toHaveLength(16);
    expect(ALL_DEFAULT_WORKOUTS).toHaveLength(38);

    const jumpAthlete = normalizeAthleteTelemetry({
      ...DEFAULT_ATHLETES[0],
      name: '陳亭伃',
      groupId: 'jumps',
      sex: 'female',
      mainEvent: '跳遠',
    });

    for (const jw of JUMP_WORKOUTS) {
      const rx = calculateWorkoutPrescription(jumpAthlete, jw, 'normal');
      expect(rx.segments.length).toBeGreaterThan(0);
      for (const seg of rx.segments) {
        expect(String(seg.formulaText)).not.toContain('NaN');
        expect(String(seg.repTarget)).not.toContain('NaN');
        expect(String(seg.t200Text)).not.toContain('NaN');
        expect(String(seg.t400Text)).not.toContain('NaN');
      }
      const lineOut = formatWorkoutForLine(rx);
      expect(lineOut).not.toContain('NaN');
      expect(lineOut).not.toContain('叮嚀');
      expect(lineOut).toContain('【明德跳部／專項訓練課表】陳亭伃');
    }

    // J01 包含 exercises 陣列，LINE 匯出應自動轉為條列式動作而不輸出 200m/400m 秒數
    const j01Rx = calculateWorkoutPrescription(jumpAthlete, JUMP_WORKOUTS[0], 'normal');
    const j01Line = formatWorkoutForLine(j01Rx);
    expect(j01Line).toContain('高拉：3×3');
    expect(j01Line).not.toContain('每 200m 秒數');

    expect(
      validateBackupPayload({
        athletes: DEFAULT_ATHLETES,
        workouts: ALL_DEFAULT_WORKOUTS,
      }).ok
    ).toBe(true);
  });

  it('9. v2.2 Garmin 手錶同步稽核明細與 5 項資料健康度檢核（新增／更新／略過／GPS 漂移攔截）', () => {
    const mockActivities = [
      {
        id: '1001',
        type: 'WeightTraining',
        name: '高拉與半蹲 PAP',
        start_date_local: '2026-12-03T15:00:00',
        distance: 0,
        moving_time: 3300,
        average_heartrate: 128,
      },
      {
        id: '1002',
        type: 'Run',
        name: '誤觸未關錶搭車',
        start_date_local: '2026-12-03T17:00:00',
        distance: 10000,
        moving_time: 900, // 90s/km -> 快於 2:10/km 應觸發 error
        average_heartrate: 0,
      },
      {
        id: '1003',
        type: 'Other',
        name: '未分類伸展',
        start_date_local: '2026-12-03T18:00:00',
        distance: 0,
        moving_time: 600,
      },
    ];

    const { records, auditItems } = normalizeIntervalsPayload(
      mockActivities,
      [{ id: '2026-12-03', hrv: 78 }],
      '11111111-1111-1111-1111-111111111111',
      {
        allowedTypes: ['Run', 'WeightTraining'],
        existingExternalIds: ['icu-1001'],
      }
    );

    expect(records).toHaveLength(2);
    expect(auditItems).toHaveLength(3);
    expect(auditItems[0].status).toBe('updated'); // icu-1001 已存在
    expect(auditItems[0].isValid).toBe(true);
    expect(auditItems[1].status).toBe('imported');
    expect(auditItems[1].isValid).toBe(false); // GPS 漂移 error
    expect(auditItems[1].checks.some((c) => c.level === 'error')).toBe(true);
    expect(auditItems[2].status).toBe('skipped'); // Other 未列入同步清單

    const tinyCheck = runActivitySanityChecks('Run', {
      duration_min: 0.4,
      distance_km: 0,
      avg_hr: null,
      hrv_ms: null,
    });
    expect(tinyCheck.some((c) => c.level === 'error')).toBe(true);
  });

  it('10. v2.2 系統示範假資料徹底淨空與教練工作區自由度配置正規化', () => {
    for (const ath of DEFAULT_ATHLETES) {
      expect(ath.gear).toEqual([]);
      expect(ath.trainingLog).toEqual([]);
      expect(ath.pmcInitial).toEqual({ ctl: 0, atl: 0 });
    }

    const legacyDirty = {
      id: 'x',
      name: '黃子橙',
      gear: [
        { id: 'shoe-1', name: '日常有氧慢跑鞋', distanceKm: 342 },
        { id: 'real-shoe-99', name: '選手真實釘鞋', distanceKm: 12 },
      ],
      trainingLog: [
        { id: 'hzc-l1', note: '假慢跑' },
        { id: 'icu-88888', note: '真實手錶同步' },
      ],
      pmcInitial: { ctl: 66, atl: 64 },
    };
    const cleaned = stripDemoDataFromAthlete(legacyDirty);
    expect(cleaned.gear).toHaveLength(1);
    expect(cleaned.gear[0].id).toBe('real-shoe-99');
    expect(cleaned.trainingLog).toHaveLength(1);
    expect(cleaned.trainingLog[0].id).toBe('icu-88888');

    const cfg = normalizeAppConfig({
      thresholds: { readiness_alert: 55 },
      coach_ui_layout: { sidebarMode: 'collapsed', gridColumns: 4 },
    });
    expect(cfg.thresholds.readiness_alert).toBe(55);
    expect(cfg.coach_ui_layout.sidebarMode).toBe('collapsed');
    expect(cfg.coach_ui_layout.gridColumns).toBe(4);
    expect(cfg.watch_sync_rules.allowed_activity_types).toContain('WeightTraining');
  });
});

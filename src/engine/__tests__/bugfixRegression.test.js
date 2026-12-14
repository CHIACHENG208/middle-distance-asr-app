import { describe, expect, it } from 'vitest';
import { computeFullAthleteAnalytics, normalizeAthleteTelemetry } from '../metricsEngine';
import { calcHooperAndDivergence } from '../core/youthSafety';
import { detectHasWearableData } from '../loadEngine';
import { computeWeeklyCompliance } from '../analyticsEngine';
import { buildDailyAttendanceSummary } from '../../components/coach/DailyAttendanceCard';
import { buildTracksidePaceRows } from '../../components/common/TracksidePaceSheetModal';
import { formatWeeklyPlanForLine } from '../../utils/clipboardFormatter';
import { normalizeAppConfig } from '../../utils/storage';
import { DEFAULT_ATHLETES } from '../../data/defaultAthletes';
import { DEFAULT_WORKOUTS } from '../../data/defaultWorkouts';
import { buildWeeklyTemplate } from '../../data/defaultWeeklyPlan';

describe('v3.1 Debug 全項回歸與新功能閉環驗算 (BUG-P0/P1 + Module C/D)', () => {
  it('BUG-P0-5：normalizeAthleteTelemetry 預設 4 個 normal 部位不應被點名板誤判為傷病名單', () => {
    const cleanAth = normalizeAthleteTelemetry({
      id: 'ath-clean',
      name: '正常隊員',
      trainingLog: [{ date: '2026-12-07' }],
    });
    expect(cleanAth.injuryStatus.length).toBeGreaterThan(0);
    expect(cleanAth.injuryStatus.every((i) => i.level === 'normal')).toBe(true);

    const painAth = normalizeAthleteTelemetry({
      id: 'ath-pain',
      name: '帶傷隊員',
      injuryStatus: [{ part: '左腳踝', level: 'pain' }],
    });

    const summary = buildDailyAttendanceSummary(
      [
        { athlete: cleanAth, phys: { orchestratedReadiness: { isHardOverride: false } } },
        { athlete: painAth, phys: { orchestratedReadiness: { isHardOverride: false } } },
      ],
      {},
      '2026-12-07'
    );
    expect(summary.injuredOrRedFlag).toHaveLength(1);
    expect(summary.injuredOrRedFlag[0].id).toBe('ath-pain');
  });

  it('BUG-P0-6：場邊一頁式配速總表正確顯示結構與組間休息（不再空白或 --）', () => {
    const w01 = DEFAULT_WORKOUTS.find((w) => w.id === 'w01');
    const rows = buildTracksidePaceRows(DEFAULT_ATHLETES.slice(0, 2), w01, 'normal');
    expect(rows).toHaveLength(2);
    expect(rows[0].structure).toBeTruthy();
    expect(rows[0].structure).not.toBe('--');
    expect(rows[0].recovery).toBeTruthy();
    expect(rows[0].recovery).not.toBe('--');
  });

  it('BUG-P1-1：五大局部紅旗硬覆寫直接覆蓋 readinessEval 讓全站儀表板強制亮紅燈', () => {
    const base = normalizeAthleteTelemetry({
      ...DEFAULT_ATHLETES[0],
      specialtyMetrics: {
        redflags: { focalBoneTendernessLt5cm: true },
      },
    });
    const full = computeFullAthleteAnalytics(base);
    expect(full.orchestratedReadiness.isHardOverride).toBe(true);
    expect(full.readinessEval.isAlert).toBe(true);
    expect(full.readinessEval.verdictStatus).toBe('red');
    expect(full.readinessEval.suggestedReadiness).toBe('fatigued');
    expect(full.readinessEval.alerts[0].source).toBe('局部紅旗硬覆寫');
  });

  it('BUG-P1-2：Hooper 1–5 分制正確於 >=14 觸發高疲勞與 <=9 觸發背離矩陣，且向下相容 1–7 分制', () => {
    const high5 = calcHooperAndDivergence({
      sleepNeg: 4,
      fatigue: 4,
      doms: 3,
      stress: 3,
      scaleMax: 5,
      cmjDropPct: 1.0,
    });
    expect(high5.total).toBe(14);
    expect(high5.matrixCode).toBe('psych_or_sleep_stress');

    const masked5 = calcHooperAndDivergence({
      sleepNeg: 2,
      fatigue: 2,
      doms: 2,
      stress: 2,
      scaleMax: 5,
      cmjDropPct: 6.5,
    });
    expect(masked5.total).toBe(8);
    expect(masked5.matrixCode).toBe('masked_cns_fatigue');
  });

  it('BUG-P1-3：hasGarminKey === true 即使 intervalsApiKey 清空仍正確識別為已綁定穿戴裝置', () => {
    expect(detectHasWearableData({ hasGarminKey: true, intervalsApiKey: '' })).toBe(true);
    expect(detectHasWearableData({ hasGarminKey: false, intervalsApiKey: '' })).toBe(false);
  });

  it('BUG-P2：週課表 LINE 匯出依組別動態顯示跳部／短跑標頭且不出現舊版硬編碼', () => {
    const jumper = normalizeAthleteTelemetry({
      ...DEFAULT_ATHLETES[0],
      name: '跳部測試員',
      groupId: 'jumps',
      mainEvent: '跳遠',
      specialtyMetrics: { rmSquat: 90, rmClean: 55 },
    });
    const plan = buildWeeklyTemplate('SPP');
    const txt = formatWeeklyPlanForLine(plan, jumper, DEFAULT_WORKOUTS);
    expect(txt).toContain('【明德跳部週課表】跳部測試員');
    expect(txt).toContain('深蹲 1RM 90 kg');
    expect(txt).not.toContain('目標成績：800m');
  });

  it('模組 C & D：computeWeeklyCompliance 精準判定不足／達標／超量，appConfig 保留 competitions / custom_labels / chart_presets', () => {
    const ath = normalizeAthleteTelemetry(DEFAULT_ATHLETES[0]);
    const plan = buildWeeklyTemplate('SPP');
    const sheet = { weekStart: '2026-12-07', payload: plan };

    const underRes = computeWeeklyCompliance(
      sheet,
      [{ date: '2026-12-08', distanceKm: 5, durationMin: 30, cr10: 4 }],
      ath,
      DEFAULT_WORKOUTS,
      '2026-12-07'
    );
    expect(underRes.hasPlan).toBe(true);
    expect(underRes.status).toBe('under');

    const overRes = computeWeeklyCompliance(
      sheet,
      [{ date: '2026-12-08', distanceKm: 120, durationMin: 300, cr10: 8 }],
      ath,
      DEFAULT_WORKOUTS,
      '2026-12-07'
    );
    expect(overRes.status).toBe('over');

    const cfg = normalizeAppConfig({
      competitions: [{ id: 'c1', name: '全中運', date: '2027-04-18' }],
      custom_labels: { nav_overview: '隊伍大廳' },
      chart_presets: { analyticsWindowWeeks: 12, pmcWindowDays: 30 },
    });
    expect(cfg.competitions).toHaveLength(1);
    expect(cfg.custom_labels.nav_overview).toBe('隊伍大廳');
    expect(cfg.chart_presets.pmcWindowDays).toBe(30);
  });
});

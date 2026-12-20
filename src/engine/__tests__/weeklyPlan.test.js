import { describe, expect, it } from 'vitest';
import { DEFAULT_ATHLETES } from '../../data/defaultAthletes';
import { DEFAULT_WORKOUTS } from '../../data/defaultWorkouts';
import {
  analyzeWeeklyPlan,
  buildWeeklyTemplate,
  makeTrainingBlock,
  normalizeWeeklyPlan,
  updateDaySessionCount,
} from '../../data/defaultWeeklyPlan';
import {
  computeWeeklyAnalytics,
  generateNextWeekGuidance,
} from '../analyticsEngine';
import { formatWeeklyPlanForLine } from '../../utils/clipboardFormatter';
import { validateBackupPayload } from '../../utils/storage';

const HUANG = DEFAULT_ATHLETES[0]; // 範例選手A (3000m 11:30.00, 國二男)
const YAN = DEFAULT_ATHLETES[4]; // 範例選手E (3000m 12:30.00, 國一女)

describe('週課表多區塊編排、訓練分析與文字匯出驗證', () => {
  it('明德國中選手具備個人最佳紀錄 (PB) 且週課表支援單次訓練多項內容（熱身、主課表、輔助等）', () => {
    expect(HUANG.personalBests.length).toBeGreaterThanOrEqual(2);
    const spp = buildWeeklyTemplate('spp_standard');
    expect(spp.days).toHaveLength(7);

    // 週二下午包含熱身 + 主課表 + 輔助訓練 + 緩和收操（4 項內容，不限於 3 種）
    const tuePm = spp.days[1].sessions[1];
    expect(tuePm.blocks.length).toBeGreaterThanOrEqual(4);

    // 可繼續動態新增第 5 項內容
    tuePm.blocks.push(
      makeTrainingBlock({
        category: 'custom',
        customCategoryLabel: '水療放鬆',
        mode: 'custom',
        customTitle: '冷水池恢復 10 分鐘',
        distanceM: 0,
        durationMin: 10,
      })
    );
    expect(tuePm.blocks.length).toBeGreaterThanOrEqual(5);
  });

  it('手動切換當日訓練次數（1練 -> 2練 -> 休息 -> 復原 2練）完整保留多區塊設定', () => {
    const blank = buildWeeklyTemplate('blank');
    let monday = blank.days[0];
    expect(monday.sessions[0].blocks).toHaveLength(3);
    monday.sessions[0].blocks[1].workoutId = 'w01';

    monday = updateDaySessionCount(monday, 2);
    expect(monday.sessionCount).toBe(2);
    expect(monday.sessions[0].blocks[1].workoutId).toBe('w01');

    monday = updateDaySessionCount(monday, 0);
    expect(monday.sessionCount).toBe(0);
    expect(monday.sessions).toHaveLength(0);

    monday = updateDaySessionCount(monday, 2);
    expect(monday.sessionCount).toBe(2);
    expect(monday.sessions[0].blocks[1].workoutId).toBe('w01');
  });

  it('向下相容舊版單一 workoutId 結構並支援連續高負荷提醒', () => {
    const legacyPlan = {
      title: '舊版課表',
      days: Array.from({ length: 7 }, (_, i) => ({
        dayKey: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'][i],
        sessionCount: i < 2 ? 1 : 0,
        sessions:
          i === 0
            ? [{ periodLabel: '下午', workoutId: 'w08' }]
            : i === 1
              ? [{ periodLabel: '下午', workoutId: 'w11' }]
              : [],
      })),
    };
    const normalized = normalizeWeeklyPlan(legacyPlan);
    expect(normalized.days[0].sessions[0].blocks[0].workoutId).toBe('w08');

    const stats = analyzeWeeklyPlan(normalized, DEFAULT_WORKOUTS);
    expect(stats.warnings.length).toBeGreaterThan(0);
    expect(stats.warnings[0]).toContain('建議間隔 48 小時，但週二');
  });

  it('訓練分析引擎正確計算總跑量、sRPE 負荷量、強度比重與下週調整依據', () => {
    const gpp = buildWeeklyTemplate('gpp_pyramidal');
    const spp = buildWeeklyTemplate('spp_standard');

    const gppHuang = computeWeeklyAnalytics(gpp, HUANG, DEFAULT_WORKOUTS);
    const sppHuang = computeWeeklyAnalytics(spp, HUANG, DEFAULT_WORKOUTS);
    const sppYan = computeWeeklyAnalytics(spp, YAN, DEFAULT_WORKOUTS);

    expect(sppHuang.totalDistKm).toBeGreaterThan(20);
    expect(sppHuang.totalLoadAu).toBeGreaterThan(500);
    // 相同時間制課表下，高 MAS 範例選手A 總跑量應高於國一新生範例選手E
    expect(sppHuang.totalDistKm).toBeGreaterThan(sppYan.totalDistKm);

    const sumPct = sppHuang.tidPct.low + sppHuang.tidPct.moderate + sppHuang.tidPct.high;
    expect(sumPct).toBeCloseTo(100, 0);

    const guidance = generateNextWeekGuidance(sppHuang, 'SPP', gppHuang);
    expect(guidance.length).toBeGreaterThan(0);
  });

  it('週課表純文字匯出採用專業簡潔用語（無 AI 叮嚀字眼）且精準帶入明德選手分段秒數', () => {
    const spp = buildWeeklyTemplate('spp_standard');
    const textHuang = formatWeeklyPlanForLine(spp, HUANG, DEFAULT_WORKOUTS);
    const textYan = formatWeeklyPlanForLine(spp, YAN, DEFAULT_WORKOUTS);

    expect(textHuang).toContain('【明德中長跑週課表】範例選手A');
    expect(textHuang).toContain('注意：');
    expect(textHuang).not.toContain('叮嚀');
    expect(textHuang).toContain('400m');

    expect(textYan).toContain('【明德中長跑週課表】範例選手E');
    expect(textYan).not.toContain('叮嚀');

    expect(
      validateBackupPayload({
        athletes: DEFAULT_ATHLETES,
        workouts: DEFAULT_WORKOUTS,
        weeklyPlan: spp,
      }).ok
    ).toBe(true);
  });
});

import { describe, expect, it } from 'vitest';
import { DEFAULT_ATHLETES } from '../../data/defaultAthletes';
import { ALL_DEFAULT_WORKOUTS } from '../../data/defaultWorkouts';
import { buildJumpWeeklyTemplate } from '../../data/jumpWeeklyTemplate';
import { computeWeeklyAnalytics, generateNextWeekGuidance } from '../analyticsEngine';

describe('Sprint 3：跳部與短跑組別視角分析引擎 (sRPE / High CNS / 7 大目標)', () => {
  it('1. 跳部週課表範本自動計算 sRPE 總負荷、High CNS 日數與 7 大跳部訓練目標佔比', () => {
    const jumper = {
      ...DEFAULT_ATHLETES[0],
      id: 'ath-jump-1',
      name: '跳部測試選手',
      groupId: 'jumps',
      mainEvent: '跳遠',
      specialtyMetrics: { rmClean: 70, rmSquat: 110, rmDeadlift: 130 },
    };

    const jumpPlan = buildJumpWeeklyTemplate();
    const analytics = computeWeeklyAnalytics(jumpPlan, jumper, ALL_DEFAULT_WORKOUTS);

    expect(analytics.groupId).toBe('jumps');
    expect(analytics.totalLoadAu).toBeGreaterThan(800);
    expect(analytics.highCnsDays).toBeGreaterThanOrEqual(2);
    expect(analytics.highCnsSessions).toBeGreaterThanOrEqual(2);
    expect(analytics.cnsLoadBreakdown.highCnsAu).toBeGreaterThan(0);

    // 確認 7 大跳部專項目標皆納入 systemStats 而不遺漏
    expect(analytics.systemStats.strength_power.loadAu).toBeGreaterThan(0);
    expect(analytics.systemStats.contrast_pap.loadAu).toBeGreaterThan(0);
    expect(analytics.systemStats.plyo_ankle.loadAu).toBeGreaterThan(0);
    expect(analytics.systemStats.jump_tech.loadAu).toBeGreaterThan(0);
    expect(analytics.systemStats.mobility_control.loadAu).toBeGreaterThan(0);
  });

  it('2. 跳部選手之量化調整依據針對 High CNS 與 sRPE 產出建議，不誤報「無跑量」', () => {
    const jumper = {
      ...DEFAULT_ATHLETES[0],
      groupId: 'jumps',
      mainEvent: '三級跳',
    };
    const jumpPlan = buildJumpWeeklyTemplate();
    const analytics = computeWeeklyAnalytics(jumpPlan, jumper, ALL_DEFAULT_WORKOUTS);
    const guidance = generateNextWeekGuidance(analytics, 'SPP', null);

    expect(guidance.length).toBeGreaterThan(0);
    expect(guidance.some((g) => g.title.includes('尚無有效跑量'))).toBe(false);
    expect(guidance.some((g) => g.category.includes('High CNS') || g.category.includes('爆發力'))).toBe(true);
  });
});

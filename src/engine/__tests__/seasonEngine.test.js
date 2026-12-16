import { describe, expect, it } from 'vitest';
import {
  buildSeasonMacrocycle,
  buildTeamPbWall,
  computeRaceDayTimeline,
  DEFAULT_QUALIFYING_STANDARDS,
  evaluateAthleteResults,
  evaluateQualifyingGap,
  formatAthleticMark,
  getCurrentWeekMacroPhase,
  isFieldDistanceEvent,
  isWindAffectedEvent,
  parseAthleticMark,
} from '../seasonEngine';

describe('v3.3 賽季大週期、比賽日檢錄熱身倒推與官方賽事成績庫引擎 (Modules 5–7)', () => {
  it('模組 5：自動依目標賽事日期推算 GPP / SPP / 賽前 2 週減量 與 16 週甘特圖', () => {
    const comps = [{ id: 'comp-1', name: '全中運田徑錦標賽', date: '2026-04-20' }];

    // 比賽前 2 週：還在比賽期，尚未減量
    expect(getCurrentWeekMacroPhase('2026-04-06', comps).code).toBe('COMP');

    // 比賽前一週：開始減量
    const t2 = getCurrentWeekMacroPhase('2026-04-13', comps);
    expect(t2.code).toBe('TAPER_2');
    expect(t2.isTaperWindow).toBe(true);
    expect(t2.volumePct).toContain('70%');
    expect(t2.taperDirective).toContain('小量大強度');

    // 比賽週
    const t1 = getCurrentWeekMacroPhase('2026-04-20', comps);
    expect(t1.code).toBe('TAPER_1');
    expect(t1.isTaperWindow).toBe(true);
    expect(t1.volumePct).toContain('45%');

    // 賽前 8 週 (56 天)：應判定為 SPP 專項準備期
    const spp = getCurrentWeekMacroPhase('2026-02-23', comps);
    expect(spp.code).toBe('SPP');
    expect(spp.isTaperWindow).toBe(false);

    // 賽前 14 週 (98 天)：應判定為 GPP 一般準備期
    const gpp = getCurrentWeekMacroPhase('2026-01-12', comps);
    expect(gpp.code).toBe('GPP');

    // 16 週甘特時間軸應完整回傳 16 格且標記 active 週次
    const gantt = buildSeasonMacrocycle('2026-04-06', comps, 16);
    expect(gantt.weeks).toHaveLength(16);
    expect(gantt.weeks.some((w) => w.isCurrentActive)).toBe(true);
    expect(gantt.weeks.some((w) => w.phaseCode === 'TAPER_1')).toBe(true);
  });

  it('模組 6：比賽日模式依起跑時間與檢錄提前量精確倒推 6 階段熱身時間軸與專項賽中提示', () => {
    const plan = computeRaceDayTimeline({
      raceTime: '14:30',
      callRoomLeadMin: 20,
      groupId: 'sprint',
      eventName: '100m',
    });

    expect(plan.raceTime).toBe('14:30');
    expect(plan.callRoomClock).toBe('14:10');
    expect(plan.nodes).toHaveLength(6);

    // 驗證各關鍵節點精確時間
    expect(plan.nodes[0].clock).toBe('13:20'); // T-70 進場喚醒
    expect(plan.nodes[3].clock).toBe('14:10'); // T-20 檢錄處報到
    expect(plan.nodes[3].critical).toBe(true);
    expect(plan.nodes[5].clock).toBe('14:30'); // T-0 鳴槍起賽
    expect(plan.nodes[5].critical).toBe(true);

    // 驗證短跑 3 條賽中提示
    expect(plan.coachCues).toHaveLength(3);
    expect(plan.coachCues.join(' ')).toContain('起跑');

    // 跳部專項檢核助跑步點提示
    const jumpPlan = computeRaceDayTimeline({
      raceTime: '09:00',
      callRoomLeadMin: 30,
      groupId: 'jumps',
      eventName: '跳遠',
      hasTechMarks: true,
    });
    expect(jumpPlan.callRoomClock).toBe('08:30');
    expect(jumpPlan.nodes[2].detail).toContain('步點');
  });

  it('模組 7：田徑秒數／分秒／田賽公尺解析、風速合法性 (+2.0 m/s)、PB/SB 自動判定與達標差距計算', () => {
    expect(isFieldDistanceEvent('跳遠')).toBe(true);
    expect(isFieldDistanceEvent('跳高')).toBe(true);
    expect(isFieldDistanceEvent('100m')).toBe(false);

    expect(isWindAffectedEvent('100m')).toBe(true);
    expect(isWindAffectedEvent('110mH')).toBe(true);
    expect(isWindAffectedEvent('跳遠')).toBe(true);
    expect(isWindAffectedEvent('400m')).toBe(false);
    expect(isWindAffectedEvent('1500m')).toBe(false);

    expect(parseAthleticMark('11.42', '100m')).toBeCloseTo(11.42, 2);
    expect(parseAthleticMark('4:15.30', '1500m')).toBeCloseTo(255.3, 2);
    expect(parseAthleticMark('6.18m', '跳遠')).toBeCloseTo(6.18, 2);
    expect(formatAthleticMark(255.3, '1500m')).toBe('4:15.30');

    // 超風速 (+2.4 m/s) 不得列為合法風速 PB，合法風速 (+1.5 m/s) 應標記為 PB 與 SB
    const rawResults = [
      { id: 'r1', athleteId: 'a1', event: '100m', mark: '11.30', wind: '+2.4', date: '2026-03-10', meetName: '春季盃' },
      { id: 'r2', athleteId: 'a1', event: '100m', mark: '11.59', wind: '+1.5', date: '2026-04-02', meetName: '青年盃' },
      { id: 'r3', athleteId: 'a1', event: '100m', mark: '11.72', wind: '-0.4', date: '2025-11-15', meetName: '秋季盃' },
    ];
    const evaluated = evaluateAthleteResults(rawResults, { id: 'a1' }, '2026');
    const r1 = evaluated.records.find((r) => r.id === 'r1');
    const r2 = evaluated.records.find((r) => r.id === 'r2');
    expect(r1.isWindLegal).toBe(false);
    expect(r1.isPb).toBe(false);
    expect(r2.isWindLegal).toBe(true);
    expect(r2.isPb).toBe(true);
    expect(r2.isSb).toBe(true);

    // 達標門檻差距：國男 100m 全中運標準 11.45，選手合法最佳 11.59 -> 還差 0.14 秒
    const sprintAth = {
      id: 'a1',
      name: '測試短跑生',
      sex: 'male',
      grade: '國三',
      groupId: 'sprint',
      mainEvent: '100m',
      personalBests: [{ event: '100m', mark: '11.59' }],
    };
    const sprintGap = evaluateQualifyingGap({
      athlete: sprintAth,
      event: '100m',
      results: rawResults,
      standards: DEFAULT_QUALIFYING_STANDARDS,
    });
    expect(sprintGap.hasStandard).toBe(true);
    expect(sprintGap.qualified).toBe(false);
    expect(sprintGap.gapText).toContain('0.14 秒');

    // 田賽達標差距：國男跳遠全中運標準 6.35m，選手最佳 6.23m -> 還差 12 cm
    const jumpAth = {
      id: 'a2',
      name: '測試跳遠生',
      sex: 'male',
      grade: '國三',
      groupId: 'jumps',
      mainEvent: '跳遠',
      personalBests: [{ event: '跳遠', mark: '6.23' }],
    };
    const jumpGap = evaluateQualifyingGap({
      athlete: jumpAth,
      event: '跳遠',
      results: [],
      standards: DEFAULT_QUALIFYING_STANDARDS,
    });
    expect(jumpGap.hasStandard).toBe(true);
    expect(jumpGap.qualified).toBe(false);
    expect(jumpGap.gapText).toContain('12 cm');

    // 隊內 PB 牆彙整排行
    const wall = buildTeamPbWall([sprintAth, jumpAth], rawResults, DEFAULT_QUALIFYING_STANDARDS);
    expect(wall.length).toBeGreaterThanOrEqual(2);
    expect(wall.some((b) => b.event === '100m')).toBe(true);
    expect(wall.some((b) => b.event === '跳遠')).toBe(true);
  });
});

import { describe, expect, it } from 'vitest';
import { recalculatePmcSeries } from '../../../netlify/functions/recalc-pmc.mjs';
import { painLogsToTissueSites, planTissueAdjustments } from '../core/tissueRules';
import { buildAthleteCheckinMutation } from '../../features/checkin/checkinPayloadBuilder';
import { isAthleteOnLeave } from '../../features/calendar/leaveModel';
import { resolveConsentTemplate } from '../../constants/legalTexts';

describe('P0/P1 臨床風控、PMC 休養衰減、Garmin 合併、請假審核與同意書模板回歸測試', () => {
  it('1. recalculatePmcSeries 預設初始值為 0、補齊 14 天休養衰減且同日多筆不重算成兩天', () => {
    // 預設初值為 0（不再寫死 55）
    const emptyRes = recalculatePmcSeries([]);
    expect(emptyRes.latest.ctl).toBe(0);
    expect(emptyRes.latest.atl).toBe(0);

    // 14 天休養後 ATL 應衰減至約 e^(-14/7) ≈ 13.5%
    const rested = recalculatePmcSeries(
      [{ log_date: '2026-12-01', duration_min: 60, cr10: 8 }],
      { initialCtl: 60, initialAtl: 80, asOfDate: '2026-12-15' }
    );
    expect(rested.latest.atl).toBeLessThan(15);

    // 同日兩練（晨操 + 下午）應先合併為同一天總負荷，再只做一次指數更新
    const twoInOneDay = recalculatePmcSeries(
      [
        { log_date: '2026-12-01', duration_min: 30, cr10: 6 },
        { log_date: '2026-12-01', duration_min: 30, cr10: 6 },
      ],
      { initialCtl: 0, initialAtl: 0 }
    );
    const singleCombined = recalculatePmcSeries(
      [{ log_date: '2026-12-01', duration_min: 60, cr10: 6 }],
      { initialCtl: 0, initialAtl: 0 }
    );
    expect(twoInOneDay.latest.ctl).toBe(singleCombined.latest.ctl);
    expect(twoInOneDay.latest.atl).toBe(singleCombined.latest.atl);
  });

  it('2. athlete_pain_logs 經 painLogsToTissueSites 接入 planTissueAdjustments 即時觸發保護', () => {
    const sprintWorkout = { name: '最高速度 6×40m', goal: 'speed', fatigueRisk: 'high_cns' };
    // 小腿前側（脛骨，骨骼壓力部位）即使 2 分也要停跑跳改替代課表
    const shinSites = painLogsToTissueSites([
      { siteCode: 'shin_front', siteLabel: '小腿前側（脛骨）', nrs: 2 },
    ]);
    const shinPlan = planTissueAdjustments(sprintWorkout, { painSites: shinSites });
    expect(shinPlan.hasAdjustment).toBe(true);
    expect(shinPlan.workoutBlocked).toBe(true);
    expect(shinPlan.substitute).toBeTruthy();

    // 腿後肌 3 分緊繃 -> 限速 85% MSS
    const hamSites = painLogsToTissueSites([
      { siteCode: 'hamstring', siteLabel: '大腿後側（膕繩肌）', nrs: 3 },
    ]);
    const hamPlan = planTissueAdjustments(sprintWorkout, { painSites: hamSites });
    expect(hamPlan.hasAdjustment).toBe(true);
    expect(hamPlan.speedCapPctMss).toBe(85);
  });

  it('3. Garmin 同日紀錄與手動體感合併為單筆，不重複疊加負荷與距離', () => {
    const athlete = {
      id: 'ath-g1',
      name: '測試選手',
      sex: 'male',
      age: 15,
      trainingLog: [
        {
          id: 'garmin-1',
          externalId: 'icu-101',
          date: '2026-12-20',
          source: 'Garmin',
          durationMin: 50,
          distanceKm: 8.5,
          avgHr: 162,
          trimp: 88,
        },
      ],
    };
    const res = buildAthleteCheckinMutation(athlete, {
      date: '2026-12-20',
      durationMin: 50,
      cr10: 7,
      hooperSleep: 2,
      hooperFatigue: 2,
      doms: 2,
      hooperStress: 2,
      mergeGarminLogId: 'garmin-1',
    });
    const todayLogs = res.updated.trainingLog.filter((l) => l.date === '2026-12-20');
    expect(todayLogs).toHaveLength(1);
    expect(todayLogs[0].avgHr).toBe(162);
    expect(todayLogs[0].distanceKm).toBe(8.5);
    expect(todayLogs[0].cr10).toBe(7);
  });

  it('4. 學生請假 pending 狀態在教練核准前不自動豁免出勤，核准後才生效', () => {
    const pendingLeave = {
      id: 'lv-1',
      athleteId: 'ath-1',
      leaveType: 'personal',
      startDate: '2026-12-20',
      endDate: '2026-12-20',
      status: 'pending',
    };
    expect(isAthleteOnLeave([pendingLeave], 'ath-1', '2026-12-20')).toBeNull();
    expect(isAthleteOnLeave([{ ...pendingLeave, status: 'approved' }], 'ath-1', '2026-12-20')).not.toBeNull();
  });

  it('5. resolveConsentTemplate 支援教練自訂同意書文案與預設回退', () => {
    const def = resolveConsentTemplate(null);
    expect(def.items.length).toBeGreaterThanOrEqual(4);
    const custom = resolveConsentTemplate({
      consent_template: {
        title: '明德田徑隊 116 學年同意書',
        version: '2027.01-v2',
        items: ['條款一', '條款二'],
      },
    });
    expect(custom.title).toBe('明德田徑隊 116 學年同意書');
    expect(custom.version).toBe('2027.01-v2');
    expect(custom.items).toEqual(['條款一', '條款二']);
  });
});

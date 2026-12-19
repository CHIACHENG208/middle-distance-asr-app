import { describe, expect, it } from 'vitest';
import { buildAthleteCheckinMutation } from '../checkinPayloadBuilder';
import { rowsFromAthletes } from '../../team-bests/teamBestsModel';
import { todayTaipei } from '../../../utils/taipeiDate';

describe('v6.0 每日一次回報（同日覆寫不重複計分）與隊內實名制', () => {
  it('同一選手同一天送出第二次回報時，覆寫同一筆 daily-* 紀錄，不重複疊加訓練日誌與負荷', () => {
    const today = todayTaipei();
    const baseAth = { id: 'ath-101', name: '陳大明', age: 14, sex: 'male', trainingLog: [] };

    const first = buildAthleteCheckinMutation(baseAth, {
      date: today,
      durationMin: 60,
      cr10: 5,
      doms: 2,
      hooperSleep: 2,
      hooperFatigue: 2,
      hooperStress: 2,
      hasPain: false,
      redflags: {},
    });

    expect(first.updated.trainingLog).toHaveLength(1);
    expect(first.newLog.externalId).toBe(`daily-ath-101-${today}`);
    expect(first.updated.trainingLog[0].srpeLoad).toBe(300);

    // 晚上回家補改為 75 分鐘、RPE 7
    const second = buildAthleteCheckinMutation(first.updated, {
      date: today,
      durationMin: 75,
      cr10: 7,
      doms: 3,
      hooperSleep: 2,
      hooperFatigue: 3,
      hooperStress: 2,
      hasPain: false,
      redflags: {},
    });

    expect(second.updated.trainingLog).toHaveLength(1);
    expect(second.updated.trainingLog[0].durationMin).toBe(75);
    expect(second.updated.trainingLog[0].srpeLoad).toBe(525);
  });

  it('隊內全隊榜（登入後）顯示真實姓名而非遮罩符號', () => {
    const rows = rowsFromAthletes(
      [
        {
          id: 'ath-1',
          name: '林小美',
          sex: 'female',
          grade: '國二',
          groupId: 'sprint',
          personalBests: [{ event: '100m', mark: '12.88' }],
        },
      ],
      'ath-1'
    );
    expect(rows[0].maskedName).toBe('林小美');
    expect(rows[0].isMe).toBe(true);
  });
});

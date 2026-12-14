import { describe, it, expect } from 'vitest';
import {
  needsAttention,
  attentionReason,
  summarizeRoster,
  buildRosterRows,
  filterRows,
  hasCheckedInToday,
} from '../rosterModel';

const mk = (id, seat, groupId, readiness, o = {}) => ({
  athlete: {
    id,
    name: id,
    classSeat: seat,
    groupId,
    grade: o.grade || '國一',
    mainEvent: '1500m',
    trainingLog: o.log || [],
    specialtyMetrics: {},
  },
  mas: { mas: 4, asr: 6 },
  phys: {
    readinessEval: {
      readinessScore: readiness,
      hasRed: !!o.red,
      isHardOverride: !!o.hardOverride,
      isAlert: !!o.alert,
      suggestedReadiness: o.fatigued ? 'fatigued' : 'normal',
      verdictStatus: 'normal',
    },
    pmc: { acwr: 1.0, ctl: 30, atl: 30, tsb: 0 },
  },
});

const today = '2026-12-14';
const snaps = [
  mk('A', '01', 'distance', 80),
  mk('B', '02', 'distance', 55, { red: true, hardOverride: true }),
  mk('C', '03', 'sprint', 62, { fatigued: true, grade: '國二' }),
  mk('D', '10', 'distance', 90, { log: [{ date: today, source: 'Manual' }] }),
  mk('E', '04', 'jumps', 70, { log: [{ date: today, source: 'Garmin' }] }),
];
const rows = buildRosterRows(snaps, {
  today,
  weekStart: today,
  workouts: [],
  getSheet: () => null,
  competitionResults: [],
  standards: {},
});

describe('需要留意的定義', () => {
  it('紅旗 → 局部不適紅旗；疲勞 → 準備度偏低；正常 → 不需留意', () => {
    expect(needsAttention(snaps[1])).toBe(true);
    expect(attentionReason(snaps[1])).toBe('身體不適提醒');
    expect(attentionReason(snaps[2])).toBe('疲勞偏高');
    expect(needsAttention(snaps[0])).toBe(false);
  });
});

describe('KPI 與名單一致', () => {
  it('KPI 留意人數 = 名單留意人數', () => {
    const sum = summarizeRoster(snaps, today);
    expect(sum.alertCount).toBe(rows.filter((r) => r.attention).length);
    expect(sum.alertCount).toBe(2);
  });
  it('今日已回報只算手動回報（Garmin 不算）', () => {
    expect(summarizeRoster(snaps, today).checkedInCount).toBe(1);
    expect(hasCheckedInToday(snaps[4].athlete, today)).toBe(false);
  });
  it('只看留意時人數與 KPI 相同', () => {
    expect(filterRows(rows, { alertOnly: true })).toHaveLength(summarizeRoster(snaps, today).alertCount);
  });
});

describe('名單排序與篩選', () => {
  it('需要留意的排在最前面', () => {
    expect(rows[0].attention).toBe(true);
    expect(rows[1].attention).toBe(true);
    expect(rows[2].attention).toBe(false);
  });
  it('年級篩選', () => {
    expect(filterRows(rows, { gradeFilter: '國二' }).map((r) => r.athlete.id)).toEqual(['C']);
  });
  it('不加篩選時所有人都在', () => {
    expect(filterRows(rows, {})).toHaveLength(5);
  });
});

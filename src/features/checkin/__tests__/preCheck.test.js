import { describe, expect, it } from 'vitest';
import { createDraft, validateDraft, validatePreCheck, withPreAnswers } from '../checkinModel';
import { applyCheckToAthlete, attachDailyChecks, buildPreCheckRow, mergeDailyCheck, toDbFields } from '../dailyChecks';
import { buildAthleteCheckinMutation } from '../checkinPayloadBuilder';
import { mergePendingCheckinsIntoAthletes } from '../../../utils/offlineQueue';
import { addDaysToDateKey, todayTaipei } from '../../../utils/taipeiDate';

const today = todayTaipei();
const triage = { hooperTotal: 10, triageLevel: 'green' };
const preRow = (over = {}) =>
  buildPreCheckRow({ date: today, hooper: { sleep: 3, fatigue: 4, doms: 2, stress: 1 }, sleepHours: '7', hasPain: false, redflags: {}, ...over }, triage);
const post = (over = {}) =>
  toDbFields({ hooperRaw: { timing: 'post', sleep: 5, fatigue: 5, doms: 5, stress: 5, hasPain: false }, hooperTotal: 20, redflags: {}, ...over });
const pre = (over) => toDbFields(preRow(over));

describe('練前問卷：必填', () => {
  it('不問訓練時間與強度，但四題與疼痛題都要答', () => {
    const draft = createDraft({ athlete: {}, today });
    expect(Object.keys(validatePreCheck(draft)).sort()).toEqual(
      ['hasPain', 'hooper.doms', 'hooper.fatigue', 'hooper.sleep', 'hooper.stress'].sort()
    );
    expect(validateDraft(draft)).toHaveProperty('durationMin');
  });
});

describe('練前與練後同一天只有一列', () => {
  it('不論誰先送到，四題都保留練前的答案', () => {
    for (const merged of [mergeDailyCheck(pre(), post()), mergeDailyCheck(post(), pre())]) {
      expect(merged.hooper_raw).toMatchObject({ timing: 'pre', fatigue: 4, sleepHours: 7 });
      expect(merged.hooper_total).toBe(10);
    }
  });

  it('任一次勾選的警訊都不會被另一次蓋掉', () => {
    const flagged = pre({ hasPain: true, redflags: { nightPain: true } });
    for (const merged of [mergeDailyCheck(flagged, post()), mergeDailyCheck(post(), flagged)]) {
      expect(merged.redflags.nightPain).toBe(true);
      expect(merged.hooper_raw.hasPain).toBe(true);
    }
    const twice = mergeDailyCheck(mergeDailyCheck(flagged, post()), post());
    expect(twice.redflags.nightPain).toBe(true);
    expect(twice.hooper_raw.fatigue).toBe(4);
  });

  it('還沒練就重填，視為更正', () => {
    const merged = mergeDailyCheck(pre({ hasPain: true, redflags: { nightPain: true } }), pre());
    expect(merged.redflags).toEqual({});
  });

  it('舊資料沒有標時間，一律當作練後', () => {
    const [a] = attachDailyChecks([{ id: 'a' }], [{ athlete_id: 'a', log_date: today, hooper_raw: { fatigue: 2 } }]);
    expect(a.todayCheck.timing).toBe('post');
  });
});

describe('接到其他流程', () => {
  it('練後回報沿用練前四題；改填其他日期就不沿用', () => {
    const athlete = applyCheckToAthlete({ id: 'a' }, preRow());
    const draft = createDraft({ athlete, today });
    expect(withPreAnswers(draft, athlete.todayCheck).hooper).toEqual({ sleep: 3, fatigue: 4, doms: 2, stress: 1 });
    const other = { ...draft, date: addDaysToDateKey(today, -1) };
    expect(withPreAnswers(other, athlete.todayCheck)).toBe(other);
  });

  it('送出練後回報後，本機仍保留練前答案與警訊', () => {
    const athlete = applyCheckToAthlete({ id: 'a', trainingLog: [] }, preRow({ hasPain: true, redflags: { nightPain: true } }));
    const payload = { date: today, durationMin: 60, cr10: 6, doms: 2, hooperSleep: 3, hooperFatigue: 4, hooperStress: 1, redflags: {}, hasPain: false };
    const { updated } = buildAthleteCheckinMutation(athlete, payload);
    expect(updated.todayCheck).toMatchObject({ timing: 'pre', fatigue: 4, hasPain: true });
    expect(updated.redflags.nightPain).toBe(true);
  });

  it('補登昨天的訓練不會蓋掉今天的檢核', () => {
    const athlete = applyCheckToAthlete({ id: 'a', trainingLog: [] }, preRow());
    const payload = { date: addDaysToDateKey(today, -1), durationMin: 60, cr10: 6, doms: 5, hooperSleep: 5, hooperFatigue: 5, hooperStress: 5, redflags: {}, hasPain: false };
    expect(buildAthleteCheckinMutation(athlete, payload).updated.todayCheck.fatigue).toBe(4);
  });

  it('離線暫存的練前問卷，重新整理後仍在', () => {
    const queue = [{ type: 'precheck', athleteId: 'a', row: preRow() }];
    const [a] = mergePendingCheckinsIntoAthletes([{ id: 'a', todayCheck: null }], queue);
    expect(a.todayCheck).toMatchObject({ timing: 'pre', fatigue: 4 });
  });

  it('只把練前問卷列入個人平常值，警訊超過 7 天不再保留', () => {
    const rows = [
      { athlete_id: 'a', log_date: addDaysToDateKey(today, -3), ...pre() },
      { athlete_id: 'a', log_date: addDaysToDateKey(today, -2), ...post() },
      { athlete_id: 'b', log_date: addDaysToDateKey(today, -8), ...pre({ hasPain: true, redflags: { nightPain: true } }) },
    ];
    const [a, b] = attachDailyChecks([{ id: 'a' }, { id: 'b' }], rows);
    expect(a.preChecks).toHaveLength(1);
    expect(b.redflags).toBeUndefined();
  });
});

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEFAULT_ATHLETES } from '../../../data/defaultAthletes';
import { buildStatusInput } from '../../../engine/core/statusScoreInput';
import { todayTaipei } from '../../../utils/taipeiDate';
import { buildAthleteCheckinMutation } from '../checkinPayloadBuilder';
import { computeCheckinTriage, hooperTotalOrNull, isHooperComplete } from '../checkinTriage';
import { applyCheckToAthlete, buildPreCheckRow, mergeDailyCheck, toDbFields } from '../dailyChecks';
import { EMPTY_PRE_CHECK, preCheckDraft, preCheckMissing } from '../preCheckForm';

const today = todayTaipei();
const mine = { sleep: 1, fatigue: 3, doms: 4, stress: 5 };
const form = (over = {}) => ({ ...EMPTY_PRE_CHECK, ...over });

describe('練前快填：四題都自己答', () => {
  it('三個按鈕都不先選好，一題沒答就不能送出', () => {
    expect(EMPTY_PRE_CHECK).toEqual({ hooper: {}, hasPain: null, siteCode: '', painNrs: null });
    expect(preCheckMissing('ok', form())).toBe(4);
    expect(preCheckMissing('tired', form())).toBe(5); // 四題＋有沒有哪裡痛
    expect(preCheckMissing('pain', form())).toBe(6); // 四題＋哪裡痛＋多痛
    for (const k of Object.keys(mine)) expect(preCheckMissing('ok', form({ hooper: { ...mine, [k]: undefined } })), k).toBe(1);
    expect(preCheckMissing('ok', form({ hooper: mine }))).toBe(0);
    expect(preCheckMissing('tired', form({ hooper: mine, hasPain: false }))).toBe(0);
    expect(preCheckMissing('tired', form({ hooper: mine, hasPain: true }))).toBe(2);
    expect(preCheckMissing('pain', form({ hooper: mine, siteCode: 'calf', painNrs: 3 }))).toBe(0);
  });
  it('存進去的數字和選手按的一樣，三個按鈕都不改', () => {
    for (const [mode, over] of [['ok', {}], ['tired', { hasPain: false }], ['pain', { siteCode: 'calf', painNrs: 5 }]]) {
      const draft = preCheckDraft(mode, form({ hooper: mine, ...over }), today);
      const row = buildPreCheckRow(draft, computeCheckinTriage({ hooper: draft.hooper }));
      expect(row.hooperRaw).toMatchObject({ timing: 'pre', ...mine });
      expect(row.hooperTotal).toBe(13);
      expect(draft.hasPain).toBe(mode === 'pain');
    }
  });
  it('切換過按鈕，最後按「可以練」就不會帶到剛才的痛', () => {
    const draft = preCheckDraft('ok', form({ hooper: mine, hasPain: true, siteCode: 'shin_front', painNrs: 7 }), today);
    expect(draft).toMatchObject({ hasPain: false, redflags: {} });
  });
  it('骨頭附近或很痛，仍然先停', () => {
    expect(preCheckDraft('pain', form({ hooper: mine, siteCode: 'shin_front', painNrs: 2 }), today).redflags).toEqual({ focalBoneTendernessLt5cm: true });
    expect(preCheckDraft('tired', form({ hooper: mine, hasPain: true, siteCode: 'hamstring', painNrs: 7 }), today).redflags).toEqual({ hamstringAcutePull: true });
    expect(preCheckDraft('pain', form({ hooper: mine, siteCode: 'calf', painNrs: 3 }), today).redflags).toEqual({});
  });
});

describe('教練代填：四題留空', () => {
  const proxy = { date: today, title: '教練代填：有點累', byCoach: true, durationMin: 60, cr10: 6, doms: null, hooperSleep: null, hooperFatigue: null, hooperStress: null, hasPain: false, redflags: {}, painEntries: [] };
  const base = { ...DEFAULT_ATHLETES[0], trainingLog: [], todayCheck: null, hooper: {} };
  it('null、0、空字串都不算有填，也不會出現 0 分的總分', () => {
    for (const v of [null, 0, '', undefined]) {
      const h = { sleep: v, fatigue: v, doms: v, stress: v };
      expect(isHooperComplete(h)).toBe(false);
      expect(hooperTotalOrNull(h)).toBe(null);
    }
    expect(hooperTotalOrNull(mine)).toBe(13);
  });
  it('資料裡四題是空的，只留時間、強度和看到的樣子', () => {
    const { newLog, redflagPayload, updated } = buildAthleteCheckinMutation(base, proxy);
    expect(newLog).toMatchObject({ durationMin: 60, cr10: 6, note: '教練代填：有點累', doms: null });
    expect([newLog.hooperSleep, newLog.hooperFatigue, newLog.hooperStress]).toEqual([undefined, undefined, undefined]);
    expect(redflagPayload.hooperTotal).toBe(null);
    expect(JSON.parse(JSON.stringify(redflagPayload.hooperRaw))).toEqual({ timing: 'post', hasPain: false });
    expect(updated.todayCheck).toMatchObject({ timing: 'post', sleep: null, fatigue: null, doms: null, stress: null });
    expect(buildStatusInput({ athlete: updated, today })).toMatchObject({ missing: '只有練後回報，不能用來決定今天的課表', input: { pre: { isToday: false } } });
  });
  it('選手自己答過的四題，不會被代填的空白蓋掉', () => {
    const pre = applyCheckToAthlete(base, buildPreCheckRow(preCheckDraft('ok', form({ hooper: mine }), today), computeCheckinTriage({ hooper: mine })));
    expect(buildAthleteCheckinMutation(pre, proxy).updated.todayCheck).toMatchObject({ timing: 'pre', ...mine });

    const post = buildAthleteCheckinMutation(base, { ...proxy, byCoach: undefined, title: '6×200m', doms: 4, hooperSleep: 1, hooperFatigue: 3, hooperStress: 5 }).updated;
    const again = buildAthleteCheckinMutation(post, proxy);
    expect(again.updated.todayCheck).toMatchObject({ timing: 'post', ...mine });
    expect(again.newLog).toMatchObject({ hooperSleep: 1, hooperFatigue: 3, doms: 4, hooperStress: 5 });
  });
  it('雲端合併也一樣：空的不蓋掉有填的，有填的照樣更正', () => {
    const own = toDbFields({ hooperRaw: { timing: 'post', ...mine, hasPain: false }, hooperTotal: 13 });
    const blank = toDbFields({ hooperRaw: { timing: 'post', hasPain: false } });
    expect(mergeDailyCheck(own, blank)).toMatchObject({ hooper_total: 13, hooper_raw: mine });
    expect(mergeDailyCheck(blank, own)).toBe(own);
    const fixed = toDbFields({ hooperRaw: { timing: 'post', ...mine, sleep: 2, hasPain: false }, hooperTotal: 14 });
    expect(mergeDailyCheck(own, fixed)).toBe(fixed);
  });
  it('代填的程式裡不再有預先寫好的四題', () => {
    for (const f of ['src/components/coach/CoachQuickCheckinModal.jsx', 'src/components/athlete/PreCheckCard.jsx']) expect(readFileSync(f, 'utf8')).not.toMatch(/sleep: \d|fatigue: \d|doms: \d|stress: \d/);
  });
});

it('練後才答的四題，不會變成當天的練前狀態分', () => {
  const post = applyCheckToAthlete({ ...DEFAULT_ATHLETES[0], trainingLog: [], todayCheck: null }, { logDate: today, hooperRaw: { timing: 'post', ...mine, hasPain: false }, hooperTotal: 13, redflags: {} });
  const { missing, input } = buildStatusInput({ athlete: post, today });
  expect(missing).toBe('只有練後回報，不能用來決定今天的課表');
  expect(input.pre).toEqual({ isToday: false });
});

import { describe, expect, it } from 'vitest';
import { isReportedLog } from '../../checkin/reportedLog';
import { reportedAthleteIds } from '../../../../netlify/functions/_lib/webPushHelper.mjs';
import { buildTrackingRows, clockText, sortRows, summarize, timeLines } from '../trackingModel';

const D = '2026-12-24';
const at = (h) => `${D}T${h}:00.000Z`;
const ath = (id, more = {}) => ({ id, name: id, hasPin: true, trainingLog: [], ...more });
const checkin = (athleteId, more = {}) => ({ athleteId, date: D, preAt: null, postAt: null, lastAt: null, note: '', noteAt: null, ...more });

describe('算不算回報過', () => {
  const logs = [
    [{ source: 'Manual', cr10: 5 }, true],
    [{ source: 'Garmin', cr10: null }, false],
    [{ source: 'Garmin', cr10: 0 }, true],
    [{ source: '手動登錄', cr10: 6 }, false],
  ];
  it('只有手錶不算，補了感覺才算；前後端同一條規則', () => {
    for (const [log, want] of logs) {
      expect(isReportedLog(log)).toBe(want);
      expect(reportedAthleteIds([{ athlete_id: 'x', ...log }]).has('x')).toBe(want);
    }
    expect(isReportedLog(null)).toBe(false);
  });
});

describe('時間', () => {
  it('換成台北時間，隔天才填的帶日期', () => {
    expect(clockText(at('10:05'), D)).toBe('18:05');
    expect(clockText(at('23:10'), D)).toBe('12/25 07:10');
    expect(clockText(null, D)).toBe('');
  });
  it('舊紀錄沒有時間就說沒有；代填、改過、離線都寫明', () => {
    expect(timeLines({ checkin: null, log: { cr10: 5 }, date: D })).toEqual(['練後有填，當時還沒記時間']);
    expect(timeLines({ checkin: checkin('a', { postAt: at('10:00'), lastAt: at('11:00'), filledBy: 'coach', offline: true }), log: null, date: D }))
      .toEqual(['練後 18:00，教練代填，19:00 改過', '有一次是沒網路時填的，用手機的時間']);
  });
});

describe('全隊名單', () => {
  const athletes = [ath('done'), ath('pre'), ath('missing'), ath('leave'), ath('noPin', { hasPin: false }), ath('noConsent'), ath('old', { trainingLog: [{ date: D, source: 'Garmin', cr10: 4 }] }), ath('watch', { trainingLog: [{ date: D, source: 'Garmin', cr10: null }] })];
  const base = {
    athletes, date: D,
    checkins: [checkin('done', { postAt: at('10:00'), note: '後段腳很重', noteAt: at('10:00') }), checkin('pre', { preAt: at('08:00') })],
    leaves: [{ athleteId: 'leave', startDate: D, endDate: D, status: 'approved' }],
    consents: new Set(athletes.map((a) => a.id).filter((x) => x !== 'noConsent')),
  };
  const statusOf = (rows) => Object.fromEntries(rows.map((r) => [r.athlete.id, r.today.status]));

  it('沒填的原因分清楚', () => {
    const rows = buildTrackingRows(base);
    expect(statusOf(rows)).toEqual({ done: 'done', pre: 'pre', missing: 'missing', leave: 'leave', noPin: 'noPin', noConsent: 'noConsent', old: 'done', watch: 'missing' });
    expect(summarize(rows)).toMatchObject({ done: 2, pre: 1, missing: 2, waitingToday: 1, waitingWeek: 1 });
    expect(sortRows(rows, 'day')[0].athlete.id).toBe('done');
  });
  it('讀不到同意書時，不說他沒交', () => {
    expect(statusOf(buildTrackingRows({ ...base, consents: null })).noConsent).toBe('missing');
  });
  it('回過就不用再看；選手之後又改了內容，要再看一次', () => {
    const reply = { id: 'r', athleteId: 'done', date: D, body: '', at: at('10:30') };
    expect(summarize(buildTrackingRows({ ...base, replies: [reply] })).waitingToday).toBe(0);
    const edited = base.checkins.map((c) => (c.athleteId === 'done' ? { ...c, noteAt: at('11:00') } : c));
    expect(summarize(buildTrackingRows({ ...base, checkins: edited, replies: [reply] })).waitingToday).toBe(1);
  });
});

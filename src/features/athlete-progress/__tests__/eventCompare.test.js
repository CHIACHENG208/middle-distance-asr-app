import { describe, expect, it } from 'vitest';
import { comparisons, eventChoices, normalizeView, raceDays, shownEvents, toggleCompare, toggleEvent, usualChangePct } from '../eventCompare';

const row = (event, mark, date, wind = null, round = '決賽') => ({ id: `${event}${date}${round}`, event, mark_raw: mark, meet_date: date, wind, round });
const ALL = ['best', 'last', 'trend', 'first', 'standard'];
const run = (event, results, { athlete = { mainEvent: event }, compares = ALL, standards } = {}) => {
  const best = eventChoices(athlete, results).find((b) => b.event === event);
  return Object.fromEntries(comparisons({ athlete, results, best, compares, standards }).map((x) => [x.id, x]));
};
const none = [{ event: '鐵餅', mark: '99', sex: 'male', label: '無關' }];

describe('每一項跟什麼比', () => {
  it('跑步：最佳的幾 %、比上一場、比第一場；變慢照實寫，不標顏色', () => {
    const r = [row('100m', '12.90', '2026-09-20'), row('100m', '12.30', '2026-10-18'), row('100m', '12.50', '2026-12-01')];
    const x = run('100m', r, { standards: none });
    expect(x.best).toMatchObject({ text: '98.4%', note: '最近一場 12.50，慢 0.20 秒', good: false });
    expect(x.last).toMatchObject({ text: '慢 0.20 秒', good: false });
    expect(x.first).toMatchObject({ text: '快 0.40 秒', good: true });
    expect(x.trend).toBeUndefined();
    expect(x.standard).toBeUndefined();
  });
  it('差超過一分鐘寫成幾分幾秒', () => {
    expect(run('3000m', [row('3000m', '11:08.00', '2026-10-01'), row('3000m', '9:45.00', '2026-11-01')]).last.text).toBe('快 1 分 23.00 秒');
  });
  it('田賽越遠越好，% 方向也要對', () => {
    const x = run('跳遠', [row('跳遠', '5.50', '2026-10-01'), row('跳遠', '5.39', '2026-11-01')], { standards: none });
    expect(x.best.text).toBe('98.0%');
    expect(x.last.text).toBe('少 11 cm');
  });
  it('差一點點不會寫成 100%；最近一場就是最佳就直接說', () => {
    expect(run('1500m', [row('1500m', '4:30.00', '2026-10-01'), row('1500m', '4:30.05', '2026-11-01')]).best.text).toBe('99.9%');
    expect(run('100m', [row('100m', '12.9', '2026-10-01'), row('100m', '12.5', '2026-11-01')]).best).toMatchObject({ text: '100%', note: '最近一場就是最佳', good: true });
  });
  it('檔案裡的最佳比正式成績好，也拿檔案的比', () => {
    const x = run('100m', [row('100m', '12.50', '2026-11-01')], { athlete: { mainEvent: '100m', personalBests: [{ event: '100m', mark: '12.00' }] } });
    expect(x.best.text).toBe('96.0%');
    expect(x.last).toBeUndefined();
  });
  it('同一天預賽決賽算一場，取好的；超風不算', () => {
    const r = [row('100m', '12.60', '2026-10-01', null, '預賽'), row('100m', '12.40', '2026-10-01'), row('100m', '12.00', '2026-11-01', 2.5), row('100m', '12.30', '2026-12-01')];
    expect(raceDays(r, '100m').map((d) => d.mark)).toEqual(['12.40', '12.30']);
    expect(run('100m', r).last.text).toBe('快 0.10 秒');
  });
  it('趨勢：四場以上才算，在平常的起伏裡就寫差不多，一年前的不算', () => {
    const r = (marks, year = 2026) => marks.map((m, i) => row('100m', m, `${year}-0${i + 1}-10`));
    expect(run('100m', r(['12.90', '12.80', '12.50', '12.40'])).trend).toMatchObject({ text: '進步 3.1%', note: '近 2 場平均和前 2 場比', good: true });
    expect(run('100m', r(['12.50', '12.40', '12.42', '12.38'])).trend).toMatchObject({ text: '差不多', good: false });
    expect(run('100m', r(['12.00', '12.00', '12.50', '12.50'])).trend.text).toBe('退步 4.2%');
    expect(run('100m', [...r(['12.9', '12.8'], 2024), ...r(['12.5', '12.4'])]).trend).toBeUndefined();
  });
  it('平常會差多少：照 Hopkins 2005 的分類', () => {
    expect(['100m', '110mH', '1500m', '3000m', '跳高', '三級跳', '跳遠', '撐竿跳高', '鉛球'].map(usualChangePct)).toEqual([1, 1, 1, 1.4, 1.7, 1.7, 2.4, 2.4, 2.8]);
  });
  it('離參賽標準差多少', () => {
    const standards = [{ event: '100m', mark: '12.00', sex: 'male', label: '市中運' }];
    expect(run('100m', [row('100m', '12.50', '2026-11-01')], { standards }).standard).toMatchObject({ text: '差 0.50 秒', note: '市中運' });
    expect(run('100m', [row('100m', '11.90', '2026-11-01')], { standards }).standard).toMatchObject({ text: '已達標', good: true });
  });
});

describe('放哪兩個項目', () => {
  const r = [row('100m', '12.5', '2026-09-20'), row('200m', '26.0', '2026-09-20'), row('跳遠', '5.2', '2026-11-20'), row('4x100m接力', '48.0', '2026-12-20')];
  const choices = eventChoices({ mainEvent: '100m' }, r);
  const names = (view) => shownEvents(choices, normalizeView(view), r).map((b) => b.event);
  it('沒選過：主項加最近比過的；接力不算；選過就照選的', () => {
    expect(names(null)).toEqual(['100m', '跳遠']);
    expect(names({ events: ['200m', '跳遠'] })).toEqual(['200m', '跳遠']);
    expect(names({ events: ['200m'] })).toEqual(['200m']);
    expect(names({ events: ['已經沒有的'] })).toEqual(['100m', '跳遠']);
    expect(shownEvents([], normalizeView(null))).toEqual([]);
  });
  it('最多兩個、至少一個；比較也至少留一種', () => {
    expect(toggleEvent(['100m', '200m'], '跳遠')).toEqual(['200m', '跳遠']);
    expect(toggleEvent(['100m'], '100m')).toEqual(['100m']);
    expect(toggleCompare(['last'], 'best')).toEqual(['best', 'last']);
    expect(toggleCompare(['last'], 'last')).toEqual(['last']);
  });
  it('存壞的資料不會出錯', () => {
    for (const bad of [null, 'x', [], { events: 'a', compares: [1, 'nope'] }]) expect(normalizeView(bad)).toEqual({ events: [], compares: [] });
  });
});

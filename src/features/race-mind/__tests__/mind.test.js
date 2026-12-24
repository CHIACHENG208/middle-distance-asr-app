import { describe, expect, it } from 'vitest';
import { BREATH_TOTAL, MAX_STEPS, addWin, aheadKey, aheadNoteOf, breathAt, normalizeMind, planChoicesFor, readyPlans, progressText, provenFacts, toggleStep } from '../mindModel';
import { coachCuesOf } from '../../results/raceCues';

const athlete = { mainEvent: '100m', personalBests: [{ event: '100m', mark: '12.40' }], trainingLog: [] };
const row = (event, mark, date, wind = null) => ({ id: `${event}${date}`, event, mark_raw: mark, meet_date: date, wind });

describe('上場前的準備', () => {
  it('壞掉的存檔不會讓頁面打不開', () => {
    for (const bad of [null, 'x', [], { steps: 'a', wins: [null, {}], cue: null }]) {
      expect(normalizeMind(bad)).toEqual({ focus: '', cue: '', steps: [], plans: [], wins: [] });
    }
  });
  it('呼吸吸 4 吐 6，共 60 秒', () => {
    expect(BREATH_TOTAL).toBe(60);
    expect(breathAt(0)).toMatchObject({ phase: 'in', left: 4 });
    expect(breathAt(4)).toMatchObject({ phase: 'out', left: 6 });
    expect(breathAt(10)).toMatchObject({ phase: 'in', round: 2 });
    expect(breathAt(60).done).toBe(true);
  });
  it('順序最多五個，再按一次拿掉', () => {
    let s = [];
    for (const x of 'abcdef') s = toggleStep(s, x);
    expect(s).toHaveLength(MAX_STEPS);
    expect(toggleStep(s, 'a')).toEqual(['b', 'c', 'd', 'e']);
  });
  it('空白不記', () => {
    const m = normalizeMind(null);
    expect(addWin(m, '  ', '2026-12-24')).toBe(m);
    expect(addWin(m, ' 起跑沒抬頭 ', '2026-12-24').wins[0]).toMatchObject({ text: '起跑沒抬頭', date: '2026-12-24' });
  });
});

describe('只說真的有進步的事', () => {
  it('破最佳、比上一場好、第一筆都說；退步和超風不說', () => {
    const results = [row('100m', '12.80', '2026-11-20')];
    const p = (mark, wind = '') => progressText({ athlete, results, event: '100m', mark, wind });
    expect(p('12.30')).toBe('個人最佳，比之前快了 0.10 秒');
    expect(p('12.60')).toBe('比上一場快了 0.20 秒');
    expect(p('12.90')).toBe('');
    expect(p('12.10', '+2.5')).toBe('');
    expect(progressText({ athlete, results, event: '200m', mark: '25.5' })).toBe('200m 的第一筆正式成績');
    expect(progressText({ athlete: { personalBests: [{ event: '跳遠', mark: '5.20' }] }, event: '跳遠', mark: '5.31' })).toBe('個人最佳，比之前多了 11 cm');
  });
  it('沒有紀錄就不編', () => {
    expect(provenFacts({ trainingLog: [] }, [], '2026-12-24')).toEqual([]);
    const log = ['20', '21', '22', '23', '23'].map((d) => ({ date: `2026-12-${d}`, durationMin: 40 }));
    expect(provenFacts({ ...athlete, trainingLog: log }, [], '2026-12-24').map((f) => f.text)).toEqual(['100m 12.40', '最近四週練了 4 天']);
  });
});

it('教練的賽前幾句話分組存，不會混進當天提醒', () => {
  const config = { race_day_cues: { jumps: ['看板子'], [aheadKey('jumps')]: '睡飽' } };
  expect(aheadNoteOf(config, 'jumps')).toBe('睡飽');
  expect(aheadNoteOf(config, 'sprint')).toBe('');
  expect(coachCuesOf(config, 'jumps')).toEqual(['看板子']);
});

describe('遇到狀況怎麼辦', () => {
  it('舊資料沒有這一格也打得開；兩格都寫了才算，最多兩條', () => {
    expect(normalizeMind({ focus: '蹬地' }).plans).toEqual([]);
    const mind = normalizeMind({ plans: [{ when: '犯規', then: '往後移' }, { when: '風大', then: '' }, { when: 'x', then: 'y' }] });
    expect(mind.plans).toHaveLength(2);
    expect(planChoicesFor('jumps', '跳高').some((p) => p.when.includes('踩線'))).toBe(false);
    expect(planChoicesFor('jumps', '跳遠')[0].when).toContain('踩線');
    expect(readyPlans(mind)).toEqual([{ when: '犯規', then: '往後移' }]);
  });
});

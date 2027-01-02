/** 成績打錯先問：打錯的問得到，國中生真的會跑出來的不問 */
import { describe, expect, it } from 'vitest';
import { QUALIFYING_STANDARDS_116 } from '../../data/qualifyingStandards116';
import { checkMarkRange, markQuestion, parseAthleticMark } from '../seasonEngine';

const check = (event, raw, sex = 'male') => checkMarkRange({ event, raw, sex, value: parseAthleticMark(raw, event) });

describe('打錯的會問', () => {
  it.each([
    ['1500m', '4.50', '4:50'], ['100m', '1142', '11.42'], ['鉛球', '1025', '10.25'], ['800m', '2.15', '2:15'],
    ['跳遠', '62', ''], ['三級跳', '1234', '12.34'], ['標槍', '3512', '35.12'],
    ['1500m', '450', '4:50'], ['1500m', '14:15', ''], ['4x100m接力', '4460', '44.60'], ['全能運動', '29090', ''], ['跳高', '17', ''],
  ])('%s 打 %s', (event, raw, guess) => {
    expect(check(event, raw)).toMatchObject({ guess });
  });

  it('問的話寫出會存成什麼、為什麼怪、是不是要打什麼', () => {
    const issue = check('1500m', '4.50');
    expect(issue).toEqual({ shown: '4.50 秒', reason: '比男子世界紀錄 3:26.00 還快', guess: '4:50' });
    expect(markQuestion({ event: '1500m', who: '測試甲', issue })).toMatchObject({ title: '測試甲 1500m 4.50 秒，對嗎？', focusCancel: true });
    expect(check('鉛球', '1025').reason).toBe('比男子世界紀錄 23.56 公尺還遠');
    expect(check('100m', '1142').shown).toBe('19:02.00');
  });
});

describe('國中生可能的成績不問', () => {
  it('116 年全中運國中組每個項目的參賽標準', () => {
    for (const sex of ['male', 'female']) {
      for (const [event, { value }] of Object.entries(QUALIFYING_STANDARDS_116[sex])) {
        expect([event, checkMarkRange({ event, value, sex })]).toEqual([event, null]);
        // 比標準好一成、差很多的也都在裡面
        const field = value < 100 && /跳|鉛|鐵|標|鏈/.test(event);
        const far = field ? [value * 1.1, value * 0.5] : event === '全能運動' ? [value * 1.3, value * 0.4] : [value * 0.95, value * 1.7];
        for (const v of far) expect([event, v, checkMarkRange({ event, value: v, sex })]).toEqual([event, v, null]);
      }
    }
  });

  it.each([['100m', '20.5'], ['1500m', '9:40'], ['3000m', '20:00'], ['跳高', '1.05'], ['跳遠', '2.60'], ['鉛球', '4.20'], ['壘球', '30'], ['60m', '9.8']])('剛練的國一生 %s %s', (event, raw) => {
    expect(check(event, raw, 'female')).toBeNull();
  });

  it('沒有資料的項目不檢查，也不會壞掉', () => {
    expect(check('300m', '45')).toBeNull();
    expect(check('', '45')).toBeNull();
    expect(checkMarkRange({ event: '100m', value: null })).toBeNull();
  });
});

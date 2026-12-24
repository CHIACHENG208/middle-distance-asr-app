import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import RecordBoard, { withRanks } from '../RecordBoard';

const entry = (i, over = {}) => ({ athleteId: `a${i}`, athleteName: `選手${i}`, record: { formattedMark: `11.${50 + i}s`, meetDate: '2026-04-12', meetName: `比賽${i}`, wind: null }, qualifying: { hasStandard: true, qualified: i === 1, shortBadge: i === 1 ? '已達標 -0.09s' : `差 0.${i}s` }, ...over });
const section = (n, over = {}) => ({ event: '100m', teamRecordKey: 'male::100m', standard: { mark: '11.58' }, teamRecord: { mark: '10.78', holderName: '測試學長', year: '115' }, entries: Array.from({ length: n }, (_, i) => entry(i + 1)), ...over });
const html = (sections) => renderToStaticMarkup(<RecordBoard board={{ sections }} year="2026" onEditTeam={() => {}} onLog={() => {}} />);

describe('成績紀錄板', () => {
  it('全部的人都列出來，不用點開；達標的寫出來', () => {
    const out = html([section(9)]);
    for (let n = 1; n <= 9; n += 1) expect(out).toContain(`選手${n}<`);
    expect(out).toContain('9 人');
    expect(out).toContain('已達標 -0.09s');
  });
  it('同成績同名次、下一位跳號；超風不排名次', () => {
    const r = (markValue, isWindLegal = true) => ({ record: { markValue, isWindLegal } });
    expect(withRanks([r(12.1), r(12.3), r(12.3), r(12.6), r(11.9, false)]).map((e) => e.rank)).toEqual([1, 2, 2, 4, null]);
  });
  it('隊史一小行；不到三個人就有幾個列幾個', () => {
    const out = html([section(2)]);
    expect(out).toContain('隊史');
    expect(out).toContain('10.78');
    expect(out).toContain('測試學長 115');
    expect((out.match(/選手\d/g) || []).length).toBe(2);
  });
  it('接力寫出全部隊員，沒有成績的項目收在下面', () => {
    const relay = section(0, { event: '4x100m接力', teamRecordKey: 'r', isRelay: true, entries: [entry(1, { isRelay: true, relayMembers: ['甲', '乙', '丙', '丁'] })] });
    const out = html([relay, section(0, { event: '鉛球', teamRecordKey: 's', teamRecord: null })]);
    expect(out).toContain('甲、乙、丙、丁');
    expect(out).toContain('還沒有成績的項目');
  });
});

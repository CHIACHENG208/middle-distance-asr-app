import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import RecordBoard from '../RecordBoard';

const entry = (i, over = {}) => ({ athleteId: `a${i}`, athleteName: `選手${i}`, record: { formattedMark: `11.${50 + i}s`, meetDate: '2026-04-12', meetName: `比賽${i}`, wind: null }, qualifying: { hasStandard: true, qualified: i === 1, shortBadge: i === 1 ? '已達標 -0.09s' : `差 0.${i}s` }, ...over });
const section = (n, over = {}) => ({ event: '100m', teamRecordKey: 'male::100m', standard: { mark: '11.58' }, teamRecord: { mark: '10.78', holderName: '測試學長', year: '115' }, entries: Array.from({ length: n }, (_, i) => entry(i + 1)), ...over });
const html = (sections) => renderToStaticMarkup(<RecordBoard board={{ sections }} year="2026" onEditTeam={() => {}} onLog={() => {}} />);

describe('成績紀錄板', () => {
  it('每項不用點開就看到前三名，第四名以後點了才出現', () => {
    const out = html([section(9)]);
    for (const n of [1, 2, 3]) expect(out).toContain(`選手${n}`);
    expect(out).not.toContain('選手4');
    expect(out).toContain('看全部 9 人');
    expect(out).toContain('已達標 -0.09s');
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

import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import AttendanceRing, { ringParts } from '../AttendanceRing';
import AttentionList from '../../../pages/coach/today/AttentionList';

describe('今天回報的圓環', () => {
  it('12 人以內一人一段，超過就連成一圈，加起來都是整圈', () => {
    expect(ringParts({ post: 5, pre: 2, missing: 5 })).toHaveLength(12);
    expect(ringParts({ post: 15, pre: 5, missing: 6 }).map((p) => p.tone)).toEqual(['post', 'pre', 'missing']);
    for (const c of [{ post: 5, pre: 2, missing: 5 }, { post: 15, pre: 5, missing: 6 }]) expect(ringParts(c).reduce((n, p) => n + p.size, 0)).toBeCloseTo(1);
  });
  it('沒有人要回報也不會壞；中間寫得出人數', () => {
    expect(ringParts({})).toEqual([]);
    expect(renderToStaticMarkup(<AttendanceRing post={0} pre={0} missing={0} />)).toContain('共 0 人');
    expect(renderToStaticMarkup(<AttendanceRing post={5} pre={2} missing={3} />)).toContain('應回報 10 人，已回報 7 人');
  });
});

describe('要留意的人', () => {
  const row = (id, extra) => ({ athlete: { id, name: `測試${id}`, mainEvent: '800m' }, reportStatus: 'done', painEntries: [], ...extra });
  const html = renderToStaticMarkup(
    <AttentionList
      total={2}
      onOpen={() => {}}
      onEditPlan={() => {}}
      rows={[
        row('甲', { reason: '改替代課表：大腿後側痛 5 分', painEntries: [{ siteCode: 'hamstring', siteLabel: '大腿後側', side: 'unknown', nrs: 5 }] }),
        row('乙', { reason: '疲勞偏高' }),
      ]}
    />
  );
  it('部位和分數只寫一次；沒有痛的人不畫格子', () => {
    expect(html.match(/大腿後側/g)).toHaveLength(1);
    expect(html.match(/grid-cols-10/g)).toHaveLength(1);
    expect(html).toContain('疲勞偏高');
  });
  it('只有第一位的按鈕是主色', () => {
    expect(html.match(/bg-track text-white/g)).toHaveLength(1);
  });
});

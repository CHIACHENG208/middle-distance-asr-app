import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import MetricsGlossary from '../../../components/MetricsGlossary';
import { DEFAULT_ATHLETES } from '../../../data/defaultAthletes';
import { BANDS, CAPS, CURVES, ITEMS } from '../../../engine/core/statusScore';

const render = (props, url = '/coach/glossary#status-score') =>
  renderToString(
    <MemoryRouter initialEntries={[url]}>
      <MetricsGlossary athlete={DEFAULT_ATHLETES[0]} {...props} />
    </MemoryRouter>
  ).replace(/<!-- -->/g, '');

describe('名詞說明：今日狀態分評分標準', () => {
  it('教練端列出每一項配分、等級與上限，範例與引擎一致', () => {
    const html = render({ showScoreStandard: true });
    Object.values(ITEMS).forEach((i) => expect(html).toContain(i.label));
    BANDS.forEach((b) => expect(html).toContain(b.action));
    Object.values(CAPS).forEach((c) => expect(html).toContain(c.reason));
    expect(html).toContain('基本 100 分，手錶另加 20 分');
    expect(html).toContain('結果是 51 分');
    expect(html).not.toMatch(/undefined|NaN/);
  });

  it('沒有從連結進來時先收合；選手端完全不出現', () => {
    expect(render({ showScoreStandard: true }, '/coach/glossary')).not.toContain('計分公式');
    expect(render({}, '/athlete/glossary#status-score')).not.toContain('評分標準');
  });

  it('計算引擎每一條換算線都有對應說明', () => {
    const html = render({ showScoreStandard: true });
    Object.values(CURVES).forEach((points) =>
      points.forEach(([, y]) => expect(html).toContain(`<strong>${y}%</strong>`))
    );
    expect((html.match(/<dt /g) || []).length).toBe(Object.keys(CURVES).length);
  });
});

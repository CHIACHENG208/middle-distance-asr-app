import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import SpecialtyAssessmentDrawer from '../SpecialtyAssessmentDrawer';
import SprintTracksideTool from '../../monitor/SprintTracksideTool';
import WeekHeader from '../../../features/weekly-board/WeekHeader';

const noop = () => {};
/** 畫面上已經有值的數字欄位（選單和勾選不算） */
const filled = (html) => [...html.matchAll(/<input[^>]*>/g)]
  .map(([tag]) => (/value="([^"]*)"/.exec(tag) || [])[1])
  .filter((v) => v && /\d/.test(v));

describe('測驗表單不先填假數字', () => {
  const athlete = { id: 'a', name: '測試選手', groupId: 'sprint', sex: 'male', mainEvent: '100m', specialtyMetrics: {} };

  it('跳部詳細測驗打開是空白的', () => {
    const html = renderToStaticMarkup(<SpecialtyAssessmentDrawer open athletes={[athlete]} onClose={noop} onSaveAthletePatch={noop} showToast={noop} />);
    expect(html).toContain('測試選手');
    expect(filled(html)).toEqual([]);
  });

  it('短跑場邊工具沒有 PB 就留空，不出現 11.80／24.10／54.50', () => {
    const html = renderToStaticMarkup(<SprintTracksideTool athlete={athlete} onUpdateField={noop} showToast={noop} />);
    expect(html).not.toMatch(/value="(11\.80?|24\.10?|54\.50?|3\.45|4\.25)"/);
    expect(html).toContain('沒有紀錄');
    expect(html).not.toMatch(/NaN|undefined|null/);
  });
});

describe('週課表分頁', () => {
  it('「未發布」寫在名字前面，名字再長也看得到', () => {
    const sheet = { id: 's1', title: '課表' };
    const draft = { weekSheets: [sheet], plan: { title: '' }, setPlan: noop, isNew: false, sheetId: 's1', dirty: true, canUndo: false, undo: noop, openSheet: noop, openNew: noop, draftOf: (id) => (id === 's1' ? {} : null) };
    const html = renderToStaticMarkup(<WeekHeader weekStart="2026-12-21" draft={draft} labels={new Map([['s1', '很長的名字一、很長的名字二']])} assignments={[]} onChangeWeek={noop} onNew={noop} onTemplate={noop} onCopyPrevious={noop} onDelete={noop} onDiscard={noop} />);
    expect(html.indexOf('未發布')).toBeGreaterThan(-1);
    expect(html.indexOf('未發布')).toBeLessThan(html.indexOf('很長的名字一'));
  });
});

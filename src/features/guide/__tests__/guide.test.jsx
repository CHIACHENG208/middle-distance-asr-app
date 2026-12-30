import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { resolveCopy } from '../../site-copy/copyModel';
import GuideButton from '../PageGuide';
import { fits, placeGuide } from '../guideLayout';
import { ATHLETE_GUIDES, COACH_GUIDES, athleteGuide, coachGuide, editorGuide } from '../guideFor';

const SRC = join(process.cwd(), 'src');
const files = (dir) => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? (f === '__tests__' || p.endsWith('features/guide') ? [] : files(p)) : /\.jsx?$/.test(f) ? [p] : [];
});
const source = files(SRC).map((p) => readFileSync(p, 'utf8')).join('\n');
const t = (key) => resolveCopy(key, {});
const all = [...Object.entries(COACH_GUIDES), ...Object.entries(ATHLETE_GUIDES)];
const wordsOf = ([, title, text, more = {}]) => [title, text, more.none].filter(Boolean).join('');

describe('每一頁都有教學', () => {
  const app = readFileSync(join(SRC, 'app/AppRoutes.jsx'), 'utf8');
  const routes = (side) => {
    const from = app.indexOf(`path="/${side}"`);
    const to = side === 'coach' ? app.indexOf('path="/athlete"') : app.length;
    return [...app.slice(from, to).matchAll(/<Route path="([\w-]+)"/g)].map((m) => m[1]);
  };
  it('教練端', () => {
    expect(routes('coach').length).toBeGreaterThan(12);
    for (const r of routes('coach')) expect(coachGuide({ pathname: `/coach/${r}` })?.steps.length, r).toBeGreaterThan(1);
  });
  it('選手端', () => {
    expect(routes('athlete').length).toBeGreaterThan(6);
    for (const r of routes('athlete')) expect(athleteGuide({ pathname: `/athlete/${r}`, t })?.steps.length, r).toBeGreaterThan(1);
  });
  it('分頁各講各的；看一個人和看全隊也不一樣', () => {
    expect(coachGuide({ pathname: '/coach/monitor' }).id).toBe('monitor');
    expect(coachGuide({ pathname: '/coach/monitor', tab: 'pmc', who: 'a1' }).id).toBe('monitor:pmc');
    expect(coachGuide({ pathname: '/coach/analytics', who: 'a1' }).id).toBe('analytics:who');
    expect(coachGuide({ pathname: '/coach/raceday' }).id).toBe('raceday');
    expect(coachGuide({ pathname: '/coach/raceday', tab: 'roster' }).id).toBe('raceday:roster');
    expect(athleteGuide({ pathname: '/athlete/analytics', tab: 'about', t }).id).toBe('records:about');
    expect(athleteGuide({ pathname: '/athlete/team', tab: '100m', t }).id).toBe('team');
    expect(coachGuide({ pathname: '/login' })).toBe(null);
  });
});

describe('教學說的和畫面上的一樣', () => {
  it('每一步要圈的地方，畫面上都還在', () => {
    const there = new Set([...source.matchAll(/(?:data-guide|guide)="([\w -]+)"/g)].flatMap((m) => m[1].split(' ')));
    const weekly = ['athletes', 'period', 'suggest', 'people']; // 週課表手機工具列用變數帶 id
    for (const [id, rows] of all) for (const [at, title, , more = {}] of rows) for (const x of [at, more.or].filter(Boolean)) expect(there.has(x) || (id === 'weekly' && weekly.includes(x)), `${id}「${title}」要圈的 ${x}`).toBe(true);
  });
  it('「」裡的按鈕名稱，程式裡找得到同樣的字', () => {
    const lost = all.flatMap(([id, rows]) => rows.flatMap((row) => [...wordsOf(row).matchAll(/「([^」]+)」/g)].map((m) => m[1].replace(/^＋/, '')) // ＋ 是圖示
      .filter((word) => word && !word.startsWith('{{') && !source.includes(word)).map((word) => `${id}「${word}」`)));
    expect(lost).toEqual([]);
  });
  it('可以自己改的文字用 {{}} 帶進來，不會留在畫面上', () => {
    for (const [id, rows] of Object.entries(ATHLETE_GUIDES)) {
      for (const [, key] of rows.map(wordsOf).join('').matchAll(/\{\{([\w.]+)\}\}/g)) expect(t(key), `${id} ${key}`).toMatch(/[\u4e00-\u9fff]/);
    }
    expect(JSON.stringify(athleteGuide({ pathname: '/athlete/today', t }))).not.toContain('{{');
  });
  it('教練可以改名的頁面，說明裡不直接叫名字', () => {
    const nav = ['今日名單', '賽季行事曆', '選手狀態', '訓練紀錄', '技術分析', '日誌管理', '出賽名單', '成績與紀錄', '系統設定'];
    for (const [id, rows] of Object.entries(COACH_GUIDES)) for (const n of nav) expect(rows.map(wordsOf).join(''), id).not.toContain(n);
  });
  it('每一步都短，用字平常', () => {
    for (const [id, rows] of all) for (const row of rows) {
      expect(row[1].length, `${id} ${row[1]}`).toBeLessThanOrEqual(16);
      expect(row[2].replace(/\{\{[\w.]+\}\}/g, '字字字').length, `${id} ${row[1]}`).toBeLessThanOrEqual(95);
      expect(wordsOf(row), id).not.toMatch(/叮嚀|賦能|一站式|智能|智慧化|優化|打造|助力|心理|效能感/);
    }
  });
});

describe('框和說明卡的位置', () => {
  const card = { width: 360, height: 170 };
  const screens = [[390, 844], [375, 667], [844, 390], [1440, 900]];
  it('說明卡不會蓋到框，也不會跑出畫面', () => {
    for (const [vw, vh] of screens) for (let top = 0; top < vh - 20; top += 37) for (const h of [40, 200, 900]) {
      const c = { width: Math.min(360, vw - 24), height: card.height };
      const p = placeGuide({ rect: { top, bottom: top + h, left: 10, right: vw - 10 }, region: { top: 0, bottom: vh }, vw, vh, card: c });
      expect(p.card.top).toBeGreaterThanOrEqual(0);
      expect(p.card.top + c.height).toBeLessThanOrEqual(vh);
      expect(p.card.left + c.width).toBeLessThanOrEqual(vw);
      if (top < vh - c.height - 90) expect(p.card.top >= p.box.top + p.box.height || p.card.top + c.height <= p.box.top, `${vw}x${vh} ${top} ${h}`).toBe(true);
    }
  });
  it('看得到又放得下說明卡，就不捲動畫面', () => {
    expect(fits({ top: 100, bottom: 200 }, { top: 60, bottom: 700 }, 844, 170)).toBe(true);
    expect(fits({ top: 30, bottom: 200 }, { top: 60, bottom: 700 }, 844, 170)).toBe(false);
    expect(fits({ top: 100, bottom: 700 }, { top: 60, bottom: 700 }, 844, 170)).toBe(false);
  });
});

describe('教學按鈕', () => {
  it('每一頁長得一樣；還沒按之前不蓋住畫面', () => {
    const html = renderToStaticMarkup(<GuideButton resolve={() => null} />);
    expect(html).toContain('教學');
    expect(html).not.toContain('role="dialog"');
  });
  it('新增課表的視窗也有一套', () => {
    expect(editorGuide().steps.length).toBeGreaterThan(4);
    expect(editorGuide().done).toBe('開始新增');
  });
});

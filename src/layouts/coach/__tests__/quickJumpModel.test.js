import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';
import { ALL_DEFAULT_WORKOUTS as DEFAULT_WORKOUTS } from '../../../data/defaultWorkouts';
import { SETTINGS_TABS } from '../../../pages/coach/settings/settingsModel';
import { buildQuickJumpResults, commonTasks, findTasks, workoutsWithMove } from '../quickJumpModel';
import { TASKS } from '../quickJumpTasks';

const groups = [{ id: 'sprint', short_name: '短跑' }, { id: 'distance', short_name: '中長跑' }];
const athletes = [
  { id: '1', name: '測試甲', classSeat: '80101', groupId: 'sprint', mainEvent: '100m', grade: '國二' },
  { id: '2', name: '測試乙', classSeat: '90205', groupId: 'distance', mainEvent: '1500m', grade: '國三' },
];
const find = (query, more = {}) => buildQuickJumpResults({ query, athletes, trainingGroups: groups, workouts: DEFAULT_WORKOUTS, isSuperAdmin: true, ...more });
const ids = (query, role = { isSuperAdmin: true }) => findTasks(query, role).map((x) => x.id);

// 平常會講的詞 → 排第一的那件事
const WORDS = {
  請假: 'leave-add', 假單: 'leave-add', 生病: 'leave-add', 公假: 'leave-add', 停練: 'stop', 段考: 'exam', 考試: 'exam',
  手錶: 'watch-one', 手表: 'watch-one', 同步: 'watch-one', garmin: 'watch-one', 綁手錶: 'watch-key', 手錶設定: 'watch-set', 全隊同步: 'watch-all',
  改課表: 'plan-team', 換課表: 'plan-team', 改課: 'plan-team', 排課: 'plan-team', 補課: 'plan-team', 自動排課: 'plan-auto', 配速: 'plan-pace', 列印: 'plan-pace', 新增課表: 'workout-new', 週期: 'season',
  密碼: 'pin', PIN: 'pin', 忘記密碼: 'pin', 登不進去: 'pin', 改密碼: 'password', 權限: 'staff', 同意書: 'consent', 新增選手: 'athlete-new', 換組: 'athlete-edit',
  成績: 'result-add', 登錄成績: 'result-add', 貼成績: 'result-paste', 排名: 'result-see', 達標: 'result-see', 參賽標準: 'standards',
  測驗: 'test-add', 檢測: 'test-add', 測驗順序: 'test-order', 比賽: 'result-add', 加比賽: 'meet-add', 集合: 'stop', 出賽名單: 'raceday', 檢錄: 'raceday', 公假單: 'race-notice', 全能: 'combined',
  請長假: 'leave-add', 遲到: 'leave-add', 早退: 'leave-add', 發燒: 'leave-add', 膝蓋痛: 'injury', 腳踝: 'injury', 小腿痛: 'injury', 腳痛: 'injury', 抽筋: 'injury',
  受傷: 'injury', 痛: 'injury', 拉傷: 'injury', 疲勞: 'injury-team', 回報: 'missing', 沒回報: 'missing', 提醒: 'remind', 代填: 'proxy', 忘記填: 'proxy', 留言: 'reply', 補登: 'log-add', 負荷: 'load', 跑量: 'load', 鞋子: 'shoes', 日誌: 'journal',
  備份: 'backup', 還原: 'backup', 垃圾桶: 'trash', 刪錯: 'trash', 推播: 'push', 傳訊息: 'push', 深色: 'look', 字太小: 'font', 組別: 'groups', 桌面: 'install', 首頁: 'home',
};

describe('搜尋聽得懂平常的詞', () => {
  it.each(Object.entries(WORDS))('「%s」→ %s', (word, id) => {
    expect(ids(word)[0]).toBe(id);
    expect(find(word).some((r) => r.task?.id === id)).toBe(true);
  });

  it('同一個詞有好幾件事，都列出來', () => {
    expect(ids('密碼').slice(0, 3)).toEqual(['pin', 'password', 'staff']);
    expect(ids('手錶')).toEqual(expect.arrayContaining(['watch-one', 'watch-all', 'watch-key', 'watch-set']));
    expect(ids('改課表').slice(0, 2)).toEqual(['plan-team', 'plan-one']);
    expect(ids('比賽')).toEqual(expect.arrayContaining(['result-add', 'meet-add', 'raceday']));
    expect(ids('回報')).toEqual(expect.arrayContaining(['missing', 'remind', 'proxy', 'reply']));
  });

  it('整句話、全形、大小寫、空白都可以', () => {
    expect(ids('我要幫學生請假')[0]).toBe('leave-add');
    expect(ids('學生忘記密碼怎麼辦？')[0]).toBe('pin');
    expect(ids('ＰＩＮ')[0]).toBe('pin');
    expect(ids(' 改 課表 ')[0]).toBe('plan-team');
  });

  it('選手名字加一件事，直接是他的', () => {
    for (const q of ['測試甲 忘記密碼', '測試甲忘記密碼', '忘記密碼 測試甲']) expect(find(q)[0]).toMatchObject({ kind: 'task', athleteId: '1', task: { id: 'pin' } });
    expect(find('測試乙 手錶')[0]).toMatchObject({ athleteId: '2', task: { id: 'watch-one' } });
    expect(find('測試乙請假')[0]).toMatchObject({ athleteId: '2', task: { id: 'leave-add' } });
    expect(find('測試甲')[0]).toMatchObject({ kind: 'athlete', id: '1' });
  });

  it('沒有權限的不列', () => {
    expect(ids('密碼', {})).not.toContain('staff');
    expect(ids('日誌', { isPhysio: true })).not.toContain('journal');
    expect(find('日誌', { isPhysio: true }).some((r) => r.to === '/coach/journal')).toBe(false);
    expect(commonTasks({ isPhysio: true }).map((x) => x.id)).not.toContain('missing');
  });

  it('看不懂的字不硬湊，常用的事有得選', () => {
    expect(find('ㄅㄆㄇ')).toEqual([]);
    expect(commonTasks({}).length).toBeGreaterThanOrEqual(6);
  });
});

describe('課表和動作', () => {
  it('用名稱、編號找課表', () => {
    const w = DEFAULT_WORKOUTS.find((x) => /^\d+$/.test(String(x.code)));
    for (const q of [w.name, String(w.code), `#${w.code}`]) expect(find(q).some((r) => r.kind === 'workout' && r.id === w.id), q).toBe(true);
  });

  it('打動作名稱，找得到動作和用到它的課表', () => {
    const list = find('深蹲');
    expect(list.some((r) => r.kind === 'move')).toBe(true);
    expect(list.some((r) => r.kind === 'workout')).toBe(true);
    const plank = find('平板').find((r) => r.title === '棒式'); // 平常的說法和動作庫的寫法不同
    expect(workoutsWithMove(plank.move, DEFAULT_WORKOUTS).length).toBeGreaterThan(0);
  });

  it.each(['弓箭步', '背蹲', '核心', '重訓', '間歇', '硬舉', '伏地挺身', '400', 'lsd'])('「%s」有課表或動作', (q) => {
    expect(find(q).some((r) => ['workout', 'move'].includes(r.kind))).toBe(true);
  });

  it('一兩位數字只當編號，不會把所有寫到 5 的課表都列出來', () => {
    expect(find('5').filter((r) => r.kind === 'workout').length).toBeLessThanOrEqual(1);
  });

  it('教練自己加的動作也找得到', () => {
    expect(find('彈力繩轉髖測試', { customMoves: [{ id: 'my-1', name: '彈力繩轉髖測試', pattern: 'core' }] })[0]).toMatchObject({ kind: 'move' });
  });
});

describe('原本找得到的沒有變差', () => {
  const people = Array.from({ length: 14 }, (_, i) => ({ id: `p${i}`, name: `測試${i}`, classSeat: `${70100 + i}`, groupId: i % 2 ? 'sprint' : 'distance', mainEvent: i % 3 ? '800m' : '跳高', grade: i % 2 ? '國一' : '國二' }));
  const PAGES = {
    overview: '今天 點名 總覽 overview', journal: '日誌 報告 匯出 PDF Excel 補寫 分析 journal', tracking: '回報 追蹤 心得 回應 時間 tracking', calendar: '行事曆 週期 甘特圖 請假 停練 段考 calendar',
    weekly: '排課 週表 weekly', workouts: '課表 菜單 workouts', testing: '測驗 30m 身高 testing', technical: '欄架 跳高 跳遠 步點 全能 五項 七項 十項 計分 換算 technical',
    results: 'pb 賽事 達標 results', monitor: '生理 負荷 pmc monitor', analytics: '週量 合規 analytics', glossary: '手冊 指標 glossary', settings: '設定 帳號 文字 同意書 settings',
  };

  it.each(['70103', '測試5', '短跑', '跳高', '國一', '701', '800'])('找選手「%s」：同樣的人、同樣的順序，而且排最前面', (q) => {
    const name = { sprint: '短跑', distance: '中長跑' };
    const before = people.filter((a) => [a.name, a.classSeat, a.grade, a.mainEvent, name[a.groupId]].some((v) => v.toLowerCase().includes(q))).slice(0, 10).map((a) => a.id);
    expect(before.length).toBeGreaterThan(0);
    expect(buildQuickJumpResults({ query: q, athletes: people, trainingGroups: groups, workouts: DEFAULT_WORKOUTS }).slice(0, before.length).map((r) => r.id)).toEqual(before);
  });

  it.each(Object.entries(PAGES))('頁面 %s 的每個關鍵字都還找得到', (page, words) => {
    for (const w of words.split(' ')) expect(find(w).some((r) => r.to === `/coach/${page}`), w).toBe(true);
  });

  it('還沒打字時，和原本一樣列 6 位選手和 5 個頁面', () => {
    const list = buildQuickJumpResults({ athletes: people, trainingGroups: groups, workouts: DEFAULT_WORKOUTS });
    expect(list.map((r) => r.kind)).toEqual([...Array(6).fill('athlete'), ...Array(5).fill('page')]);
  });
});

describe('每件事都有地方去', () => {
  const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? (f.name === '__tests__' ? [] : walk(join(dir, f.name))) : /\.jsx$/.test(f.name) ? [readFileSync(join(dir, f.name), 'utf8')] : []));
  const src = walk('src').join('\n');
  const routes = readFileSync('src/app/AppRoutes.jsx', 'utf8');
  const has = (id) => new RegExp(`guide="[^"]*\\b${id}(?![\\w-])[^"]*"`).test(src) || ['period', 'people'].includes(id); // 週課表的分頁用 id 當名稱

  it.each(TASKS.map((x) => [x.id, x]))('%s', (_, x) => {
    const to = x.to || (x.who?.startsWith('/') ? x.who : '');
    expect(Boolean(to || x.who || x.tool)).toBe(true);
    if (to) expect(routes).toContain(`path="${to.split('?')[0].replace('/coach/', '')}"`);
    const tab = /tab=(\w+)/.exec(to)?.[1];
    if (tab) expect(SETTINGS_TABS.map((s) => s.id)).toContain(tab);
    for (const id of `${x.spot || ''} ${x.press || ''}`.split(' ').filter(Boolean)) expect(has(id), `畫面上沒有 data-guide="${id}"`).toBe(true);
    if (x.page) expect(src).toContain(`useArrival('${x.page}'`);
  });
});

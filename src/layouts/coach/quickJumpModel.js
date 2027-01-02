import { EXERCISE_PATTERNS, allExercises } from '../../data/exerciseLibrary';
import { searchWords, workoutMoves, workoutText } from '../../domain/workouts/searchText';
import { pictureIdsOf } from '../../features/workouts/movePictures';
import { TASKS } from './quickJumpTasks';

const PAGE_ENTRIES = [
  { to: '/coach/overview', copyKey: 'coach.nav.overview', fallback: '今日名單', keywords: '今天 點名 總覽 overview' },
  { to: '/coach/journal', copyKey: 'coach.nav.journal', fallback: '日誌管理', keywords: '日誌 報告 匯出 PDF Excel 補寫 分析 journal', coachOnly: true },
  { to: '/coach/tracking', copyKey: 'coach.nav.tracking', fallback: '回報追蹤', keywords: '回報 追蹤 心得 回應 時間 tracking', coachOnly: true },
  { to: '/coach/calendar', copyKey: 'coach.nav.calendar', fallback: '賽季行事曆', keywords: '行事曆 週期 甘特圖 請假 停練 段考 calendar' },
  { to: '/coach/weekly', copyKey: 'coach.nav.weekly', fallback: '週課表', keywords: '排課 週表 weekly' },
  { to: '/coach/workouts', copyKey: 'coach.nav.workouts', fallback: '課表庫', keywords: '課表 菜單 workouts' },
  { to: '/coach/testing', copyKey: 'coach.nav.testing', fallback: '測驗登錄', keywords: '測驗 30m 身高 testing' },
  { to: '/coach/technical', copyKey: 'coach.nav.technical', fallback: '技術分析', keywords: '欄架 跳高 跳遠 步點 全能 五項 七項 十項 計分 換算 technical' },
  { to: '/coach/results', copyKey: 'coach.nav.results', fallback: '比賽成績', keywords: 'pb 賽事 達標 results' },
  { to: '/coach/raceday', copyKey: 'coach.nav.raceday', fallback: '出賽名單', keywords: '比賽 出賽 集合 賽程 raceday' },
  { to: '/coach/monitor', copyKey: 'coach.nav.monitor', fallback: '選手監控', keywords: '生理 負荷 pmc monitor' },
  { to: '/coach/analytics', copyKey: 'coach.nav.analytics', fallback: '訓練分析', keywords: '週量 合規 analytics' },
  { to: '/coach/glossary', copyKey: 'coach.nav.glossary', fallback: '名詞說明', keywords: '手冊 指標 glossary' },
  { to: '/coach/settings', copyKey: 'coach.nav.settings', fallback: '系統設定', keywords: '設定 帳號 文字 同意書 settings' },
];

const clean = (v) => String(v || '').normalize('NFKC').trim().toLowerCase();
const tight = (v) => clean(v).replace(/[\s，。、？！?!,.]/g, '');
const TASK_WORDS = new Map(TASKS.map((x) => [x.id, x.words.split(/\s+/).map(tight)]));

/** 打的字和這件事有多像：整個詞一樣最高，再來是名稱裡有、詞裡有，最後是一整句話裡提到這個詞 */
function scoreTask(task, q) {
  let best = tight(task.title) === q ? 100 : tight(task.title).includes(q) ? 80 : 0;
  for (const w of TASK_WORDS.get(task.id)) {
    if (w === q) best = Math.max(best, 100);
    else if (w.startsWith(q)) best = Math.max(best, 70);
    else if (w.includes(q)) best = Math.max(best, 60);
    else if (w.length > 1 && q.includes(w)) best = Math.max(best, 40 + Math.min(w.length, 15));
  }
  return best;
}

const allowed = (x, { isPhysio, isSuperAdmin }) => !(x.coachOnly && isPhysio) && !(x.adminOnly && !isSuperAdmin);

/** 這句話對應到哪幾件事，像的排前面 */
export function findTasks(query, role = {}, limit = 6) {
  const q = tight(query);
  if (!q) return [];
  return TASKS.filter((x) => allowed(x, role)).map((x, i) => ({ x, i, n: scoreTask(x, q) })).filter((r) => r.n > 0)
    .sort((a, b) => b.n - a.n || a.i - b.i).slice(0, limit).map((r) => r.x);
}

/** 找不到時列出來的幾件常用的事 */
export const commonTasks = (role = {}) => TASKS.filter((x) => x.common && allowed(x, role));

const taskRow = (x, athlete = null) => ({ kind: 'task', key: athlete ? `t-${x.id}-${athlete.id}` : `t-${x.id}`, task: x, athleteId: athlete?.id || '', title: athlete ? `${athlete.name}：${x.title}` : x.title, sub: x.sub });

const patternLabel = new Map(EXERCISE_PATTERNS.map((x) => [x.id, x.label]));
const KIND_OF = { 重訓: 'strength', 重量訓練: 'strength', 補強: 'supp', 彈力帶: 'supp', 熱身: 'moves' };

/** 課表庫裡的課表和動作 */
function findLibrary(query, workouts, moves) {
  const q = clean(query).replace(/^#/, '');
  if (!q) return { workouts: [], moves: [], more: 0 };
  const words = searchWords(q);
  const number = /^\d+$/.test(q);
  const inText = (text, at) => (number && q.length < 3 ? 0 : words.some((x) => text.includes(x)) ? at : 0); // 一兩位數字只當編號
  const rows = (workouts || []).map((w) => {
    const name = clean(w.name);
    const code = clean(w.code);
    return { w, n: code === q || (number && Number(code) === Number(q)) ? 4 : name === q ? 3 : inText(name, 2) || inText(workoutText(w), 1) };
  }).filter((r) => r.n).sort((a, b) => b.n - a.n);
  const hit = moves.map((m) => ({ m, n: clean(m.name).includes(q) ? 3 : inText(clean(m.name), 2) || (number ? 0 : (patternLabel.get(m.pattern) || '').includes(q) || KIND_OF[q] === m.type ? 1 : 0) }))
    .filter((r) => r.n).sort((a, b) => b.n - a.n || (a.n > 1 ? a.m.name.length - b.m.name.length : 0));
  return {
    workouts: rows.slice(0, 5).map(({ w }) => ({ kind: 'workout', key: `w-${w.id}`, id: w.id, title: w.name, sub: `#${w.code}` })),
    more: Math.max(0, rows.length - 5),
    moves: hit.slice(0, 5).map(({ m }) => ({ kind: 'move', key: `m-${m.id}`, move: m, title: m.name, sub: patternLabel.get(m.pattern) || '' })),
  };
}

/** 哪幾份課表用到這個動作 */
export const workoutsWithMove = (move, workouts) => (workouts || []).filter((w) => workoutMoves(w).some((x) => x.exerciseId === move.id || x.name === move.name || pictureIdsOf(x).includes(move.id)));

/**
 * 搜尋結果，照這個順序：選手、要做的事、頁面、課表和動作。
 * 打了選手全名再加一件事（例如「測試甲 請假」「測試甲忘記密碼」），直接給他的那件事。
 */
export function buildQuickJumpResults({ query = '', athletes = [], trainingGroups = [], t = null, workouts = [], customMoves = [], isPhysio = false, isSuperAdmin = false, limit = 0 }) {
  const q = String(query || '').trim().toLowerCase();
  const role = { isPhysio, isSuperAdmin };
  const groupMap = new Map((trainingGroups || []).map((g) => [g.id, g.short_name || g.name]));

  const matchedAthletes = (athletes || [])
    .filter((a) => {
      if (!q) return true;
      const groupName = groupMap.get(a.groupId || 'distance') || '';
      return [a.name, a.classSeat, a.grade, a.mainEvent, groupName].some((v) =>
        String(v || '').toLowerCase().includes(q)
      );
    })
    .slice(0, limit || (q ? 10 : 6))
    .map((a) => ({
      kind: 'athlete',
      key: `a-${a.id}`,
      id: a.id,
      title: a.name,
      sub: [a.classSeat, groupMap.get(a.groupId || 'distance'), a.mainEvent, a.grade].filter(Boolean).join(' · '),
    }));

  const matchedPages = PAGE_ENTRIES.filter((p) => allowed(p, role)).map((p) => ({
    kind: 'page',
    key: `p-${p.to}`,
    to: p.to,
    title: t ? t(p.copyKey) : p.fallback,
    keywords: p.keywords,
  }))
    .filter((p) => !q || `${p.title} ${p.keywords}`.toLowerCase().includes(q))
    .slice(0, q ? 6 : 5);

  if (!q) return [...matchedAthletes, ...matchedPages];

  const named = (athletes || []).filter((a) => a.name && tight(q).includes(tight(a.name)) && tight(q) !== tight(a.name)).slice(0, 3);
  const own = named.flatMap((a) => findTasks(tight(q).replace(tight(a.name), ''), role, 4).filter((x) => x.who || x.named).map((x) => taskRow(x, a)));
  const tasks = findTasks(named.reduce((rest, a) => rest.replace(tight(a.name), ''), tight(q)), role).filter((x) => !(named.length && (x.who || x.named))).map((x) => taskRow(x));
  const lib = findLibrary(query, workouts, allExercises(customMoves));
  const more = lib.more ? [{ kind: 'more', key: 'more', title: `課表庫還有 ${lib.more} 份`, sub: '', query: String(query).trim() }] : [];
  return [...matchedAthletes, ...own, ...tasks, ...matchedPages, ...lib.workouts, ...more, ...lib.moves];
}

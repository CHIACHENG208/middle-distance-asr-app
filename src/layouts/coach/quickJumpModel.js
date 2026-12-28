const PAGE_ENTRIES = [
  { to: '/coach/overview', copyKey: 'coach.nav.overview', fallback: '今日名單', keywords: '今天 點名 總覽 overview' },
  { to: '/coach/journal', copyKey: 'coach.nav.journal', fallback: '日誌管理', keywords: '日誌 報告 匯出 PDF Excel 補寫 分析 journal' },
  { to: '/coach/tracking', copyKey: 'coach.nav.tracking', fallback: '回報追蹤', keywords: '回報 追蹤 心得 回應 時間 tracking' },
  { to: '/coach/calendar', copyKey: 'coach.nav.calendar', fallback: '賽季行事曆', keywords: '行事曆 週期 甘特圖 請假 停練 段考 calendar' },
  { to: '/coach/weekly', copyKey: 'coach.nav.weekly', fallback: '週課表', keywords: '排課 週表 weekly' },
  { to: '/coach/workouts', copyKey: 'coach.nav.workouts', fallback: '課表庫', keywords: '課表 菜單 workouts' },
  { to: '/coach/testing', copyKey: 'coach.nav.testing', fallback: '測驗登錄', keywords: '測驗 30m 身高 testing' },
  { to: '/coach/technical', copyKey: 'coach.nav.technical', fallback: '技術分析', keywords: '欄架 跳高 跳遠 步點 全能 五項 七項 十項 計分 換算 technical' },
  { to: '/coach/results', copyKey: 'coach.nav.results', fallback: '比賽成績', keywords: 'pb 賽事 達標 results' },
  { to: '/coach/monitor', copyKey: 'coach.nav.monitor', fallback: '選手監控', keywords: '生理 負荷 pmc monitor' },
  { to: '/coach/analytics', copyKey: 'coach.nav.analytics', fallback: '訓練分析', keywords: '週量 合規 analytics' },
  { to: '/coach/glossary', copyKey: 'coach.nav.glossary', fallback: '名詞說明', keywords: '手冊 指標 glossary' },
  { to: '/coach/settings', copyKey: 'coach.nav.settings', fallback: '系統設定', keywords: '設定 帳號 文字 同意書 settings' },
];

export function buildQuickJumpResults({ query = '', athletes = [], trainingGroups = [], t = null }) {
  const q = String(query || '').trim().toLowerCase();
  const groupMap = new Map((trainingGroups || []).map((g) => [g.id, g.short_name || g.name]));

  const matchedAthletes = (athletes || [])
    .filter((a) => {
      if (!q) return true;
      const groupName = groupMap.get(a.groupId || 'distance') || '';
      return [a.name, a.classSeat, a.grade, a.mainEvent, groupName].some((v) =>
        String(v || '').toLowerCase().includes(q)
      );
    })
    .slice(0, q ? 10 : 6)
    .map((a) => ({
      kind: 'athlete',
      id: a.id,
      title: a.name,
      sub: [a.classSeat, groupMap.get(a.groupId || 'distance'), a.mainEvent, a.grade].filter(Boolean).join(' · '),
    }));

  const matchedPages = PAGE_ENTRIES.map((p) => ({
    kind: 'page',
    to: p.to,
    title: t ? t(p.copyKey) : p.fallback,
    keywords: p.keywords,
  }))
    .filter((p) => !q || `${p.title} ${p.keywords}`.toLowerCase().includes(q))
    .slice(0, q ? 6 : 5);

  return [...matchedAthletes, ...matchedPages];
}

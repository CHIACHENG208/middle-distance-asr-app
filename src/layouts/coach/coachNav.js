import {
  BarChart3,
  BookOpen,
  CalendarDays,
  CalendarRange,
  ClipboardList,
  Compass,
  Flag,
  HeartPulse,
  LayoutGrid,
  Settings,
  Smartphone,
  Trophy,
  Users,
} from 'lucide-react';

// 側欄分組與路由。名稱可被 custom_labels 覆寫（沿用舊的 nav_xxx key，不用遷移資料）
const SECTIONS = [
  {
    id: 'today',
    title: '今天',
    items: [{ id: 'overview', to: '/coach/overview', fallback: '全隊概況', icon: Users }],
  },
  {
    id: 'plan',
    title: '排課',
    items: [
      { id: 'calendar', to: '/coach/calendar', fallback: '賽季行事曆', icon: CalendarRange },
      { id: 'weekly', to: '/coach/weekly', fallback: '週課表', icon: CalendarDays },
      { id: 'workouts', to: '/coach/workouts', fallback: '課表管理', icon: LayoutGrid },
    ],
  },
  {
    id: 'athlete',
    title: '選手與測驗',
    items: [
      { id: 'testing', to: '/coach/testing', fallback: '測驗日登錄', icon: ClipboardList },
      { id: 'technical', to: '/coach/technical', fallback: '技術分析', icon: Compass },
      { id: 'monitor', to: '/coach/monitor', fallback: '生理監控', icon: HeartPulse },
      { id: 'analytics', to: '/coach/analytics', fallback: '訓練分析', icon: BarChart3 },
    ],
  },
  {
    id: 'data',
    title: '賽事與資料',
    items: [
      { id: 'raceday', to: '/coach/raceday', fallback: '出賽名單', icon: Flag },
      { id: 'results', to: '/coach/results', fallback: '賽事與年度紀錄', icon: Trophy },
      { id: 'glossary', to: '/coach/glossary', fallback: '指標手冊', icon: BookOpen },
    ],
  },
  {
    id: 'system',
    title: '系統',
    items: [
      { id: 'settings', to: '/coach/settings', fallback: '網頁與系統設定', icon: Settings },
      // 只有總管看得到（頁面本身也會擋）
      { id: 'athleteCopy', to: '/coach/athlete-copy', fallback: '選手端文字', icon: Smartphone, superAdminOnly: true },
    ],
  },
];

/** 組出側欄資料：徽章只出現在「全隊需留意」與「目前選手警戒」兩處 */
export function buildCoachNav({
  t = null,
  labels = {},
  teamAlertCount = 0,
  currentHasAlert = false,
  isSuperAdmin = false,
}) {
  return SECTIONS.map((section) => ({
    id: section.id,
    title: section.title,
    items: section.items.filter((item) => !item.superAdminOnly || isSuperAdmin).map((item) => {
      const label = t ? t(`coach.nav.${item.id}`) : labels[`nav_${item.id}`] || item.fallback;
      let badge = null;
      let badgeRed = false;
      if (item.id === 'overview' && teamAlertCount > 0) {
        badge = teamAlertCount;
        badgeRed = true;
      }
      if (item.id === 'monitor' && currentHasAlert) {
        badge = '!';
        badgeRed = true;
      }
      return { to: item.to, label, icon: item.icon, badge, badgeRed };
    }),
  }));
}

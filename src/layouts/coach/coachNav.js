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
  MessageSquare,
  NotebookPen,
  Settings,
  Smartphone,
  Trophy,
  Users,
} from 'lucide-react';
import { BarsIcon, BibIcon, OvalIcon, PodiumIcon, WatchIcon } from '../../components/ui/TrackIcons';

// 教練端 5 個分頁：照教練一天要做的事分，不照功能分。
// 每個分頁底下的頁面在頁首以「子分頁」切換；手機上 5 個分頁變成畫面底部的分頁鈕。
// 名稱可被 custom_labels 覆寫（沿用舊的 nav_xxx key，不用遷移資料）
const SECTIONS = [
  {
    id: 'today',
    title: '今天',
    hint: '誰沒回報、誰要減量、今天練什麼',
    icon: WatchIcon,
    items: [
      { id: 'overview', to: '/coach/overview', fallback: '今日名單', icon: Users },
      // 選手寫給教練的話，防護員看不到（資料庫也會擋）
      { id: 'tracking', to: '/coach/tracking', fallback: '回報追蹤', icon: MessageSquare, coachOnly: true },
      { id: 'journal', to: '/coach/journal', fallback: '日誌管理', icon: NotebookPen, coachOnly: true },
    ],
  },
  {
    id: 'plan',
    title: '排課',
    hint: '一個畫面排完一週',
    icon: OvalIcon,
    items: [
      { id: 'weekly', to: '/coach/weekly', fallback: '週課表', icon: CalendarDays },
      { id: 'calendar', to: '/coach/calendar', fallback: '賽季行事曆', icon: CalendarRange },
      { id: 'workouts', to: '/coach/workouts', fallback: '課表庫', icon: LayoutGrid },
    ],
  },
  {
    id: 'athlete',
    title: '選手',
    hint: '點一位選手，所有數字都在他的個人頁',
    icon: BibIcon,
    // 這組頁面都可帶 ?who= 看一個人，切換子分頁時保留目前選手
    keepsWho: true,
    items: [
      { id: 'monitor', to: '/coach/monitor', fallback: '選手狀態', icon: HeartPulse },
      { id: 'analytics', to: '/coach/analytics', fallback: '訓練紀錄', icon: BarChart3 },
      { id: 'technical', to: '/coach/technical', fallback: '技術分析', icon: Compass },
      { id: 'testing', to: '/coach/testing', fallback: '測驗', icon: ClipboardList },
    ],
  },
  {
    id: 'meets',
    title: '比賽',
    hint: '出賽名單、成績與年度紀錄',
    icon: PodiumIcon,
    items: [
      { id: 'raceday', to: '/coach/raceday', fallback: '出賽名單', icon: Flag },
      { id: 'results', to: '/coach/results', fallback: '成績與紀錄', icon: Trophy },
    ],
  },
  {
    id: 'more',
    title: '更多',
    hint: '偶爾才用的設定與說明',
    icon: BarsIcon,
    items: [
      { id: 'settings', to: '/coach/settings', fallback: '系統設定', icon: Settings },
      { id: 'glossary', to: '/coach/glossary', fallback: '名詞說明', icon: BookOpen },
      // 只有總管看得到（頁面本身也會擋）
      { id: 'athleteCopy', to: '/coach/athlete-copy', fallback: '選手端文字', icon: Smartphone, superAdminOnly: true },
      { id: 'copy', to: '/coach/copy', fallback: '網站文字', icon: Smartphone, hidden: true },
    ],
  },
];

/** 目前網址屬於哪一個分頁（找不到就回 null） */
export function findCoachSection(pathname = '') {
  for (const section of SECTIONS) {
    const item = section.items.find((i) => pathname === i.to || pathname.startsWith(`${i.to}/`));
    if (item) return { sectionId: section.id, itemId: item.id };
  }
  return null;
}

/** 組出側欄資料：徽章只出現在「全隊需留意」與「目前選手警戒」兩處 */
export function buildCoachNav({
  t = null,
  labels = {},
  teamAlertCount = 0,
  currentHasAlert = false,
  isSuperAdmin = false,
  isPhysio = false,
}) {
  return SECTIONS.map((section) => ({
    id: section.id,
    title: section.title,
    hint: section.hint,
    icon: section.icon,
    keepsWho: Boolean(section.keepsWho),
    items: section.items.filter((item) => !item.hidden && (!item.superAdminOnly || isSuperAdmin) && (!item.coachOnly || !isPhysio)).map((item) => {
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
      return { id: item.id, to: item.to, label, icon: item.icon, badge, badgeRed };
    }),
  }));
}

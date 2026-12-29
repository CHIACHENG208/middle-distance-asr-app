import { Activity, BarChart3, CalendarDays, ClipboardCheck, Flag, HeartPulse, Settings, Trophy, Users } from 'lucide-react';
import { useLookOn } from '../../theme/look';

// 選單用的田徑圖示：實心、24×24，跟著文字顏色走。
// 外觀選項「田徑圖示」關掉時換回原本的線條圖示（old）。
const ICONS = {
  // 碼錶
  watch: { old: Users, art: <><path d="M10 1h4v2.6h-4z" /><path d="M18.2 4.2l2 2-1.7 1.7-2-2z" /><path fillRule="evenodd" d="M12 4.6a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm1.3 4v5.6h-2.6V8.6z" /></> },
  // 跑道
  oval: { old: CalendarDays, art: <path fillRule="evenodd" d="M7.5 4h9a8 8 0 0 1 0 16h-9a8 8 0 0 1 0-16zm0 2.2a5.8 5.8 0 0 0 0 11.6h9a5.8 5.8 0 0 0 0-11.6zm0 2a3.8 3.8 0 0 0 0 7.6h9a3.8 3.8 0 0 0 0-7.6z" /> },
  // 號碼布
  bib: { old: HeartPulse, art: <path fillRule="evenodd" d="M2 4h20v16H2zm2.2 2.1v1.5h1.5V6.1zm14.1 0v1.5h1.5V6.1zM4.2 16.4v1.5h1.5v-1.5zm14.1 0v1.5h1.5v-1.5zM8 8h3.2v8H8.9v-5.8H8zm5 0h3.5v8H13z" /> },
  // 頒獎台
  podium: { old: Trophy, art: <path d="M8.5 5h7v16h-7zM1 11h6.5v10H1zM16.5 14H23v7h-6.5z" /> },
  // 三條
  bars: { old: Settings, art: <path d="M2 5h20v3.2H2zM2 10.4h20v3.2H2zM2 15.8h20V19H2z" /> },
  // 紀錄表
  sheet: { old: ClipboardCheck, art: <path fillRule="evenodd" d="M4 3h16v18H4zm3 4v2h10V7zm0 4v2h10v-2zm0 4v2h6v-2z" /> },
  // 旗子
  flag: { old: Flag, art: <><path d="M4 2h2.6v20H4z" /><path d="M8 3h13l-3 5 3 5H8z" /></> },
  // 皮尺
  tape: { old: BarChart3, art: <path fillRule="evenodd" d="M1 8h22v9H1zm3 2v3h1.5v-3zm3.5 0v2H9v-2zm3.5 0v3h1.5v-3zm3.5 0v2H16v-2zm3.5 0v3h1.5v-3z" /> },
};

const make = (key, old = ICONS[key].old) => {
  const Old = old;
  function TrackIcon({ className = '', strokeWidth, big = '' }) {
    if (!useLookOn('icons')) return <Old className={className} strokeWidth={strokeWidth} />;
    return <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className={`${className} ${big}`}>{ICONS[key].art}</svg>;
  }
  TrackIcon.displayName = `TrackIcon(${key})`;
  return TrackIcon;
};

export const WatchIcon = make('watch');
export const TodayIcon = make('watch', Activity);
export const OvalIcon = make('oval');
export const BibIcon = make('bib');
export const PodiumIcon = make('podium');
export const BarsIcon = make('bars');
export const SheetIcon = make('sheet');
export const FlagIcon = make('flag');
export const TapeIcon = make('tape');

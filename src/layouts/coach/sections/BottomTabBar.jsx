import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import useGlassLens from '../../../components/common/useGlassLens';
import { lastSectionPage, useCoachSections } from './useCoachSections';

// 這幾頁自己有底部工具列，主要分頁收起來，讓出畫面；左上角選單一樣去得了每一頁
const HIDDEN_ON = ['/coach/weekly'];

// 手機底部 5 個分頁鈕：液態玻璃膠囊浮在內容上。
// 動畫：換分頁時鏡片像水滴滑過去；按下時按鈕會縮一下再彈回；往下捲時整條縮小讓出畫面，往上捲再展開。
export default function BottomTabBar() {
  const { pathname } = useLocation();
  return HIDDEN_ON.includes(pathname.replace(/\/$/, '')) ? null : <TabBar />;
}

function TabBar() {
  const { sections, active, teamAlertCount } = useCoachSections();
  const activeIndex = sections.findIndex((s) => s.id === active?.id);
  const { containerRef, lens } = useGlassLens(activeIndex);
  const minimized = useMinimizeOnScroll();

  return (
    <nav
      ref={containerRef}
      data-guide="nav"
      data-guide-bar="bottom"
      aria-label="教練主要分頁"
      className={`liquid-glass glass-bar no-print fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom,0px)+0.5rem)] z-40 grid grid-cols-5 gap-0.5 rounded-full p-1 lg:hidden${
        minimized ? ' is-minimized' : ''
      }`}
    >
      {lens}
      {sections.map((section) => {
        const Icon = section.icon;
        const isActive = active?.id === section.id;
        const to = lastSectionPage(section.id) || section.items[0]?.to || '/coach/overview';
        const badge = section.id === 'today' && teamAlertCount > 0 ? teamAlertCount : null;
        return (
          <Link
            key={section.id}
            to={to}
            data-lens-item
            aria-current={isActive ? 'page' : undefined}
            className={`glass-item relative z-10 flex min-h-[3.25rem] flex-col items-center justify-center gap-0.5 rounded-full text-[0.625rem] font-semibold ${
              isActive ? 'text-track' : 'text-ink/70'
            }`}
          >
            <Icon className="h-6 w-6" strokeWidth={isActive ? 2.4 : 1.8} />
            <span className="glass-label nav-label">{section.title}</span>
            {badge !== null && (
              <span className="absolute right-[calc(50%-1.4rem)] top-1 min-w-[1.125rem] rounded-full bg-track px-1 text-center text-[0.625rem] font-bold leading-[1.125rem] text-white">
                {badge}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

/** 往下捲超過一段距離就縮小，往上捲就展開（iOS 26 分頁列的行為） */
function useMinimizeOnScroll() {
  const [minimized, setMinimized] = useState(false);
  useEffect(() => {
    const main = document.querySelector('main');
    if (!main) return undefined;
    let last = main.scrollTop;
    const onScroll = () => {
      const now = main.scrollTop;
      const delta = now - last;
      if (Math.abs(delta) < 8) return;
      setMinimized(delta > 0 && now > 80);
      last = now;
    };
    main.addEventListener('scroll', onScroll, { passive: true });
    return () => main.removeEventListener('scroll', onScroll);
  }, []);
  return minimized;
}

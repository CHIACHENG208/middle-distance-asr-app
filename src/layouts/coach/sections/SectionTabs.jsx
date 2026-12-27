import { useEffect } from 'react';
import { NavLink, useLocation, useSearchParams } from 'react-router-dom';
import useGlassLens from '../../../components/common/useGlassLens';
import { rememberSectionPage, useCoachSections } from './useCoachSections';

// 頁首子分頁：同一個分頁底下的頁面在這裡切換。「選手」分頁切換時保留目前看的那位選手
// inline：寬螢幕放在頂端那一列裡，不自己佔一列
export default function SectionTabs({ inline = false }) {
  const { active } = useCoachSections();
  const { pathname, search } = useLocation();
  const [params] = useSearchParams();
  const who = params.get('who');

  const activeIndex = active ? active.items.findIndex((item) => pathname === item.to || pathname.startsWith(`${item.to}/`)) : -1;
  const { containerRef, lens } = useGlassLens(activeIndex);

  useEffect(() => {
    if (active) rememberSectionPage(active.id, `${pathname}${search}`);
  }, [active, pathname, search]);

  if (!active || active.items.length < 2) return null;

  // iOS 分段控制：液態玻璃膠囊裡一顆鏡片滑塊
  return (
    <nav aria-label={`${active.title}的頁面`} className={inline ? 'min-w-0' : 'no-print shrink-0 bg-paper px-3 pt-3 sm:px-4 lg:px-5'}>
      <div ref={containerRef} data-guide="pages" className={`liquid-glass glass-bar relative no-scrollbar flex max-w-full gap-0.5 rounded-full sm:overflow-x-auto p-1 sm:inline-flex ${inline ? 'tab-solid' : ''}`}>
        {lens}
        {active.items.map((item) => {
          const to = active.keepsWho && who && item.id !== 'testing' ? `${item.to}?who=${encodeURIComponent(who)}` : item.to;
          return (
            <NavLink
              key={item.to}
              to={to}
              data-lens-item
              className={({ isActive }) =>
                `glass-item relative z-10 flex min-h-9 min-w-0 flex-auto items-center justify-center gap-1 whitespace-nowrap rounded-full px-1 text-[0.8125rem] sm:px-3.5 transition sm:flex-none ${
                  isActive ? `font-semibold ${inline ? 'tab-on' : 'text-ink'}` : 'font-medium text-ink/70 hover:text-ink'
                }`
              }
            >
              {item.label}
              {item.badge !== null && (
                <span className="tab-badge min-w-[1.125rem] rounded-full bg-track px-1 text-center text-[0.625rem] font-bold leading-[1.125rem] text-white">{item.badge}</span>
              )}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}

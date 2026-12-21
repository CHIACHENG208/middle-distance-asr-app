import { useEffect } from 'react';
import { NavLink, useLocation, useSearchParams } from 'react-router-dom';
import { rememberSectionPage, useCoachSections } from './useCoachSections';

// 頁首子分頁：同一個分頁底下的頁面在這裡切換。「選手」分頁切換時保留目前看的那位選手
export default function SectionTabs() {
  const { active } = useCoachSections();
  const { pathname, search } = useLocation();
  const [params] = useSearchParams();
  const who = params.get('who');

  useEffect(() => {
    if (active) rememberSectionPage(active.id, `${pathname}${search}`);
  }, [active, pathname, search]);

  if (!active || active.items.length < 2) return null;

  // iOS 分段控制（Segmented Control）：灰色軌道裡一顆白色滑塊
  return (
    <nav aria-label={`${active.title}的頁面`} className="no-print shrink-0 bg-paper px-3 pt-3 sm:px-4 lg:px-5">
      <div className="no-scrollbar flex max-w-full gap-0.5 overflow-x-auto rounded-lg bg-subtle p-0.5 sm:inline-flex">
        {active.items.map((item) => {
          const to = active.keepsWho && who && item.id !== 'testing' ? `${item.to}?who=${encodeURIComponent(who)}` : item.to;
          return (
            <NavLink
              key={item.to}
              to={to}
              className={({ isActive }) =>
                `relative flex min-h-8 flex-1 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-sm px-3.5 text-[0.8125rem] transition sm:flex-none ${
                  isActive ? 'bg-surface font-semibold text-ink shadow-[0_1px_3px_rgb(0_0_0/0.12)]' : 'font-medium text-ink/70 hover:text-ink'
                }`
              }
            >
              {item.label}
              {item.badge !== null && (
                <span className="min-w-[1.125rem] rounded-full bg-track px-1 text-center text-[0.625rem] font-bold leading-[1.125rem] text-white">{item.badge}</span>
              )}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}

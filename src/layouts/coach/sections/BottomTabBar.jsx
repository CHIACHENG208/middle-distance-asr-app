import { Link } from 'react-router-dom';
import { lastSectionPage, useCoachSections } from './useCoachSections';

// 手機底部 5 個分頁鈕：不用再打開側欄選單找頁面
export default function BottomTabBar() {
  const { sections, active, teamAlertCount } = useCoachSections();
  return (
    <nav
      aria-label="教練主要分頁"
      className="ios-tabbar no-print fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 pb-[env(safe-area-inset-bottom,0px)] lg:hidden"
    >
      {sections.map((section) => {
        const Icon = section.icon;
        const isActive = active?.id === section.id;
        const to = lastSectionPage(section.id) || section.items[0]?.to || '/coach/overview';
        const badge = section.id === 'today' && teamAlertCount > 0 ? teamAlertCount : null;
        return (
          <Link
            key={section.id}
            to={to}
            aria-current={isActive ? 'page' : undefined}
            className={`relative flex min-h-[3.25rem] flex-col items-center justify-center gap-0.5 text-[0.625rem] font-semibold ${
              isActive ? 'text-track' : 'text-muted'
            }`}
          >
            <Icon className="h-6 w-6" strokeWidth={isActive ? 2.4 : 1.8} />
            {section.title}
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

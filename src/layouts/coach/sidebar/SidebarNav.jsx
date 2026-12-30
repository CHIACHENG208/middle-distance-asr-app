import { Link } from 'react-router-dom';
import { lastSectionPage, useCoachSections } from '../sections/useCoachSections';

// 側欄只列 5 個分頁；分頁底下的頁面在頁首子分頁切換
export default function SidebarNav({ collapsedView, onNavigate }) {
  const { sections, active, teamAlertCount } = useCoachSections();

  return (
    <nav data-guide="nav" aria-label="教練功能選單" className={`shrink-0 space-y-0.5 border-b border-line px-2 py-2`}>
      {sections.map((section) => {
        const Icon = section.icon;
        const isActive = active?.id === section.id;
        const to = lastSectionPage(section.id) || section.items[0]?.to;
        const badge = section.id === 'today' && teamAlertCount > 0 ? teamAlertCount : null;
        return (
          <Link
            key={section.id}
            to={to}
            title={section.hint}
            onClick={() => onNavigate?.()}
            aria-current={isActive ? 'page' : undefined}
            className={`relative flex items-center rounded-lg transition ${
              collapsedView ? 'min-h-[3.25rem] flex-col justify-center gap-0.5 px-1' : 'min-h-11 gap-2.5 px-2.5'
            } ${isActive ? 'bg-track text-white' : 'text-ink/80 hover:bg-subtle hover:text-ink'}`}
          >
            <Icon className={`shrink-0 ${collapsedView ? 'h-5 w-5' : 'h-4 w-4'}`} big="!h-6 !w-6" />
            {collapsedView ? <span className="text-[0.6875rem] font-bold leading-none">{section.title}</span> : (
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold leading-tight">{section.title}</span>
                <span className={`block truncate text-[0.6875rem] leading-tight ${isActive ? 'text-white/80' : 'text-muted'}`}>
                  {section.items.map((i) => i.label).join('・')}
                </span>
              </span>
            )}
            {badge !== null && (
              <span
                className={`rounded-full text-[0.6875rem] font-bold leading-none ${
                  isActive ? 'bg-white text-track' : 'bg-track text-white'
                } ${collapsedView ? 'absolute right-1 top-1 h-2 w-2 p-0' : 'min-w-[1.25rem] px-1.5 py-0.5 text-center'}`}
              >
                {collapsedView ? '' : badge}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

import { NavLink } from 'react-router-dom';
import { useApp } from '../../../contexts/AppContext';
import { useCopy } from '../../../features/site-copy/useCopy';
import { buildCoachNav } from '../coachNav';

// 側欄功能選單：依分組顯示，摺疊時只留圖示
export default function SidebarNav({ collapsedView, onNavigate }) {
  const { appConfig, teamSnapshots, fullPhysiology, coachProfile } = useApp();
  const t = useCopy();
  const sections = buildCoachNav({
    t,
    labels: appConfig?.custom_labels || {},
    teamAlertCount: teamSnapshots.filter((s) => s.phys.readinessEval.isAlert).length,
    currentHasAlert: Boolean(fullPhysiology?.readinessEval?.isAlert),
    isSuperAdmin: coachProfile?.role === 'super_admin',
  });

  return (
    <nav aria-label="教練功能選單" className="shrink-0 space-y-3 border-b border-white/10 p-2">
      {sections.map((section) => (
        <div key={section.id} className="space-y-0.5">
          {!collapsedView && (
            <div className="px-3 pb-0.5 pt-1 font-mono text-[0.625rem] font-bold tracking-wider text-white/45">
              {section.title}
            </div>
          )}
          {section.items.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                title={collapsedView ? item.label : undefined}
                onClick={() => onNavigate?.()}
                className={({ isActive }) =>
                  `relative flex items-center rounded-xs text-xs font-medium transition ${
                    collapsedView ? 'justify-center px-2 py-2.5' : 'justify-between px-3 py-2'
                  } ${
                    isActive ? 'bg-track font-bold text-white' : 'text-white/75 hover:bg-white/10 hover:text-white'
                  }`
                }
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="h-4 w-4 shrink-0" />
                  {!collapsedView && <span className="truncate">{item.label}</span>}
                </span>
                {item.badge !== null && (
                  <span
                    className={`rounded-xs font-mono text-[0.625rem] font-bold leading-none ${
                      collapsedView ? 'absolute right-1 top-1 h-2 w-2 p-0' : 'px-1.5 py-0.5'
                    } ${item.badgeRed ? 'bg-split text-ink' : 'bg-white/20 text-white'}`}
                  >
                    {collapsedView ? '' : item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

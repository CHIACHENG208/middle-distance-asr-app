import { useApp } from '../../../contexts/AppContext';
import { readLayoutSettings } from '../layoutSettings';
import SidebarBrand from './SidebarBrand';
import SidebarNav from './SidebarNav';
import SidebarAthletes from './SidebarAthletes';
import SidebarFooter from './SidebarFooter';

// 側欄組裝：摺疊狀態在這裡決定，四個區塊各自負責自己的畫面
export default function CoachSidebar({ forceExpanded = false, onNavigate }) {
  const { appConfig, updateAppConfig } = useApp();
  const { isCollapsed, layout } = readLayoutSettings(appConfig);
  const collapsedView = !forceExpanded && isCollapsed;

  const toggleCollapse = () => {
    updateAppConfig(
      { coach_ui_layout: { ...layout, sidebarMode: isCollapsed ? 'expanded' : 'collapsed' } },
      { silent: true }
    );
  };

  return (
    <div className="app-chrome flex h-full select-none flex-col overflow-hidden bg-paper text-ink">
      <SidebarBrand
        collapsedView={collapsedView}
        forceExpanded={forceExpanded}
        onToggleCollapse={toggleCollapse}
        onNavigate={onNavigate}
      />
      <div className="flex-1 min-h-0 overflow-y-auto flex flex-col">
        <SidebarNav collapsedView={collapsedView} onNavigate={onNavigate} />
        <SidebarAthletes collapsedView={collapsedView} onNavigate={onNavigate} />
      </div>
      <SidebarFooter collapsedView={collapsedView} forceExpanded={forceExpanded} onNavigate={onNavigate} />
    </div>
  );
}

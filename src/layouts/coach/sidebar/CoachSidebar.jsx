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
    <div className="flex h-full select-none flex-col bg-ink text-white">
      <SidebarBrand
        collapsedView={collapsedView}
        forceExpanded={forceExpanded}
        onToggleCollapse={toggleCollapse}
        onNavigate={onNavigate}
      />
      <SidebarNav collapsedView={collapsedView} onNavigate={onNavigate} />
      <SidebarAthletes collapsedView={collapsedView} onNavigate={onNavigate} />
      <SidebarFooter collapsedView={collapsedView} forceExpanded={forceExpanded} onNavigate={onNavigate} />
    </div>
  );
}

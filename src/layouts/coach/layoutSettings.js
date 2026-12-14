// 教練版面設定的讀取與尺寸對照。純函式，不含畫面。
export const SIDEBAR_WIDTH_CLASS = {
  expanded: 'w-64',
  narrow: 'w-[200px]',
  collapsed: 'w-16',
};

export const MAIN_PADDING_CLASS = {
  ultra_compact: 'p-2.5 lg:p-3',
  compact: 'p-4 lg:p-5',
  comfortable: 'p-5 lg:p-7',
};

export function readLayoutSettings(appConfig) {
  const layout = appConfig?.coach_ui_layout || {};
  const sidebarMode = layout.sidebarMode || 'expanded';
  const headerDensity = layout.headerDensity || 'compact';
  const tableDensity = layout.tableDensity || 'compact';
  const strip = (layout.dashboardWidgets || []).find((w) => w.id === 'athlete_strip');

  return {
    layout,
    sidebarMode,
    headerDensity,
    tableDensity,
    isCollapsed: sidebarMode === 'collapsed',
    showAthleteStrip: headerDensity !== 'hidden' && (strip ? strip.enabled !== false : true),
    sidebarWidthCls: SIDEBAR_WIDTH_CLASS[sidebarMode] || SIDEBAR_WIDTH_CLASS.expanded,
    mainPadCls: MAIN_PADDING_CLASS[tableDensity] || MAIN_PADDING_CLASS.compact,
  };
}

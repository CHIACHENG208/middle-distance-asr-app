import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  Edit3,
  FileCheck2,
  Gauge,
  HeartPulse,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Settings,
  Smartphone,
  Sun,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { GROUP_BADGE_DARK } from '../data/defaultGroups';
import { useApp } from '../contexts/AppContext';
import GroupedAthleteSidebar from '../components/GroupedAthleteSidebar';

const SIDEBAR_WIDTH_CLASS = {
  expanded: 'w-64', // 256px
  narrow: 'w-[200px]', // 200px
  collapsed: 'w-16', // 64px 僅圖示
};

const MAIN_PADDING_CLASS = {
  ultra_compact: 'p-2.5 lg:p-3',
  compact: 'p-4 lg:p-5',
  comfortable: 'p-5 lg:p-7',
};

export default function CoachLayout() {
  const {
    siteTitle,
    trainingGroups,
    currentGroup,
    teamSnapshots,
    currentAthlete,
    currentMetrics,
    fullPhysiology,
    appConfig,
    updateAppConfig,
    setSelectedAthleteId,
    setAthleteModalState,
    syncAthleteGarmin,
    syncingAthleteId,
    openSyncAuditDrawer,
    setLayoutStudioOpen,
    darkMode,
    setDarkMode,
    pwa,
    handleInstallClick,
    logout,
  } = useApp();

  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const layout = appConfig?.coach_ui_layout || {};
  const sidebarMode = layout.sidebarMode || 'expanded';
  const headerDensity = layout.headerDensity || 'compact';
  const tableDensity = layout.tableDensity || 'compact';
  const isCollapsed = sidebarMode === 'collapsed';

  const athleteStripWidget = (layout.dashboardWidgets || []).find(
    (w) => w.id === 'athlete_strip'
  );
  const showAthleteStrip =
    headerDensity !== 'hidden' && (athleteStripWidget ? athleteStripWidget.enabled !== false : true);

  const totalTeamAlerts = teamSnapshots.filter((s) => s.phys.readinessEval.isAlert).length;
  const currentHasAlert = fullPhysiology.readinessEval.isAlert;

  const navItems = [
    {
      to: '/coach/overview',
      label: '全隊戰情總覽',
      icon: Users,
      badge: totalTeamAlerts > 0 ? totalTeamAlerts : null,
      badgeRed: true,
    },
    { to: '/coach/workouts', label: '課表管理', icon: LayoutGrid },
    { to: '/coach/weekly', label: '週課表', icon: CalendarDays },
    { to: '/coach/analytics', label: '訓練分析', icon: BarChart3 },
    {
      to: '/coach/monitor',
      label: '生理監控',
      icon: HeartPulse,
      badge: currentHasAlert ? '!' : null,
      badgeRed: true,
    },
    { to: '/coach/glossary', label: '指標手冊', icon: BookOpen },
    { to: '/coach/settings', label: '網頁與系統設定', icon: Settings },
  ];

  const isCurrentSyncing = syncingAthleteId === currentAthlete?.id;
  const groupId = currentAthlete?.groupId || 'distance';
  const groupBadgeCls = GROUP_BADGE_DARK[currentGroup?.color] || GROUP_BADGE_DARK.blue;
  const spec = currentAthlete?.specialtyMetrics || {};
  const cnsStatusText =
    fullPhysiology.subjective.doms >= 3 || fullPhysiology.hrv.hrvStatus === 'red'
      ? 'CNS 疲勞注意'
      : 'CNS 正常';

  const toggleCollapseQuick = () => {
    updateAppConfig(
      {
        coach_ui_layout: {
          ...layout,
          sidebarMode: isCollapsed ? 'expanded' : 'collapsed',
        },
      },
      { silent: true }
    );
  };

  const renderSidebar = (forceExpanded = false) => {
    const collapsedView = !forceExpanded && isCollapsed;
    return (
      <div className="h-full flex flex-col bg-slate-900 text-slate-100 select-none">
        {/* 品牌標題列 */}
        <div
          className={`py-3.5 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0 ${
            collapsedView ? 'px-2.5 flex-col' : 'px-4'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center shrink-0 shadow-sm">
              <Gauge className="w-4 h-4 text-white" />
            </div>
            {!collapsedView && (
              <div className="min-w-0">
                <div className="text-xs font-extrabold leading-tight truncate text-white">
                  {siteTitle}
                </div>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-600/30 text-blue-200 border border-blue-500/30">
                    教練端
                  </span>
                  {!pwa.isOnline && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200">
                      <WifiOff className="w-2.5 h-2.5" />
                      離線
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>

          {!forceExpanded ? (
            <button
              type="button"
              onClick={toggleCollapseQuick}
              className="hidden lg:inline-flex p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              title={collapsedView ? '展開側邊選單' : '摺疊為圖示選單'}
            >
              {collapsedView ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              aria-label="關閉選單"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* 主功能選單 */}
        <nav className="p-2 space-y-1 border-b border-slate-800 shrink-0">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                title={collapsedView ? item.label : undefined}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `relative flex items-center ${
                    collapsedView ? 'justify-center px-2 py-2.5' : 'justify-between px-3 py-2'
                  } rounded-lg text-xs font-bold transition ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`
                }
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="w-4 h-4 shrink-0" />
                  {!collapsedView && <span className="truncate">{item.label}</span>}
                </span>
                {item.badge !== null && item.badge !== undefined && (
                  <span
                    className={`${
                      collapsedView ? 'absolute top-1 right-1 w-2 h-2 p-0' : 'px-1.5 py-0.5'
                    } rounded-full text-[10px] font-extrabold leading-none ${
                      item.badgeRed ? 'bg-rose-500 text-white' : 'bg-amber-400 text-slate-950'
                    }`}
                  >
                    {collapsedView ? '' : item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* 分組可摺疊選手列表（摺疊圖示模式下改顯示選手姓氏圓標快選） */}
        {collapsedView ? (
          <div className="flex-1 overflow-y-auto py-2 px-1.5 space-y-1.5">
            {teamSnapshots.map(({ athlete, phys }) => {
              const selected = athlete.id === currentAthlete?.id;
              return (
                <button
                  key={athlete.id}
                  type="button"
                  onClick={() => setSelectedAthleteId(athlete.id)}
                  title={`${athlete.name}（準備度 ${phys.readinessEval.readinessScore}/100）`}
                  className={`relative w-full h-9 rounded-lg font-extrabold text-xs flex items-center justify-center transition ${
                    selected
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {athlete.name.slice(0, 2)}
                  {phys.readinessEval.isAlert && (
                    <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-rose-500" />
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          <GroupedAthleteSidebar
            groups={trainingGroups}
            teamSnapshots={teamSnapshots}
            selectedAthleteId={currentAthlete?.id}
            onSelectAthlete={(id) => {
              setSelectedAthleteId(id);
              setMobileMenuOpen(false);
            }}
            onAddAthlete={() => {
              setMobileMenuOpen(false);
              setAthleteModalState({ open: true, athlete: null });
            }}
          />
        )}

        {/* 底部快速工具列 */}
        <div className="p-2 border-t border-slate-800 space-y-1.5 shrink-0">
          {!collapsedView && (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                navigate('/athlete/today');
              }}
              className="w-full h-8 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-bold text-cyan-300 flex items-center justify-center gap-1.5 transition"
            >
              <Smartphone className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">預覽選手端介面</span>
            </button>
          )}

          <div className={`grid ${collapsedView ? 'grid-cols-1' : 'grid-cols-3'} gap-1`}>
            <button
              type="button"
              onClick={() => setDarkMode((v) => !v)}
              className="h-8 rounded-lg bg-slate-800/80 hover:bg-slate-800 text-slate-300 flex items-center justify-center"
              title={darkMode ? '切換淺色主題' : '切換深色主題'}
            >
              {darkMode ? (
                <Sun className="w-3.5 h-3.5 text-amber-300" />
              ) : (
                <Moon className="w-3.5 h-3.5" />
              )}
            </button>
            {!collapsedView && (
              <button
                type="button"
                onClick={handleInstallClick}
                className="h-8 rounded-lg bg-slate-800/80 hover:bg-slate-800 text-slate-300 flex items-center justify-center text-[11px] font-bold"
                title="安裝離線捷徑"
              >
                PWA
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                logout();
                navigate('/login');
              }}
              className="h-8 rounded-lg bg-slate-800/80 hover:bg-rose-900/50 text-slate-300 hover:text-rose-200 flex items-center justify-center"
              title="切換身分 / 登出"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  };

  const desktopSidebarWidth =
    SIDEBAR_WIDTH_CLASS[sidebarMode] || SIDEBAR_WIDTH_CLASS.expanded;
  const mainPadCls = MAIN_PADDING_CLASS[tableDensity] || MAIN_PADDING_CLASS.compact;

  return (
    <div className="flex h-screen w-full bg-slate-50 overflow-hidden">
      {/* 桌機版左側選單（支援 256px / 200px / 64px 摺疊） */}
      <aside
        className={`no-print hidden lg:block ${desktopSidebarWidth} shrink-0 border-r border-slate-800 transition-all duration-150`}
      >
        {renderSidebar(false)}
      </aside>

      {/* 手機／平板滑出式側邊選單 */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[82vw] h-full shadow-2xl">
            {renderSidebar(true)}
          </aside>
        </div>
      )}

      {/* 右側全寬主工作區 */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {currentAthlete && showAthleteStrip ? (
          <header
            className={`no-print bg-slate-900 text-white px-4 lg:px-5 ${
              headerDensity === 'full' ? 'py-3' : 'py-2'
            } border-b border-slate-800 shrink-0`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
              <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  className="lg:hidden p-1.5 -ml-1 rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700"
                  aria-label="開啟功能選單"
                >
                  <Menu className="w-4 h-4" />
                </button>

                <span className="text-sm font-extrabold tracking-tight">
                  {currentAthlete.name}
                  {currentAthlete.grade && (
                    <span className="ml-1 text-[11px] font-semibold text-slate-400">
                      {currentAthlete.grade}
                    </span>
                  )}
                </span>

                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${groupBadgeCls}`}
                >
                  {currentGroup?.name || '中長跑組'} · {currentAthlete.mainEvent}
                </span>

                {currentAthlete.mssStatus === 'estimated' && (
                  <span
                    className="hidden xl:inline px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-400/30 text-[10px] font-bold"
                    title="尚未完成 30m 飛躍跑實測，目前採用預設估計值"
                  >
                    MSS 待補測
                  </span>
                )}

                {/* 依組別動態呈現核心指標 */}
                {groupId === 'sprint' ? (
                  <>
                    <span className="hidden sm:inline px-2 py-0.5 rounded bg-slate-800 text-rose-300 font-semibold">
                      MSS {currentMetrics.mss.toFixed(2)} m/s
                    </span>
                    <span className="hidden md:inline px-2 py-0.5 rounded bg-slate-800 text-violet-300 font-semibold">
                      30m飛躍 {spec.fly30m || currentAthlete.mssValue}s
                    </span>
                    {fullPhysiology.biomechanics.gctMs > 0 && (
                      <span className="hidden sm:inline px-2 py-0.5 rounded bg-slate-800 text-cyan-300 font-semibold">
                        GCT {fullPhysiology.biomechanics.gctMs} ms
                      </span>
                    )}
                    <span className="hidden lg:inline px-2 py-0.5 rounded bg-slate-800 text-amber-200 font-semibold">
                      {cnsStatusText}
                    </span>
                  </>
                ) : groupId === 'jumps' ? (
                  <>
                    <span className="hidden sm:inline px-2 py-0.5 rounded bg-slate-800 text-amber-300 font-semibold">
                      助跑 MSS {spec.approachMss || currentMetrics.mss.toFixed(2)} m/s
                    </span>
                    <span className="hidden md:inline px-2 py-0.5 rounded bg-slate-800 text-emerald-300 font-semibold">
                      LSS {fullPhysiology.biomechanics.effectiveLss ?? '--'} kN/m
                    </span>
                    {spec.rsi && (
                      <span className="hidden sm:inline px-2 py-0.5 rounded bg-slate-800 text-cyan-300 font-semibold">
                        RSI {spec.rsi}
                      </span>
                    )}
                    <span className="hidden lg:inline px-2 py-0.5 rounded bg-slate-800 text-rose-200 font-semibold">
                      {cnsStatusText} · DOMS {fullPhysiology.subjective.doms}/5
                    </span>
                  </>
                ) : (
                  <>
                    <span className="hidden sm:inline px-2 py-0.5 rounded bg-slate-800 text-emerald-300 font-semibold">
                      MAS {currentMetrics.mas.toFixed(2)} m/s ({currentMetrics.masPaceKm})
                    </span>
                    <span className="hidden md:inline px-2 py-0.5 rounded bg-slate-800 text-violet-300 font-semibold">
                      MSS {currentMetrics.mss.toFixed(2)} m/s
                    </span>
                    <span className="hidden sm:inline px-2 py-0.5 rounded bg-slate-800 text-cyan-300 font-semibold">
                      ASR {currentMetrics.asr.toFixed(2)} m/s
                    </span>
                  </>
                )}

                {headerDensity === 'full' &&
                  Array.isArray(currentAthlete.personalBests) &&
                  currentAthlete.personalBests.length > 0 && (
                    <span className="hidden lg:inline text-[11px] text-slate-300">
                      PB：{currentAthlete.personalBests.map((p) => `${p.event} ${p.mark}`).join(' / ')}
                    </span>
                  )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`px-2 py-0.5 rounded font-extrabold ${
                    fullPhysiology.readinessEval.isAlert
                      ? 'bg-rose-500/20 text-rose-200 border border-rose-400/30'
                      : fullPhysiology.readinessEval.verdictStatus === 'normal'
                        ? 'bg-blue-500/20 text-blue-200 border border-blue-400/30'
                        : 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                  }`}
                >
                  準備度 {fullPhysiology.readinessEval.readinessScore}/100
                </span>

                {headerDensity === 'full' && (
                  <span className="hidden md:inline text-slate-300 text-[11px]">
                    CTL <strong className="text-white">{fullPhysiology.pmc.ctl}</strong> | ATL{' '}
                    <strong className="text-white">{fullPhysiology.pmc.atl}</strong> | ACWR{' '}
                    <strong className="text-white">{fullPhysiology.pmc.acwr.toFixed(2)}</strong> | HRV{' '}
                    <strong className="text-white">
                      {fullPhysiology.hrv.hasMeasuredHrv !== false
                        ? `${fullPhysiology.hrv.todayRmssd}ms`
                        : '--'}
                    </strong>
                  </span>
                )}

                <button
                  type="button"
                  disabled={isCurrentSyncing}
                  onClick={() => syncAthleteGarmin(currentAthlete.id)}
                  className="inline-flex items-center gap-1 px-2.5 h-7 rounded-md bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold disabled:opacity-60"
                  title="透過 Intervals.icu 同步 Garmin 手錶活動與 HRV"
                >
                  <RefreshCw className={`w-3 h-3 ${isCurrentSyncing ? 'animate-spin' : ''}`} />
                  <span className="hidden sm:inline">
                    {isCurrentSyncing ? '同步中...' : '同步手錶'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => openSyncAuditDrawer(currentAthlete.id)}
                  className="inline-flex items-center gap-1 px-2 h-7 rounded-md bg-white/10 hover:bg-white/20 text-slate-100 text-[11px] font-bold"
                  title="開啟手錶匯入明細與正確性檢核報告"
                >
                  <FileCheck2 className="w-3 h-3 text-cyan-300" />
                  <span className="hidden xl:inline">檢核報告</span>
                </button>

                <button
                  type="button"
                  onClick={() => setAthleteModalState({ open: true, athlete: currentAthlete })}
                  className="inline-flex items-center gap-1 px-2 h-7 rounded-md bg-white/10 hover:bg-white/20 text-white text-[11px] font-bold"
                  title="編輯選手個人資料、組別、PB 與 Intervals.icu 綁定"
                >
                  <Edit3 className="w-3 h-3" />
                  <span className="hidden xl:inline">選手資料</span>
                </button>

                <button
                  type="button"
                  onClick={() => setLayoutStudioOpen(true)}
                  className="inline-flex items-center gap-1 px-2.5 h-7 rounded-md bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/30 text-cyan-200 text-[11px] font-extrabold"
                  title="自訂工作區版面、元件排序、表格欄位與準備度門檻"
                >
                  <LayoutDashboard className="w-3 h-3" />
                  <span className="hidden sm:inline">自訂工作區</span>
                </button>
              </div>
            </div>
          </header>
        ) : (
          /* 當教練將頂部狀態條設為「隱藏」時，僅保留極簡浮動工具鈕以隨時喚回自訂工作區 */
          <div className="no-print bg-slate-900 text-white px-3 py-1.5 border-b border-slate-800 flex items-center justify-between text-xs shrink-0">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-1 rounded bg-slate-800 text-slate-200"
              >
                <Menu className="w-4 h-4" />
              </button>
              <span className="font-bold text-slate-300">
                {currentAthlete?.name}（{currentGroup?.short_name}）
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => openSyncAuditDrawer(currentAthlete?.id)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-[11px] font-bold"
              >
                <FileCheck2 className="w-3 h-3 text-cyan-300" />
                檢核報告
              </button>
              <button
                type="button"
                onClick={() => setLayoutStudioOpen(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/30 text-cyan-200 text-[11px] font-extrabold"
              >
                <LayoutDashboard className="w-3 h-3" />
                自訂工作區
              </button>
            </div>
          </div>
        )}

        {/* 全寬主內容區 */}
        <main className={`flex-1 overflow-y-auto ${mainPadCls}`}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}

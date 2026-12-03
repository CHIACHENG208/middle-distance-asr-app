import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  BarChart3,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  Gauge,
  LogOut,
  Megaphone,
  Moon,
  Sun,
} from 'lucide-react';
import { GROUP_BADGE_DARK } from '../data/defaultGroups';
import { useApp } from '../contexts/AppContext';

export default function AthleteLayout() {
  const {
    siteTitle,
    currentAthlete,
    currentGroup,
    athletes,
    setSelectedAthleteId,
    session,
    appConfig,
    darkMode,
    setDarkMode,
    logout,
  } = useApp();
  const navigate = useNavigate();

  const isCoachPreview = session?.role === 'coach';
  const announcement = appConfig?.athlete_ui?.announcement?.trim();
  const groupBadgeCls = GROUP_BADGE_DARK[currentGroup?.color] || GROUP_BADGE_DARK.blue;

  // 底部 5 分頁導覽（置中突顯「快速回報」）
  const tabs = [
    { to: '/athlete/today', label: '今日狀態', icon: Activity },
    { to: '/athlete/plan', label: '本週課表', icon: CalendarDays },
    { to: '/athlete/checkin', label: '快速回報', icon: ClipboardCheck, featured: true },
    { to: '/athlete/analytics', label: '訓練分析', icon: BarChart3 },
    { to: '/athlete/glossary', label: '指標手冊', icon: BookOpen },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* 教練預覽提示條（僅教練預覽可見，選手無法看到隊友切換） */}
      {isCoachPreview && (
        <div className="bg-blue-700 text-white px-4 py-2 text-xs flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-extrabold">教練預覽選手端模式</span>
            <select
              value={currentAthlete?.id || ''}
              onChange={(e) => setSelectedAthleteId(e.target.value)}
              className="h-7 px-2 rounded bg-blue-800 border border-blue-500 text-white text-xs font-bold outline-none"
            >
              {athletes.map((a) => (
                <option key={a.id} value={a.id}>
                  檢視：{a.name} ({a.mainEvent})
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={() => navigate('/coach/workouts')}
            className="inline-flex items-center gap-1 px-2.5 h-7 rounded bg-white text-blue-800 font-extrabold hover:bg-blue-50"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            返回教練後台
          </button>
        </div>
      )}

      {/* 頂部列（放寬至 max-w-3xl 兼顧手機與桌機檢視） */}
      <header className="sticky top-0 z-30 bg-slate-900 text-white border-b border-slate-800">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-blue-600 flex items-center justify-center shrink-0">
              <Gauge className="w-4 h-4 text-white" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-extrabold leading-tight truncate">
                {siteTitle}
              </div>
              <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-slate-300 truncate">
                <span className="font-bold text-white">{currentAthlete?.name}</span>
                <span className={`px-1.5 py-0 rounded border text-[10px] font-bold ${groupBadgeCls}`}>
                  {currentGroup?.short_name || '中長跑'}
                </span>
                <span>{currentAthlete?.mainEvent}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setDarkMode((v) => !v)}
              className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center"
              title="切換深色／淺色外觀"
            >
              {darkMode ? (
                <Sun className="w-4 h-4 text-amber-300" />
              ) : (
                <Moon className="w-4 h-4 text-slate-200" />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                logout();
                navigate('/login');
              }}
              className="w-8 h-8 rounded-lg bg-white/10 hover:bg-rose-600/80 flex items-center justify-center"
              title="切換身分 / 登出"
            >
              <LogOut className="w-4 h-4 text-slate-200" />
            </button>
          </div>
        </div>
      </header>

      {/* 教練公告橫幅（由 app_config.athlete_ui.announcement 動態控制） */}
      {announcement && (
        <div className="bg-amber-50 border-b border-amber-200">
          <div className="max-w-3xl mx-auto px-4 py-2 flex items-start gap-2 text-xs text-amber-950 font-semibold">
            <Megaphone className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span>{announcement}</span>
          </div>
        </div>
      )}

      {/* 主內容捲動區（放寬至 max-w-3xl） */}
      <main className="flex-1 w-full max-w-3xl mx-auto px-3.5 sm:px-5 pt-4 pb-24">
        <Outlet />
      </main>

      {/* 固定底部 5 分頁導覽列（390px 手機寬度零擠壓） */}
      <nav className="fixed bottom-0 inset-x-0 z-40 bg-white border-t border-slate-200 shadow-lg">
        <div className="max-w-3xl mx-auto grid grid-cols-5 h-16">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <NavLink
                key={tab.to}
                to={tab.to}
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center gap-0.5 px-1 text-[10px] sm:text-[11px] font-bold transition ${
                    isActive
                      ? 'text-blue-600 bg-blue-50/50'
                      : 'text-slate-500 hover:text-slate-900'
                  }`
                }
              >
                {({ isActive }) =>
                  tab.featured ? (
                    <>
                      <span
                        className={`w-9 h-9 -mt-3 rounded-full flex items-center justify-center shadow-md border-2 border-white transition ${
                          isActive
                            ? 'bg-blue-700 text-white'
                            : 'bg-blue-600 text-white hover:bg-blue-700'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </span>
                      <span className={isActive ? 'text-blue-700 font-extrabold' : 'text-blue-600 font-extrabold'}>
                        {tab.label}
                      </span>
                    </>
                  ) : (
                    <>
                      <Icon className="w-[18px] h-[18px]" />
                      <span className="truncate">{tab.label}</span>
                    </>
                  )
                }
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

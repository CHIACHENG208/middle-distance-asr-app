import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  BarChart3,
  CalendarDays,
  ClipboardCheck,
  FileText,
  Flag,
  Gauge,
  HelpCircle,
  LogOut,
  Megaphone,
  Moon,
  Sun,
  Trophy,
} from 'lucide-react';
import { NON_MEDICAL_NOTICE } from '../constants/legalTexts';
import { useApp } from '../contexts/AppContext';
import { useCopy } from '../features/site-copy/useCopy';
import CompetitionCountdownBanner from '../components/common/CompetitionCountdownBanner';
import FontScalePicker from '../components/common/FontScalePicker';
import OfflineSyncBar from '../components/common/OfflineSyncBar';
import { filterCompetitionsForScope } from '../features/periodization/customPeriodBlocks';
import { useFontScale } from '../theme/useFontScale';

export default function AthleteLayout() {
  const {
    siteTitle,
    trainingGroups,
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
  const location = useLocation();
  const isStadiumRoute = location?.pathname?.startsWith('/athlete/race');
  const t = useCopy();
  const [swUpdatePending, setSwUpdatePending] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onPending = () => setSwUpdatePending(true);
    window.addEventListener('mdjh-sw-update-pending', onPending);
    return () => window.removeEventListener('mdjh-sw-update-pending', onPending);
  }, []);

  const isCoachPreview = session?.role === 'coach';
  const announcement = appConfig?.athlete_ui?.announcement?.trim();
  useFontScale('athlete', appConfig?.font_scale, { apply: true });

  // 頂部單行 6 等分主導覽（避開 iOS 底部 Home Indicator 與右下角浮水印遮蔽）
  const tabs = [
    { to: '/athlete/today', label: t('athlete.nav.today'), icon: Activity },
    { to: '/athlete/plan', label: t('athlete.nav.plan'), icon: CalendarDays },
    { to: '/athlete/checkin', label: t('athlete.nav.checkin'), icon: ClipboardCheck, featured: true },
    { to: '/athlete/race', label: t('athlete.nav.race'), icon: Flag },
    { to: '/athlete/team', label: t('athlete.nav.team'), icon: Trophy },
    { to: '/athlete/analytics', label: t('athlete.nav.analytics'), icon: BarChart3 },
  ];

  return (
    <div
      data-theme={isStadiumRoute ? 'stadium' : undefined}
      className="min-h-[100dvh] bg-paper text-ink flex flex-col"
    >
      {/* 教練預覽提示條（僅教練預覽可見，選手無法看到隊友切換） */}
      {isCoachPreview && (
        <div className="bg-track text-white px-4 safe-top pb-2 text-xs flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[0.6875rem] font-bold uppercase tracking-wider">
              教練預覽
            </span>
            <select
              value={currentAthlete?.id || ''}
              onChange={(e) => setSelectedAthleteId(e.target.value)}
              className="h-8 px-2 rounded-xs bg-ink border border-white/25 text-white text-xs font-bold outline-none max-w-[230px]"
            >
              {(trainingGroups || []).map((grp) => {
                const members = athletes.filter((a) => (a.groupId || 'distance') === grp.id);
                if (members.length === 0) return null;
                return (
                  <optgroup key={grp.id} label={`${grp.name} (${members.length})`}>
                    {members.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.classSeat ? `[${a.classSeat}] ` : ''}
                        {a.name} ({a.grade || ''} · {a.mainEvent})
                      </option>
                    ))}
                  </optgroup>
                );
              })}
            </select>
          </div>
          <button
            type="button"
            onClick={() => navigate('/coach/overview')}
            className="inline-flex items-center gap-1 px-2.5 min-h-[34px] rounded-xs bg-surface text-ink font-bold hover:bg-paper"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {t('athlete.layout.backToCoach')}
          </button>
        </div>
      )}

      {/* Sticky 頂部容器：深色頂欄（含 iOS Safe Area 下推）＋ 5 等分主分頁導覽列 */}
      <div className="sticky top-0 z-40">
        <header className="bg-ink text-white border-b border-white/10">
          <div className="track-lane-bar" />
          <div
            className={`max-w-3xl mx-auto px-3.5 sm:px-4 ${
              isCoachPreview ? 'pt-2.5' : 'safe-top'
            } pb-2.5 flex items-center justify-between gap-2`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xs bg-track flex items-center justify-center shrink-0">
                <Gauge className="w-4 h-4 text-white" />
              </div>
              <div className="min-w-0">
                <div className="font-editorial-title text-sm font-bold leading-tight truncate">
                  {siteTitle}
                </div>
                <div className="flex items-center gap-1.5 mt-0.5 font-mono text-[0.6875rem] text-white/75 truncate">
                  <span className="font-bold text-white">{currentAthlete?.name}</span>
                  <span className="px-1.5 py-0 rounded-xs border border-white/25 text-[0.625rem] font-bold text-split">
                    {currentGroup?.short_name || '中長跑'}
                  </span>
                  <span>{currentAthlete?.mainEvent}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <Link
                to="/athlete/glossary"
                className="w-9 h-9 min-h-[36px] rounded-xs bg-white/10 hover:bg-white/20 flex items-center justify-center"
                title={t('athlete.nav.glossary')}
                aria-label={t('athlete.nav.glossary')}
              >
                <HelpCircle className="w-4 h-4 text-white/85" />
              </Link>
              <FontScalePicker side="athlete" fontScaleConfig={appConfig?.font_scale} className="w-9 h-9" />
              <button
                type="button"
                onClick={() => setDarkMode((v) => !v)}
                className="w-9 h-9 min-h-[36px] rounded-xs bg-white/10 hover:bg-white/20 flex items-center justify-center"
                title="切換深色／淺色外觀"
                aria-label="切換深色或淺色外觀"
              >
                {darkMode ? (
                  <Sun className="w-4 h-4 text-split" />
                ) : (
                  <Moon className="w-4 h-4 text-white/85" />
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  logout();
                  navigate('/login');
                }}
                className="min-h-[36px] h-9 px-2.5 rounded-xs bg-white/10 hover:bg-track border border-white/20 flex items-center justify-center gap-1 text-xs font-bold text-white transition-colors"
                title="切換身分 / 登出"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span>{t('athlete.layout.switchUser')}</span>
              </button>
            </div>
          </div>
        </header>

        {/* 6 等分單行主分頁導覽列（緊貼頂欄下方，文字不折行） */}
        <nav
          aria-label="選手功能分頁"
          className="athlete-top-tabs bg-surface border-b-2 border-ink shadow-xs"
        >
          <div className="max-w-3xl mx-auto grid grid-cols-6 divide-x divide-line/60">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <NavLink
                  key={tab.to}
                  to={tab.to}
                  className={({ isActive }) =>
                    `relative min-w-0 overflow-hidden min-h-[46px] py-1.5 px-0.5 flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 text-[0.625rem] sm:text-xs font-bold transition ${
                      isActive
                        ? 'text-track bg-track-tint/70 shadow-[inset_0_-2.5px_0_0_#C83E2B]'
                        : tab.featured
                          ? 'text-ink hover:text-track bg-paper/60'
                          : 'text-muted hover:text-ink'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isActive || tab.featured ? 'text-track' : 'opacity-80'
                        }`}
                      />
                      <span className="max-w-full truncate leading-none tracking-tight">
                        {tab.label}
                      </span>
                    </>
                  )}
                </NavLink>
              );
            })}
          </div>
        </nav>
      </div>

      {/* 離線與待同步紀錄提示條 */}
      <OfflineSyncBar />

      {/* 賽季目標賽事倒數橫幅（僅顯示適用於本選手的目標賽事；比賽日分頁已有大計分板，不重複顯示） */}
      {!isStadiumRoute && (
        <CompetitionCountdownBanner
          competitions={filterCompetitionsForScope(appConfig?.competitions || [], {
            groupId: currentAthlete?.groupId || 'all',
            athleteIds: currentAthlete?.id ? [currentAthlete.id] : [],
          })}
        />
      )}

      {/* 教練公告橫幅（置於 sticky 外，進頁可見、下滑自然捲走） */}
      {announcement && (
        <div className="bg-sand-tint border-b border-sand/35">
          <div className="max-w-3xl mx-auto px-4 py-2 flex items-start gap-2 text-xs text-sand font-bold">
            <Megaphone className="w-4 h-4 text-track shrink-0 mt-0.5" />
            <span>{announcement}</span>
          </div>
        </div>
      )}

      {swUpdatePending && (
        <div className="bg-sand-tint border-b border-sand/40 px-4 py-2 text-xs text-ink flex items-center justify-between gap-2">
          <span className="font-bold">{t('athlete.layout.updateReady')}</span>
          <button
            type="button"
            onClick={() => {
              window.__MDJH_FORM_DIRTY__ = false;
              window.location.reload();
            }}
            className="px-2.5 h-7 rounded-xs bg-ink text-white font-bold shrink-0"
          >
            {t('athlete.layout.applyUpdate')}
          </button>
        </div>
      )}

      {/* 主內容捲動區（底部預留 safe-main-pb 避開 Home Indicator 與右下角浮水印） */}
      <main className="flex-1 w-full max-w-3xl mx-auto px-3.5 sm:px-5 pt-4 safe-main-pb">
        <Outlet />
        <footer className="no-print mt-8 pt-3 border-t border-line space-y-1.5 text-[0.6875rem] text-muted">
          <p className="leading-relaxed">{NON_MEDICAL_NOTICE}</p>
          <Link
            to="/legal"
            className="inline-flex items-center gap-1 font-bold text-ink hover:text-track underline"
          >
            <FileText className="w-3 h-3 text-track" />
            個人資料蒐集告知事項與非醫療聲明
          </Link>
        </footer>
      </main>
    </div>
  );
}

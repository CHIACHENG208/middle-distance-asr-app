import React, { useEffect, useLayoutEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, LogOut, Megaphone } from 'lucide-react';
import { FlagIcon, OvalIcon, PodiumIcon, SheetIcon, TapeIcon, TodayIcon } from '../components/ui/TrackIcons';
import { TrackOvalCadMark } from '../components/ui/TrackPrimitives';
import { NON_MEDICAL_NOTICE } from '../constants/legalTexts';
import { useApp } from '../contexts/AppContext';
import { useCopy } from '../features/site-copy/useCopy';
import CompetitionCountdownBanner from '../components/common/CompetitionCountdownBanner';
import FontScalePicker from '../components/common/FontScalePicker';
import ThemePicker from '../components/common/ThemePicker';
import useGlassLens from '../components/common/useGlassLens';
import OfflineSyncBar from '../components/common/OfflineSyncBar';
import { filterCompetitionsForScope } from '../features/periodization/customPeriodBlocks';
import GuideButton from '../features/guide/PageGuide';
import { activeTab } from '../features/guide/guideDom';
import { athleteGuide } from '../features/guide/guideFor';
import useMinimizeOnScroll from '../hooks/useMinimizeOnScroll';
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
    logout,
  } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const isTodayPage = location.pathname.startsWith('/athlete/today');
  const t = useCopy();
  const [swUpdatePending, setSwUpdatePending] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onPending = () => setSwUpdatePending(true);
    window.addEventListener('mdjh-sw-update-pending', onPending);
    return () => window.removeEventListener('mdjh-sw-update-pending', onPending);
  }, []);

  // 換頁就回到最上面，不然從很下面按「填回報」會直接落在表單中間
  useLayoutEffect(() => {
    window.scrollTo(0, 0); // 不能直接 return：新版 Chrome 會回傳 Promise，React 會當成清理函式
  }, [location.pathname]);

  const isCoachPreview = session?.role === 'coach';
  // 公告只放在「今天」，不要每一頁都占一塊
  const announcement = isTodayPage ? appConfig?.athlete_ui?.announcement?.trim() : '';
  useFontScale('athlete', appConfig?.font_scale, { apply: true });

  const tabs = [
    { to: '/athlete/today', label: t('athlete.nav.today'), icon: TodayIcon },
    { to: '/athlete/plan', label: t('athlete.nav.plan'), icon: OvalIcon },
    { to: '/athlete/checkin', label: t('athlete.nav.checkin'), icon: SheetIcon, featured: true },
    { to: '/athlete/race', label: t('athlete.nav.race'), icon: FlagIcon },
    { to: '/athlete/team', label: t('athlete.nav.team'), icon: PodiumIcon },
    { to: '/athlete/analytics', label: t('athlete.nav.analytics'), icon: TapeIcon },
  ];
  const activeTabIndex = tabs.findIndex((tab) => location.pathname.startsWith(tab.to));
  const { containerRef: tabsRef, lens: tabsLens } = useGlassLens(activeTabIndex);
  const minimized = useMinimizeOnScroll('window');

  return (
    <div
      className="min-h-[100dvh] bg-paper text-ink flex flex-col"
    >
      {/* 教練預覽提示條（僅教練預覽可見，選手無法看到隊友切換） */}
      {isCoachPreview && (
        <div className="bg-track text-white px-4 safe-top pb-2 text-xs flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[0.6875rem] font-bold">
              教練預覽
            </span>
            <select
              value={currentAthlete?.id || ''}
              onChange={(e) => setSelectedAthleteId(e.target.value)}
              className="h-10 px-2 rounded-xs bg-surface border border-line text-ink text-xs font-bold outline-none max-w-[230px]"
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
            className="btn-sub inline-flex h-10 items-center gap-1 px-3 rounded-xs bg-black/20 text-white font-bold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {t('athlete.layout.backToCoach')}
          </button>
        </div>
      )}

      {/* 黏在上面的只剩頂欄，主要分頁在底部 */}
      <div data-guide-bar="top" className="sticky top-0 z-40">
        <header className="top-chrome bg-paper text-ink">
          <div
            className={`max-w-3xl mx-auto px-3.5 sm:px-4 ${
              isCoachPreview ? 'pt-2.5' : 'safe-top'
            } pb-2.5 flex items-center justify-between gap-2`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <TrackOvalCadMark className="hidden h-6 w-12 shrink-0 text-track sm:block" />
              <div className="min-w-0">
                <div className="keep-line truncate text-base font-black leading-tight">{currentAthlete?.name || siteTitle}</div>
                <div className="mt-0.5 truncate text-xs leading-tight text-muted">{[currentGroup?.short_name, currentAthlete?.mainEvent].filter(Boolean).join(' ')}</div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <GuideButton
                watch={location.pathname}
                resolve={() => athleteGuide({ pathname: location.pathname, tab: activeTab(), t })}
                className="min-h-10 border border-line bg-surface text-ink hover:border-ink"
              />
              <span data-guide="tools" className="flex items-center gap-1.5">
              <FontScalePicker side="athlete" fontScaleConfig={appConfig?.font_scale} className="w-10 h-10" light />
              <ThemePicker placement="down" align="right" className="w-10 h-10" light />
              <button
                type="button"
                onClick={() => {
                  logout();
                  navigate('/login');
                }}
                className="h-10 px-3 rounded-xs tint-btn flex items-center justify-center gap-1 text-xs font-bold text-ink transition-colors"
                title="切換身分 / 登出"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span className="max-sm:sr-only">{t('athlete.layout.switchUser')}</span>
              </button>
              </span>
            </div>
          </div>
        </header>
      </div>

      {/* 離線與待同步紀錄提示條 */}
      <OfflineSyncBar />

      {/* 倒數只放在「今天」，其他頁不要每頁都占一條 */}
      {isTodayPage && (
        <CompetitionCountdownBanner
          competitions={filterCompetitionsForScope(appConfig?.competitions || [], {
            groupId: currentAthlete?.groupId || 'all',
            athleteIds: currentAthlete?.id ? [currentAthlete.id] : [],
          })}
        />
      )}

      {/* 教練公告橫幅（置於 sticky 外，進頁可見、下滑自然捲走） */}
      {announcement && (
        <div className="border-b border-line bg-surface">
          <div className="max-w-3xl mx-auto px-4 py-2 flex items-start gap-2 text-sm text-ink">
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
            className="btn-sub h-10 rounded-xs bg-ink px-4 text-white font-bold shrink-0"
          >
            {t('athlete.layout.applyUpdate')}
          </button>
        </div>
      )}

      {/* 主內容捲動區（底部留 safe-main-pb，最後一行才不會被分頁列蓋住） */}
      <main className="flex-1 w-full max-w-3xl mx-auto px-3.5 sm:px-5 pt-4 safe-main-pb">
        <Outlet />
        <footer className="no-print mt-8 pt-3 border-t border-line space-y-1.5 text-[0.6875rem] text-muted">
          <p className="leading-relaxed">{NON_MEDICAL_NOTICE}</p>
          <div className="flex flex-wrap gap-x-5">
            <Link to="/athlete/glossary" className="inline-flex min-h-11 items-center gap-1 font-bold text-ink hover:text-track underline">
              {t('athlete.nav.glossary')}
            </Link>
            <Link to="/legal" className="inline-flex min-h-11 items-center gap-1 font-bold text-ink hover:text-track underline">
              個人資料和使用說明
            </Link>
          </div>
        </footer>
      </main>

      {/* 主要分頁在手機底部，拇指按得到；浮在內容上的玻璃，選中那一格是主色 */}
      <nav
        ref={tabsRef}
        aria-label="選手功能分頁"
        data-guide="nav"
        data-guide-bar="bottom"
        className={`tab-solid liquid-glass glass-bar no-print fixed inset-x-2 bottom-bar z-40 mx-auto grid max-w-xl grid-cols-6 rounded-full p-1${minimized ? ' is-minimized' : ''}`}
      >
        {tabsLens}
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              data-lens-item
              className={({ isActive }) =>
                `glass-item relative z-10 flex min-h-[3.25rem] min-w-0 flex-col items-center justify-center gap-0.5 rounded-full px-0.5 text-[0.625rem] font-semibold ${isActive ? 'tab-on' : 'text-ink/80'}`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon className="h-[1.375rem] w-[1.375rem] shrink-0" strokeWidth={isActive ? 2.4 : 1.8} />
                  <span className="glass-label nav-label keep-line max-w-full truncate leading-tight tracking-tight">{tab.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}

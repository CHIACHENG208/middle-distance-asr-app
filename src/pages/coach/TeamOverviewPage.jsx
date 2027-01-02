import { useCallback, useMemo, useRef, useState } from 'react';
import { useArrival } from '../../hooks/useArrival';
import { useNavigate } from 'react-router-dom';
import { personPath } from '../../features/team-first/useFocusAthlete';
import { useAthletePanel } from '../../features/athlete-panel/AthletePanelHost';
import { useApp } from '../../contexts/AppContext';
import MoreMenu from '../../components/common/MoreMenu';
import DailyAttendanceCard from '../../components/coach/DailyAttendanceCard';
import CoachPushCenterModal from '../../components/coach/CoachPushCenterModal';
import CoachQuickCheckinModal from '../../components/coach/CoachQuickCheckinModal';
import { getWeekStartMonday } from '../../utils/weeklySheetsEngine';
import { addDaysToDateKey, todayTaipei } from '../../utils/taipeiDate';
import useMedia from '../../hooks/useMedia';
import { InTopBar, useTopBarSlot } from '../../layouts/coach/topbar/TopBarSlot';
import { useCopy } from '../../features/site-copy/useCopy';
import CoachTodoCard from '../../features/coach-todo/CoachTodoCard';
import DayPlan from '../../features/coach-home/DayPlan';
import LeaveStrip from '../../features/coach-home/LeaveStrip';
import SeasonLines from '../../features/coach-home/SeasonLines';
import SeasonStrip from '../../features/coach-home/SeasonStrip.jsx';
import WeekGlance from '../../features/coach-home/WeekGlance.jsx';
import CalendarGlance from '../../features/coach-home/CalendarGlance';
import FeedbackCard from '../../features/coach-home/FeedbackCard';
// 寫明 .jsx：同資料夾有 upcomingRaces.js，macOS 不分大小寫會抓錯檔
import UpcomingRaces from '../../features/coach-home/UpcomingRaces.jsx';
import HomeCard from '../../features/coach-home/HomeCard';
import HomeDisplay from '../../features/coach-home/HomeDisplay';
import { painFollowUps } from '../../features/coach-home/feedbackModel';
import { forVisible, groupIdOf, hiddenGroupIds, normalizeHomeSettings } from '../../features/coach-home/homeSettings';
import { useCoachInbox } from '../../features/coach-home/useCoachInbox';
import AttentionList, { FollowUpList } from './today/AttentionList';
import RosterFilters from './today/RosterFilters';
import RosterList from './today/RosterList';
import { buildRosterRows, filterRows, summarizeRoster } from './today/rosterModel';
import { usePainToday } from './today/usePainToday';
import { useLeaveLogs } from '../../services/leaveService';
import { buildActiveLeaveByAthlete } from '../../features/calendar/leaveModel';

const ATTENTION_PREVIEW = 6;

// 「今天」頁：電腦版一頁看完週期、課表、行事曆、回報、選手回饋、待辦和比賽，下面是全隊名單。
// 這裡只組裝，資料邏輯在 features/coach-home 和 today/rosterModel.js。排版在 styles/home.css 的 .home-flow
export default function TeamOverviewPage() {
  const [pushCenterOpen, setPushCenterOpen] = useState(false);
  const [proxyAthlete, setProxyAthlete] = useState(null);
  const {
    trainingGroups: allGroups,
    teamSnapshots: allSnapshots,
    athletes: everyone,
    workouts,
    weeklySheets,
    weeklyAssignments,
    setActiveWeekStart,
    getAthleteWeeklySheet,
    completedSessions,
    competitionResults,
    appConfig,
    updateAppConfig,
    setAthleteModalState,
    submitAthleteCheckin,
    savePain,
    syncTeamGarmin,
    setSelectedAthleteId,
    syncingAthleteId,
    showToast,
    coachProfile,
  } = useApp();
  const navigate = useNavigate();
  useArrival('overview', (job) => {
    if (job.push) setPushCenterOpen(true);
    if (job.proxy) setProxyAthlete(everyone.find((a) => a.id === job.proxy) || null);
  });
  const panel = useAthletePanel();
  const t = useCopy();
  const slot = useTopBarSlot();
  const roomy = useMedia('(min-width: 700px)'); // 手機放不下七天一排，整季進度、課表和行事曆換成直的排法
  const isPhysio = coachProfile?.role === 'physio';

  // 「首頁顯示」關掉的組別，這一頁的人數、待辦、比賽都不算進來
  const home = appConfig?.coach_ui_layout?.home;
  const hidden = useMemo(() => hiddenGroupIds(home, allGroups), [home, allGroups]);
  const off = useMemo(() => new Set(normalizeHomeSettings(home).hiddenBlocks), [home]);
  const trainingGroups = useMemo(() => allGroups.filter((g) => !hidden.has(g.id)), [allGroups, hidden]);
  const teamSnapshots = useMemo(() => (hidden.size ? allSnapshots.filter((s) => !hidden.has(groupIdOf(s.athlete))) : allSnapshots), [allSnapshots, hidden]);
  const saveHome = (next) => updateAppConfig({ coach_ui_layout: { home: next } }, { silent: true });

  const [pickedGroup, setGroupFilter] = useState('all');
  const groupFilter = hidden.has(pickedGroup) ? 'all' : pickedGroup;
  const [gradeFilter, setGradeFilter] = useState('all');
  const [alertOnly, setAlertOnly] = useState(false);
  const [missingOnly, setMissingOnly] = useState(false);

  const today = useMemo(() => todayTaipei(), []);
  const weekStart = useMemo(() => getWeekStartMonday(today), [today]);
  const thresholds = appConfig.thresholds;
  const standards = appConfig.qualifying_standards;

  const groupSnapshots = useMemo(
    () => (groupFilter === 'all' ? teamSnapshots : teamSnapshots.filter((s) => groupIdOf(s.athlete) === groupFilter)),
    [teamSnapshots, groupFilter]
  );
  const people = useMemo(() => groupSnapshots.map((s) => s.athlete), [groupSnapshots]);
  const shownGroups = useMemo(() => (groupFilter === 'all' ? trainingGroups : trainingGroups.filter((g) => g.id === groupFilter)), [trainingGroups, groupFilter]);
  const otherGroups = useMemo(() => new Set(allGroups.filter((g) => !shownGroups.includes(g)).map((g) => g.id)), [allGroups, shownGroups]);
  const competitions = useMemo(() => forVisible(appConfig?.competitions, otherGroups, people), [appConfig?.competitions, otherGroups, people]);
  const teamEvents = useMemo(() => forVisible(appConfig?.team_calendar_events, otherGroups, people), [appConfig?.team_calendar_events, otherGroups, people]);
  const examWeeks = useMemo(() => appConfig?.exam_weeks || [], [appConfig?.exam_weeks]);

  const pain = usePainToday(today);
  const { leaves: leaveLogs, failed: leaveFailed } = useLeaveLogs();
  const summary = useMemo(
    () => summarizeRoster(groupSnapshots, today, pain.byAthlete, leaveLogs),
    [groupSnapshots, today, pain.byAthlete, leaveLogs]
  );
  const inbox = useCoachInbox({ today, athletes: everyone, leaves: leaveLogs, enabled: !isPhysio });
  const inboxHere = useMemo(() => {
    const ids = new Set(people.map((a) => a.id));
    return { ...inbox, rows: inbox.rows.filter((r) => ids.has(r.athlete.id)) };
  }, [inbox, people]);
  const elsewhere = useMemo(() => inbox.rows.filter((r) => hidden.has(groupIdOf(r.athlete))).reduce((n, r) => n + r.waiting, 0), [inbox.rows, hidden]);

  const rosterInput = useMemo(
    () => ({ today, weekStart, workouts, getSheet: getAthleteWeeklySheet, competitionResults, standards, painByAthlete: pain.byAthlete, painLoaded: pain.loaded, leaveLogs }),
    [today, weekStart, workouts, getAthleteWeeklySheet, competitionResults, standards, pain.byAthlete, pain.loaded, leaveLogs]
  );
  const allRows = useMemo(() => buildRosterRows(groupSnapshots, rosterInput), [groupSnapshots, rosterInput]);
  // 沒顯示的組別有人要留意時還是要說一聲，不能因為關掉就看不到
  const hiddenSnapshots = useMemo(() => allSnapshots.filter((s) => hidden.has(groupIdOf(s.athlete))), [allSnapshots, hidden]);
  const alertsElsewhere = useMemo(() => buildRosterRows(hiddenSnapshots, rosterInput).filter((r) => r.attention).length, [hiddenSnapshots, rosterInput]);

  const attentionRows = useMemo(() => allRows.filter((r) => r.attention), [allRows]);
  const visibleRows = useMemo(
    () => filterRows(allRows, { groupFilter: 'all', gradeFilter, alertOnly, missingOnly }),
    [allRows, gradeFilter, alertOnly, missingOnly]
  );

  const leaveIds = useMemo(() => new Set(buildActiveLeaveByAthlete(leaveLogs, today).keys()), [leaveLogs, today]);
  const grades = useMemo(() => {
    const has = new Set(teamSnapshots.map((s) => s.athlete.grade).filter(Boolean));
    return ['國一', '國二', '國三', '公開'].filter((g) => has.has(g)).concat([...has].filter((g) => !['國一', '國二', '國三', '公開'].includes(g)));
  }, [teamSnapshots]);
  // 每個人都讀不到，是連線問題，說一次就好，不要每一列都寫
  const checkUnread = allRows.length > 0 && allRows.every((r) => r.athlete.todayCheck === undefined);

  const openPanel = panel?.openPanel;
  const order = useMemo(() => visibleRows.map((r) => r.athlete.id), [visibleRows]);
  const openMonitor = useCallback((athleteId) => (openPanel ? openPanel(athleteId, order) : navigate(personPath('/coach/monitor', athleteId))), [openPanel, order, navigate]);
  const rosterRef = useRef(null);
  // 名單在下面，按了要看得到結果
  const toggleMissing = () => {
    if (!missingOnly) requestAnimationFrame(() => rosterRef.current?.scrollIntoView({ block: 'start' }));
    setMissingOnly((v) => !v);
  };
  const editPlan = (athleteId) => {
    setSelectedAthleteId(athleteId);
    navigate(personPath('/coach/weekly', athleteId));
  };
  const openWeek = useCallback((week, sheetId = '') => {
    setActiveWeekStart(week);
    navigate(sheetId ? `/coach/weekly?sheet=${encodeURIComponent(sheetId)}` : '/coach/weekly');
  }, [setActiveWeekStart, navigate]);
  const openDay = useCallback((iso) => navigate(iso ? `/coach/calendar?date=${iso}` : '/coach/calendar'), [navigate]);

  const missingCount = allRows.filter((r) => r.reportStatus === 'missing' && !r.leaveInfo).length;
  const reported = allRows.filter((r) => r.reportStatus !== 'missing').length;
  // 今天還沒有人回報：先看昨天誰會痛
  const askYesterday = !attentionRows.length && reported === 0 && missingCount > 0;
  const yesterday = usePainToday(addDaysToDateKey(today, -1), { enabled: askYesterday });
  const followUps = useMemo(() => (askYesterday ? painFollowUps(people, yesterday.byAthlete) : []), [askYesterday, people, yesterday.byAthlete]);
  const painElsewhere = useMemo(() => (askYesterday && !alertsElsewhere ? painFollowUps(hiddenSnapshots.map((s) => s.athlete), yesterday.byAthlete).length : 0), [askYesterday, alertsElsewhere, hiddenSnapshots, yesterday.byAthlete]);
  const alertNote = alertsElsewhere ? `沒顯示的組別有 ${alertsElsewhere} 人要留意` : painElsewhere ? `沒顯示的組別有 ${painElsewhere} 人昨天會痛` : '';
  const elsewhereLine = alertNote ? <button type="button" onClick={() => navigate('/coach/monitor')} className="min-h-11 w-full border-t border-line px-4 text-left text-sm font-bold text-alert underline underline-offset-4">{alertNote}</button> : null;
  // 沒有人要留意時不留空卡，那句話寫在回報那一塊
  const quiet = attentionRows.length || followUps.length || alertNote || off.has('attention') || !allRows.length ? '' : !missingCount ? t('coach.today.allClear') : reported ? t('coach.today.partClear', { count: reported, missing: missingCount }) : t('coach.today.noReports');

  const todoShown = !isPhysio && !off.has('todo'); // 等同意的假單放待辦；沒有待辦才放在「請假」
  const headline = attentionRows.length ? `先看 ${attentionRows.length} 人` : t('coach.today.title');
  const noWatch = summary.total - summary.boundGarmin;
  const hiddenPeople = allGroups.filter((g) => hidden.has(g.id)).map((g) => ({ name: g.short_name || g.name, n: allSnapshots.filter((s) => groupIdOf(s.athlete) === g.id).length })).filter((g) => g.n);

  const actions = (
    <>
      {!isPhysio && <HomeDisplay settings={home} groups={allGroups} athletes={everyone} onChange={saveHome} />}
      <MoreMenu
        items={[
          { label: '推播通知', hint: '提醒未回報、發全隊公告', onClick: () => setPushCenterOpen(true) },
          {
            label: syncingAthleteId ? '手錶同步中…' : '全隊同步手錶',
            hint: '抓近 14 天 Garmin 紀錄',
            disabled: Boolean(syncingAthleteId),
            onClick: () => syncTeamGarmin(14),
          },
          { label: '全隊最佳成績', onClick: () => navigate('/coach/results') },
          { label: '新增選手', onClick: () => setAthleteModalState({ open: true, athlete: null }) },
        ]}
      />
    </>
  );

  return (
    <div className="home-wrap space-y-3.5">
      <CoachPushCenterModal
        open={pushCenterOpen}
        onClose={() => setPushCenterOpen(false)}
        athletes={allSnapshots.map((s) => s.athlete)}
        trainingGroups={allGroups}
        defaultGroupId={groupFilter}
        showToast={showToast}
      />
      {proxyAthlete && (
        <CoachQuickCheckinModal
          athlete={proxyAthlete}
          onSubmit={submitAthleteCheckin}
          onSavePain={savePain}
          showToast={showToast}
          onClose={() => setProxyAthlete(null)}
        />
      )}
      {/* 寬螢幕：按鈕放頂端那一列，這裡不佔高度 */}
      {slot ? (
        <InTopBar>{actions}</InTopBar>
      ) : (
        <header className="flex items-center justify-between gap-3">
          <h1 className="min-w-0 text-[1.625rem] font-black leading-tight text-ink">{headline}</h1>
          <div className="flex shrink-0 items-center gap-2">{actions}</div>
        </header>
      )}

      <div className="home-flow">
        {slot && <h1 className="sr-only">{t('coach.today.title')}</h1>}
        {roomy && !off.has('season') && (
          <SeasonStrip today={today} competitions={competitions} periodSettings={appConfig?.period_settings} sheets={weeklySheets} assignments={weeklyAssignments} athletes={people} groups={trainingGroups} groupId={groupFilter} onOpenWeek={openWeek} onOpenSeason={() => navigate('/coach/calendar')} />
        )}
        {!roomy && !off.has('season') && (
          <SeasonLines today={today} competitions={competitions} periodSettings={appConfig?.period_settings} sheets={weeklySheets} assignments={weeklyAssignments} athletes={people} groups={trainingGroups} groupId={groupFilter} onOpenWeek={openWeek} onOpenSeason={() => navigate('/coach/calendar')} />
        )}
        <DailyAttendanceCard
          teamSnapshots={groupSnapshots}
          completedSessions={completedSessions}
          trainingGroups={trainingGroups}
          leaveIds={leaveIds}
          today={today}
          note={quiet}
          missingOnly={missingOnly}
          onToggleMissing={toggleMissing}
          showToast={showToast}
        />
        {roomy && !off.has('week') && (
          <WeekGlance today={today} sheets={weeklySheets} assignments={weeklyAssignments} athletes={people} groups={shownGroups} workouts={workouts} competitions={competitions} examWeeks={examWeeks} teamEvents={teamEvents} onOpenWeek={openWeek} />
        )}
        {roomy && !off.has('calendar') && <CalendarGlance today={today} competitions={competitions} examWeeks={examWeeks} teamEvents={teamEvents} onOpenDay={openDay} />}
        {!off.has('attention') && attentionRows.length > 0 && (
          <AttentionList
            rows={roomy ? attentionRows : attentionRows.slice(0, ATTENTION_PREVIEW)}
            total={attentionRows.length}
            compact={roomy}
            footer={elsewhereLine}
            onOpen={openMonitor}
            onEditPlan={editPlan}
          />
        )}
        {!off.has('attention') && followUps.length > 0 && <FollowUpList people={followUps} footer={elsewhereLine} onOpen={openMonitor} />}
        {!off.has('attention') && !attentionRows.length && !followUps.length && elsewhereLine && <HomeCard block="attention" guide="attention" title="需要留意">{elsewhereLine}</HomeCard>}
        {!roomy && !(off.has('week') && off.has('calendar')) && (
          <DayPlan plans={!off.has('week')} calendar={!off.has('calendar')} today={today} sheets={weeklySheets} assignments={weeklyAssignments} athletes={people} groups={shownGroups} workouts={workouts} competitions={competitions} examWeeks={examWeeks} teamEvents={teamEvents} onOpenWeek={openWeek} onOpenDay={openDay} />
        )}
        {!isPhysio && !off.has('feedback') && (
          <FeedbackCard inbox={inboxHere} today={today} elsewhere={elsewhere} onOpenAthlete={openMonitor} onOpenAll={() => navigate('/coach/tracking?view=week')} onOpenConsent={() => navigate('/coach/tracking?only=noConsent')} showToast={showToast} />
        )}
        {todoShown && <CoachTodoCard today={today} leaves={leaveLogs} athletes={people} groups={shownGroups} competitions={competitions} inbox={inboxHere} withReplies={off.has('feedback')} />}
        {!off.has('races') && <UpcomingRaces competitions={competitions} today={today} groups={allGroups} onOpenAll={() => navigate('/coach/raceday')} onAdd={() => navigate('/coach/calendar')} />}
        {!off.has('leave') && (
          <LeaveStrip leaves={leaveLogs} people={people} everyone={everyone} today={today} failed={leaveFailed} withWaiting={!todoShown} canAnswer={!isPhysio} onOpenAthlete={openMonitor} onAdd={() => navigate('/coach/calendar?add=leave')} showToast={showToast} />
        )}
      </div>

      <section ref={rosterRef} className="field-sheet scroll-mt-2 overflow-hidden">
        <div data-guide="filters" className="flex flex-wrap items-center gap-x-1.5 gap-y-2.5 border-b border-line bg-paper px-4 py-3 sm:justify-between sm:gap-3">
          <RosterFilters
            trainingGroups={trainingGroups}
            groupFilter={groupFilter}
            setGroupFilter={setGroupFilter}
            gradeFilter={gradeFilter}
            setGradeFilter={setGradeFilter}
            alertOnly={alertOnly}
            setAlertOnly={setAlertOnly}
            missingOnly={missingOnly}
            setMissingOnly={setMissingOnly}
            grades={grades}
            shownCount={visibleRows.length}
          />
        </div>
        {(hiddenPeople.length > 0 || (summary.total > 0 && noWatch > 0)) && (
          <p className="flex flex-wrap gap-x-4 border-b border-line px-4 py-2 text-sm text-muted">
            {hiddenPeople.map((g) => <span key={g.name} className="whitespace-nowrap">{g.name} {g.n} 人沒顯示</span>)}
            {summary.total > 0 && noWatch > 0 && <span className="whitespace-nowrap">{noWatch} 人沒接手錶，用回報算</span>}
          </p>
        )}
        {checkUnread && <p role="status" className="border-b border-line bg-sand-tint px-4 py-2.5 text-sm text-ink">今天的身體問卷還讀不到，狀態分先不顯示。重新整理再看一次。</p>}
        <RosterList
          rows={visibleRows}
          thresholds={thresholds}
          today={today}
          activeId={panel?.activeId || null}
          onOpenAthlete={openMonitor}
          onQuickCheckin={setProxyAthlete}
        />
      </section>
    </div>
  );
}

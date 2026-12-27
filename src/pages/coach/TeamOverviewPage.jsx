import { useCallback, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { personPath } from '../../features/team-first/useFocusAthlete';
import { useAthletePanel } from '../../features/athlete-panel/AthletePanelHost';
import { useApp } from '../../contexts/AppContext';
import MoreMenu from '../../components/common/MoreMenu';
import DailyAttendanceCard from '../../components/coach/DailyAttendanceCard';
import CoachPushCenterModal from '../../components/coach/CoachPushCenterModal';
import CoachQuickCheckinModal from '../../components/coach/CoachQuickCheckinModal';
import { getWeekStartMonday } from '../../utils/weeklySheetsEngine';
import { todayTaipei } from '../../utils/taipeiDate';
import { useCopy } from '../../features/site-copy/useCopy';
import CoachTodoCard from '../../features/coach-todo/CoachTodoCard';
import AttentionList from './today/AttentionList';
import RosterFilters from './today/RosterFilters';
import RosterList from './today/RosterList';
import { buildRosterRows, filterRows, summarizeRoster } from './today/rosterModel';
import { usePainToday } from './today/usePainToday';
import { useLeaveLogs } from '../../services/leaveService';
import { buildActiveLeaveByAthlete } from '../../features/calendar/leaveModel';

const ATTENTION_PREVIEW = 6;

// 「今天」頁：先看誰需要留意，再看全隊名單。組裝元件，資料邏輯在 today/rosterModel.js
export default function TeamOverviewPage() {
  const [pushCenterOpen, setPushCenterOpen] = useState(false);
  const [proxyAthlete, setProxyAthlete] = useState(null);
  const {
    trainingGroups,
    teamSnapshots,
    workouts,
    getAthleteWeeklySheet,
    completedSessions,
    competitionResults,
    appConfig,
    setAthleteModalState,
    submitAthleteCheckin,
    syncTeamGarmin,
    setSelectedAthleteId,
    syncingAthleteId,
    showToast,
    coachProfile,
  } = useApp();
  const navigate = useNavigate();
  const panel = useAthletePanel();
  const t = useCopy();

  const [groupFilter, setGroupFilter] = useState('all');
  const [gradeFilter, setGradeFilter] = useState('all');
  const [alertOnly, setAlertOnly] = useState(false);
  const [missingOnly, setMissingOnly] = useState(false);

  const today = useMemo(() => todayTaipei(), []);
  const weekStart = useMemo(() => getWeekStartMonday(today), [today]);
  const thresholds = appConfig.thresholds;
  const standards = appConfig.qualifying_standards;

  const groupSnapshots = useMemo(
    () =>
      groupFilter === 'all'
        ? teamSnapshots
        : teamSnapshots.filter((s) => (s.athlete.groupId || 'distance') === groupFilter),
    [teamSnapshots, groupFilter]
  );

  const pain = usePainToday(today);
  const { leaves: leaveLogs } = useLeaveLogs();
  const summary = useMemo(
    () => summarizeRoster(groupSnapshots, today, pain.byAthlete, leaveLogs),
    [groupSnapshots, today, pain.byAthlete, leaveLogs]
  );

  const allRows = useMemo(
    () =>
      buildRosterRows(groupSnapshots, {
        today,
        weekStart,
        workouts,
        getSheet: getAthleteWeeklySheet,
        competitionResults,
        standards,
        painByAthlete: pain.byAthlete,
        painLoaded: pain.loaded,
        leaveLogs,
      }),
    [groupSnapshots, today, weekStart, workouts, getAthleteWeeklySheet, competitionResults, standards, pain.byAthlete, pain.loaded, leaveLogs]
  );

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
  const missingCount = allRows.filter((r) => r.reportStatus === 'missing' && !r.leaveInfo).length;
  const sideBySide = !panel?.activeId; // 右邊側欄打開時畫面變窄，改成上下排
  const headline = attentionRows.length ? `先看 ${attentionRows.length} 人` : missingCount ? `還有 ${missingCount} 人沒回報` : t('coach.today.title');

  return (
    <div className="space-y-4">
      <CoachPushCenterModal
        open={pushCenterOpen}
        onClose={() => setPushCenterOpen(false)}
        athletes={teamSnapshots.map((s) => s.athlete)}
        trainingGroups={trainingGroups}
        defaultGroupId={groupFilter}
        showToast={showToast}
      />
      {proxyAthlete && (
        <CoachQuickCheckinModal
          athlete={proxyAthlete}
          onSubmit={submitAthleteCheckin}
          onClose={() => setProxyAthlete(null)}
        />
      )}
      {/* 頁首只留一行：今天先看誰；偶爾才用的動作收進「⋯」 */}
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[1.625rem] font-black leading-tight text-ink">{headline}</h1>
          <p className="mt-1 text-[0.8125rem] text-muted tabular-nums">
            {t('coach.today.title')}　{`${Number(today.slice(5, 7))}/${Number(today.slice(8, 10))}`}
            {summary.onLeaveCount ? ` · ${summary.onLeaveCount} 人請假` : ''}
            {summary.total > 0 && summary.boundGarmin < summary.total
              ? `　${summary.total - summary.boundGarmin} 人沒接手錶，用回報算`
              : ''}
          </p>
        </div>
        <div className="flex items-center gap-2">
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
        </div>
      </header>

      <div className={`grid items-start gap-4 ${sideBySide ? 'lg:grid-cols-2 lg:grid-rows-[auto_1fr]' : ''}`}>
        <DailyAttendanceCard
          teamSnapshots={groupSnapshots}
          completedSessions={completedSessions}
          trainingGroups={trainingGroups}
          leaveIds={leaveIds}
          scopeName={groupFilter === 'all' ? '' : trainingGroups.find((g) => g.id === groupFilter)?.short_name || ''}
          missingOnly={missingOnly}
          onToggleMissing={toggleMissing}
          showToast={showToast}
        />
        <div className={sideBySide ? 'lg:col-start-2 lg:row-span-2 lg:row-start-1' : ''}>
          <AttentionList
            rows={attentionRows.slice(0, ATTENTION_PREVIEW)}
            total={attentionRows.length}
            reported={allRows.filter((r) => r.reportStatus !== 'missing').length}
            missing={missingCount}
            onOpen={openMonitor}
            onEditPlan={editPlan}
          />
        </div>
        <CoachTodoCard today={today} leaves={leaveLogs} coachRole={coachProfile?.role} />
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
        {checkUnread && <p role="status" className="border-b border-line bg-sand-tint px-4 py-2.5 text-sm text-ink">今天的身體問卷還讀不到，狀態分先不顯示。重新整理再看一次。</p>}
        <RosterList
          rows={visibleRows}
          thresholds={thresholds}
          activeId={panel?.activeId || null}
          onOpenAthlete={openMonitor}
          onQuickCheckin={setProxyAthlete}
        />
      </section>
    </div>
  );
}

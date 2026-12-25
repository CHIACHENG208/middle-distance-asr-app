import { useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { personPath } from '../../features/team-first/useFocusAthlete';
import { useAthletePanel } from '../../features/athlete-panel/AthletePanelHost';
import { useApp } from '../../contexts/AppContext';
import MoreMenu from '../../components/common/MoreMenu';
import DailyAttendanceCard from '../../components/coach/DailyAttendanceCard';
import CheckinQrModal from '../../components/coach/CheckinQrModal';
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
  const [qrOpen, setQrOpen] = useState(false);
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
  return (
    <div className="space-y-4">
      <CheckinQrModal open={qrOpen} onClose={() => setQrOpen(false)} />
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
      {/* 頁首只留一行：今天日期與回報進度、收回報 QR；偶爾才用的動作收進「⋯」 */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-black text-ink">{t('coach.today.title')}</h1>
          <p className="text-[0.8125rem] text-muted tabular-nums">
            {`${Number(today.slice(5, 7))}/${Number(today.slice(8, 10))}`}
            {summary.onLeaveCount ? ` · ${summary.onLeaveCount} 人請假` : ''}
            {summary.total > 0 && summary.boundGarmin < summary.total
              ? `　${summary.total - summary.boundGarmin} 人沒接手錶，用回報算`
              : ''}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button data-guide="qr"
            type="button"
            onClick={() => setQrOpen(true)}
            className="inline-flex h-11 items-center gap-1.5 rounded-xs bg-track px-4 text-sm font-bold text-white hover:bg-track-dark"
          >
            收回報 QR
          </button>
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

      <AttentionList
        rows={attentionRows.slice(0, ATTENTION_PREVIEW)}
        total={attentionRows.length}
        reported={allRows.filter((r) => r.reportStatus !== 'missing').length}
        missing={allRows.filter((r) => r.reportStatus === 'missing' && !r.leaveInfo).length}
        onOpen={openMonitor}
      />

      <CoachTodoCard today={today} leaves={leaveLogs} coachRole={coachProfile?.role} />

      <DailyAttendanceCard
        teamSnapshots={teamSnapshots}
        completedSessions={completedSessions}
        trainingGroups={trainingGroups}
        leaveIds={leaveIds}
        missingOnly={missingOnly}
        onToggleMissing={() => setMissingOnly((v) => !v)}
        showToast={showToast}
      />

      <section className="field-sheet overflow-hidden">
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

import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, QrCode, RefreshCw, Trophy, UserPlus } from 'lucide-react';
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
import AttentionList from './today/AttentionList';
import RosterFilters from './today/RosterFilters';
import RosterList from './today/RosterList';
import { buildRosterRows, filterRows, summarizeRoster } from './today/rosterModel';
import { usePainToday } from './today/usePainToday';
import { useLeaveLogs } from '../../services/leaveService';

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
  } = useApp();
  const navigate = useNavigate();
  const panel = useAthletePanel();
  const t = useCopy();

  const [groupFilter, setGroupFilter] = useState('all');
  const [gradeFilter, setGradeFilter] = useState('all');
  const [alertOnly, setAlertOnly] = useState(false);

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
    () => filterRows(allRows, { groupFilter: 'all', gradeFilter, alertOnly }),
    [allRows, gradeFilter, alertOnly]
  );

  const openMonitor = (athleteId) => {
    if (panel) {
      panel.openPanel(
        athleteId,
        visibleRows.map((r) => r.athlete.id)
      );
      return;
    }
    navigate(personPath('/coach/monitor', athleteId));
  };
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
            {today}
            {summary.onLeaveCount ? ` · ${summary.onLeaveCount} 人請假` : ''}
            {summary.total > 0 && summary.boundGarmin < summary.total
              ? ` · ${summary.total - summary.boundGarmin} 人沒綁手錶（用問卷計算）`
              : ''}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setQrOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-xs bg-track px-3 text-xs font-bold text-white hover:bg-track-dark"
          >
            <QrCode className="h-3.5 w-3.5" />
            收回報 QR
          </button>
          <MoreMenu
            items={[
              { label: '推播通知', icon: Bell, hint: '提醒未回報、發全隊公告', onClick: () => setPushCenterOpen(true) },
              {
                label: syncingAthleteId ? '手錶同步中…' : '全隊同步手錶',
                icon: RefreshCw,
                hint: '抓近 14 天 Garmin 紀錄',
                disabled: Boolean(syncingAthleteId),
                onClick: () => syncTeamGarmin(14),
              },
              { label: 'PB 榮譽牆', icon: Trophy, onClick: () => navigate('/coach/results') },
              { label: '新增選手', icon: UserPlus, onClick: () => setAthleteModalState({ open: true, athlete: null }) },
            ]}
          />
        </div>
      </header>

      <AttentionList
        rows={attentionRows.slice(0, ATTENTION_PREVIEW)}
        total={attentionRows.length}
        onOpen={openMonitor}
      />

      <DailyAttendanceCard
        teamSnapshots={teamSnapshots}
        completedSessions={completedSessions}
        trainingGroups={trainingGroups}
        onSelectAthlete={openMonitor}
        showToast={showToast}
      />

      <section className="field-sheet overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-paper px-4 py-3">
          <RosterFilters
            trainingGroups={trainingGroups}
            groupFilter={groupFilter}
            setGroupFilter={setGroupFilter}
            gradeFilter={gradeFilter}
            setGradeFilter={setGradeFilter}
            alertOnly={alertOnly}
            setAlertOnly={setAlertOnly}
            shownCount={visibleRows.length}
          />
        </div>
        <RosterList
          rows={visibleRows}
          thresholds={thresholds}
          onOpenAthlete={openMonitor}
          onQuickCheckin={(ath) => setProxyAthlete(ath)}
        />
      </section>
    </div>
  );
}

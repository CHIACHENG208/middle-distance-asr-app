import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, QrCode, RefreshCw, Trophy, UserPlus } from 'lucide-react';
import { personPath } from '../../features/team-first/useFocusAthlete';
import { useApp } from '../../contexts/AppContext';
import { coachRemindUncheckedPush } from '../../services/pushNotificationService';
import TeamOverviewKpiGrid from '../../components/coach/TeamOverviewKpiGrid';
import DailyAttendanceCard from '../../components/coach/DailyAttendanceCard';
import CheckinQrModal from '../../components/coach/CheckinQrModal';
import CoachQuickCheckinModal from '../../components/coach/CoachQuickCheckinModal';
import { TrackMasthead } from '../../components/ui/TrackPrimitives';
import { getWeekStartMonday } from '../../utils/weeklySheetsEngine';
import { todayTaipei } from '../../utils/taipeiDate';
import { useCopy } from '../../features/site-copy/useCopy';
import AttentionList from './today/AttentionList';
import RosterFilters from './today/RosterFilters';
import RosterTable from './today/RosterTable';
import { buildRosterRows, filterRows, summarizeRoster } from './today/rosterModel';
import { usePainToday } from './today/usePainToday';
import { useLeaveLogs } from '../../services/leaveService';

const ATTENTION_PREVIEW = 6;

// 「今天」頁：先看誰需要留意，再看全隊名單。組裝元件，資料邏輯在 today/rosterModel.js
export default function TeamOverviewPage() {
  const [qrOpen, setQrOpen] = useState(false);
  const [remindingPush, setRemindingPush] = useState(false);
  const [proxyAthlete, setProxyAthlete] = useState(null);
  const {
    trainingGroups,
    teamSnapshots,
    workouts,
    getAthleteWeeklySheet,
    completedSessions,
    competitionResults,
    appConfig,
    setSelectedAthleteId,
    setAthleteModalState,
    handleInlineUpdateAthlete,
    submitAthleteCheckin,
    syncTeamGarmin,
    syncingAthleteId,
    showToast,
  } = useApp();
  const navigate = useNavigate();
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
    navigate(personPath('/coach/monitor', athleteId));
  };
  const openResults = (athleteId) => {
    setSelectedAthleteId(athleteId);
    navigate('/coach/results');
  };
  const assignGroup = (athlete, nextGroupId) => {
    const nextGroup = trainingGroups.find((g) => g.id === nextGroupId);
    const events = Array.isArray(nextGroup?.default_events) ? nextGroup.default_events : [];
    const mainEvent =
      events.length > 0 && !events.includes(athlete.mainEvent) ? events[0] : athlete.mainEvent;
    handleInlineUpdateAthlete({ ...athlete, groupId: nextGroupId, mainEvent });
    showToast?.(`已將 ${athlete.name} 調整至「${nextGroup?.name || nextGroupId}」`);
  };

  const handleRemindUncheckedPush = async () => {
    setRemindingPush(true);
    try {
      const res = await coachRemindUncheckedPush({ groupId: groupFilter });
      if (res.sent > 0) {
        showToast?.(`已推播提醒 ${res.targetCount || res.sent} 位尚未回報的選手（送達 ${res.sent} 台裝置）`);
      } else {
        showToast?.(res.message || '目前沒有已開啟通知的未回報選手');
      }
    } catch (err) {
      showToast?.(err?.message || '發送推播提醒失敗', 'error');
    } finally {
      setRemindingPush(false);
    }
  };

  return (
    <div className="space-y-5">
      <CheckinQrModal open={qrOpen} onClose={() => setQrOpen(false)} />
      {proxyAthlete && (
        <CoachQuickCheckinModal
          athlete={proxyAthlete}
          onSubmit={submitAthleteCheckin}
          onClose={() => setProxyAthlete(null)}
        />
      )}
      <TrackMasthead
        eyebrow={`今天 · ${today} · 負荷變化門檻 ${thresholds.acwr_warning} / ${thresholds.acwr_danger}`}
        title={t('coach.today.title')}
        metaRight={`${summary.checkedInCount}/${summary.expectedToday ?? summary.total} 已回報${summary.onLeaveCount ? ` · ${summary.onLeaveCount} 人請假` : ''}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setQrOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xs border border-track bg-track-tint px-3 text-xs font-bold text-track hover:bg-track hover:text-white"
            >
              <QrCode className="h-3.5 w-3.5" />
              收操回報 QR
            </button>
            <button
              type="button"
              disabled={remindingPush}
              onClick={handleRemindUncheckedPush}
              className="inline-flex h-9 items-center gap-1.5 rounded-xs border border-line bg-surface px-3 text-xs font-bold text-ink hover:border-track disabled:opacity-50"
              title="發送手機推播給今日尚未回報且已開啟通知的選手"
            >
              <Bell className="h-3.5 w-3.5 text-track" />
              {remindingPush ? '推播中...' : '提醒未回報'}
            </button>
            <button
              type="button"
              onClick={() => navigate('/coach/results')}
              className="inline-flex h-9 items-center gap-1.5 rounded-xs border border-ink bg-paper px-3 text-xs font-bold text-ink hover:bg-subtle"
            >
              <Trophy className="h-3.5 w-3.5 text-track" />
              PB 榮譽牆
            </button>
            <button
              type="button"
              disabled={Boolean(syncingAthleteId)}
              onClick={() => syncTeamGarmin(14)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xs bg-track px-3.5 text-xs font-bold text-white hover:bg-track-dark disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncingAthleteId ? 'animate-spin' : ''}`} />
              全隊同步 Garmin
            </button>
            <button
              type="button"
              onClick={() => setAthleteModalState({ open: true, athlete: null })}
              className="inline-flex h-9 items-center gap-1.5 rounded-xs bg-ink px-3.5 text-xs font-bold text-white hover:bg-ink/90"
            >
              <UserPlus className="h-3.5 w-3.5" />
              新增選手
            </button>
          </div>
        }
      />

      <TeamOverviewKpiGrid summary={summary} />

      <AttentionList
        rows={attentionRows.slice(0, ATTENTION_PREVIEW)}
        total={attentionRows.length}
        onOpen={openMonitor}
      />

      <DailyAttendanceCard
        teamSnapshots={teamSnapshots}
        completedSessions={completedSessions}
        trainingGroups={trainingGroups}
        onSelectAthlete={(id) => {
          navigate(personPath('/coach/monitor', id));
        }}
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
        <RosterTable
          rows={visibleRows}
          thresholds={thresholds}
          trainingGroups={trainingGroups}
          onOpenAthlete={openMonitor}
          onAssignGroup={assignGroup}
          onOpenResults={openResults}
          onQuickCheckin={(ath) => setProxyAthlete(ath)}
        />
      </section>
    </div>
  );
}

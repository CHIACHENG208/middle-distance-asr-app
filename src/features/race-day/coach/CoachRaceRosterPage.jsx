import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import TextTabs from '../../../components/common/TextTabs';
import { confirmAction } from '../../../components/common/ConfirmDialog';
import { useApp } from '../../../contexts/AppContext';
import useMedia from '../../../hooks/useMedia';
import { InTopBar, useTopBarSlot } from '../../../layouts/coach/topbar/TopBarSlot';
import { deleteRaceMeet, fetchRacePlans, saveAthleteRacePlan } from '../../../services/raceDayService';
import { todayTaipei } from '../../../utils/taipeiDate';
import { getWeekStartMonday } from '../../../utils/weeklySheetsEngine';
import { resolvePlanWorkout } from '../../../domain/workouts/planBlocks';
import { isRelayEvent } from '../../results/relayUtils';
import MeetBoard from '../meet-board/MeetBoard';
import NoticeSheet from '../meet-board/NoticeSheet';
import { syncCompetitions, unlinkCompetition } from '../meetCalendarSync';
import { dayBoard, meetDays } from '../meetDayModel';
import { meetList, meetOverview, meetProblems } from '../meetOverview';
import { DEFAULT_CHECKIN_MINS } from '../raceDayModel';
import { buildAthleteRosterRows } from '../raceRosterModel';
import { weekdayOf } from '../raceCountdown';
import AthleteRosterMatrix from './AthleteRosterMatrix';
import CoachTimelineBoard from './CoachTimelineBoard';
import ExcelImportModal from './ExcelImportModal';
import MeetCountdown from './MeetCountdown';
import MeetEntryEditor from './MeetEntryEditor';
import MeetHero, { NoMeetHero } from './MeetHero';
import MeetInfoDialog from './MeetInfoDialog';
import MeetTodo from './MeetTodo';
import useMeetStore from './useMeetStore';

const TABS = [{ id: 'board', label: '每天安排' }, { id: 'entries', label: '賽程' }, { id: 'roster', label: '名單' }, { id: 'timeline', label: '熱身' }];
const DAY_KEYS = { 週一: 'mon', 週二: 'tue', 週三: 'wed', 週四: 'thu', 週五: 'fri', 週六: 'sat', 週日: 'sun' };
const topBtn = 'inline-flex h-11 items-center whitespace-nowrap rounded-xs border border-line bg-surface px-3.5 text-sm font-bold text-ink hover:border-ink';

/** 課表時段算上午還是下午：有填時間照時間，沒填看名稱 */
const isAm = (s) => (s.startTime ? s.startTime < '12:00' : /晨|早|上午/.test(s.periodLabel || ''));

export default function CoachRaceRosterPage() {
  const { athletes, trainingGroups, coachProfile, appConfig, updateAppConfig, workouts, getAthleteWeeklySheet, handleAddCompetitionResult, showToast } = useApp();
  const config = useRef({});
  config.current = { list: appConfig?.competitions || [], update: updateAppConfig };
  const store = useMeetStore({
    editor: coachProfile?.username || 'coach',
    onSaved: (meet) => {
      const next = syncCompetitions(config.current.list, meet);
      if (next) config.current.update?.({ competitions: next }, { silent: true });
    },
  });
  const { meets, loading, status, update } = store;
  const [activeId, setActiveId] = useState('');
  const [plans, setPlans] = useState([]);
  const [tab, setTab] = useState('board');
  const [importOpen, setImportOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [day, setDay] = useState(''); // 每天安排看哪一天；空的就看今天或第一天
  const [notice, setNotice] = useState(false);
  const slot = useTopBarSlot();
  const roomy = useMedia('(min-width: 700px)');
  const tabsRef = useRef(null);

  const canEdit = coachProfile?.role === 'super_admin' || (coachProfile?.role === 'coach' && Boolean(coachProfile?.permissions?.can_edit_plans));
  const today = todayTaipei();
  // 沒指定就開最近的一場：正在比的，或下一場，都沒有才開最後一場
  const nearest = useMemo(() => {
    const dated = meets.filter((m) => m.start_date && m.status !== 'archived').sort((a, b) => a.start_date.localeCompare(b.start_date));
    return dated.find((m) => (m.end_date || m.start_date) >= today) || dated[dated.length - 1] || meets[0] || null;
  }, [meets, today]);
  const meet = meets.find((m) => m.id === activeId) || nearest;
  const meetId = meet?.id || '';

  useEffect(() => {
    if (!meetId) return undefined;
    let alive = true;
    setPlans([]);
    fetchRacePlans(meetId).then((list) => alive && setPlans(list));
    return () => { alive = false; };
  }, [meetId]);

  const boards = useMemo(() => (meet ? meetDays(meet).map((d) => dayBoard(meet, d, athletes, plans)) : []), [meet, athletes, plans]);
  const info = useMemo(() => meetOverview(meet, boards, today), [meet, boards, today]);
  const problems = useMemo(() => meetProblems(meet, boards, today), [meet, boards, today]);
  const list = useMemo(() => meetList(meets, appConfig?.competitions || [], today, trainingGroups), [meets, appConfig?.competitions, today, trainingGroups]);
  const pick = (id) => {
    setActiveId(id);
    setDay('');
  };
  /** 去處理那件事：換到那一頁，再捲到看得到的地方 */
  const goFix = (x) => {
    if (x.tab === 'info') {
      setInfoOpen(true);
      return;
    }
    if (x.day) setDay(x.day);
    setTab(x.tab);
    requestAnimationFrame(() => tabsRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
  };

  const rosterRows = useMemo(() => (meet ? buildAthleteRosterRows(meet, athletes, plans) : []), [meet, athletes, plans]);
  const workoutMap = useMemo(() => new Map(workouts.map((w) => [w.id, w])), [workouts]);
  const workoutName = useCallback((id) => workoutMap.get(id)?.name || '', [workoutMap]);
  // 沒選哪一天：今天或下一天，比完了就看第一天
  const shownDay = day || (boards.find((b) => b.date >= today) || boards[0])?.date || '';
  const planText = useCallback((athleteId, date, half) => {
    if (!date || date === 'all') return '';
    const day = getAthleteWeeklySheet(athleteId, getWeekStartMonday(date))?.payload?.days?.find((d) => d.dayKey === DAY_KEYS[weekdayOf(date)]);
    const blocks = (day?.sessions || []).filter((s) => isAm(s) === (half === 'am')).flatMap((s) => s.blocks || []);
    const main = blocks.find((b) => b.category === 'main') || blocks[0];
    const name = main && (resolvePlanWorkout(main, workoutMap)?.name || main.customTitle);
    return name ? `課表：${name}` : '';
  }, [getAthleteWeeklySheet, workoutMap]);

  const create = (extra, message) => {
    const next = { id: `meet-${Date.now()}`, name: '新賽會', start_date: today, end_date: today, status: 'published', default_checkin_mins: { ...DEFAULT_CHECKIN_MINS }, assemblies: [], entries: [], notices: [], ...extra };
    update(next, { now: true });
    pick(next.id);
    setInfoOpen(!extra.name);
    setTab(extra.name && !extra.entries?.length ? 'entries' : 'board');
    showToast?.(message);
  };
  const build = (draft) => create(draft, `「${draft.name}」可以開始排了`);
  const remove = async () => {
    const ok = await confirmAction({
      title: `要永久刪除「${meet.name}」嗎？`,
      detail: '這場比賽的賽程、名單和每天安排都會一併刪掉，刪除後無法復原。',
      confirmLabel: '刪除比賽',
    });
    if (!ok) return;
    try {
      await deleteRaceMeet(meet.id);
    } catch (err) {
      showToast?.(`沒有刪掉：${err.message}`, 'error');
      return;
    }
    const next = unlinkCompetition(config.current.list, meet.id);
    if (next) updateAppConfig?.({ competitions: next }, { silent: true });
    store.forget(meet.id);
    pick('');
    setInfoOpen(false);
    showToast?.('已刪除');
  };
  const copy = async (text, message) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast?.(message || '已複製');
    } catch {
      showToast?.('瀏覽器不讓網頁複製，請自己選取文字', 'error');
    }
  };
  const savePlan = async (payload) => {
    try {
      const saved = await saveAthleteRacePlan(payload);
      setPlans((prev) => [...prev.filter((p) => p.id !== saved.id), saved]);
      showToast?.('已儲存熱身安排');
    } catch (err) {
      showToast?.(`沒有存到：${err.message}`, 'error');
      throw err;
    }
  };
  const saveResult = (entry, ids, mark) => {
    const relay = isRelayEvent(entry.eventName);
    return handleAddCompetitionResult({ athleteId: ids[0], relayAthleteIds: relay ? ids : undefined, meetName: meet.name, meetDate: entry.date, event: entry.eventName, round: entry.round || '決賽', markRaw: mark, sameRace: true });
  };

  const actions = canEdit && (
    <>
      <button type="button" onClick={() => create({}, '已新增，先填名稱和日期')} className={topBtn}>新增比賽</button>
      <button type="button" onClick={() => setImportOpen(true)} className={topBtn}>Excel 匯入</button>
    </>
  );

  return (
    <div className="home-wrap space-y-3.5">
      {slot ? <InTopBar>{actions}</InTopBar> : actions && <div className="flex items-center justify-end gap-2">{actions}</div>}

      {loading ? <p className="field-sheet p-8 text-center text-base text-muted">讀取中…</p> : (
        <>
          <div className="meet-flow">
            {meet ? (
              <MeetHero meet={meet} meets={meets} info={info} status={status[meet.id]} canEdit={canEdit} clear={!problems.length && info.races ? '時間和名單都排好了，沒有人撞項。' : ''} onPick={pick} onInfo={() => setInfoOpen(true)} onNotice={() => setNotice(true)} onRetry={() => store.retry(meet.id)} onResolve={(mine) => store.resolve(meet.id, mine)} />
            ) : (
              <NoMeetHero next={list.ahead[0]} canEdit={canEdit} onBuild={build} />
            )}
            <MeetTodo list={problems} roomy={roomy} onGo={goFix} />
            <MeetCountdown list={list} activeId={meetId} roomy={roomy} full={!meet} canEdit={canEdit} onPick={pick} onBuild={build} />
          </div>

          {meet && (
            <div ref={tabsRef} className="scroll-mt-2 space-y-3.5">
              <TextTabs label="比賽管理" items={TABS} value={tab} onChange={setTab} />
              {tab === 'board' && <MeetBoard key={meet.id} meet={meet} boards={boards} day={shownDay} onDay={setDay} athletes={athletes} workouts={workouts} planText={planText} canEdit={canEdit} roomy={roomy} onUpdate={update} onCopy={copy} onSaveResult={saveResult} />}
              {tab === 'entries' && <MeetEntryEditor meet={meet} athletes={athletes} trainingGroups={trainingGroups} canEditRace={canEdit} onUpdateMeet={update} showToast={showToast} />}
              {tab === 'roster' && <AthleteRosterMatrix meet={meet} rosterRows={rosterRows} trainingGroups={trainingGroups} canEditRace={canEdit} onUpdateMeet={update} onCopyText={copy} />}
              {tab === 'timeline' && <CoachTimelineBoard meet={meet} rosterRows={rosterRows} canEditRace={canEdit} onSavePlan={savePlan} />}
            </div>
          )}
        </>
      )}

      {infoOpen && meet && canEdit && <MeetInfoDialog meet={meet} onUpdate={update} onRemove={remove} onClose={() => setInfoOpen(false)} />}
      {notice && boards.length > 0 && <NoticeSheet meet={meet} day={shownDay} boards={boards} workoutName={workoutName} onCopy={copy} onClose={() => setNotice(false)} />}
      {importOpen && (
        <ExcelImportModal
          athletes={athletes}
          onImport={(parsed) => {
            create({ name: parsed.meetName, start_date: parsed.startDate || today, end_date: parsed.endDate || parsed.startDate || today, assemblies: parsed.assemblies, entries: parsed.entries, notices: parsed.notices }, `已匯入「${parsed.meetName}」`);
            setImportOpen(false);
          }}
          onClose={() => setImportOpen(false)}
        />
      )}
    </div>
  );
}

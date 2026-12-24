import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FileSpreadsheet, Plus, Trash2 } from 'lucide-react';
import TextTabs from '../../../components/common/TextTabs';
import MoreMenu from '../../../components/common/MoreMenu';
import { useApp } from '../../../contexts/AppContext';
import { deleteRaceMeet, fetchRacePlans, saveAthleteRacePlan } from '../../../services/raceDayService';
import { todayTaipei } from '../../../utils/taipeiDate';
import { getWeekStartMonday } from '../../../utils/weeklySheetsEngine';
import { resolvePlanWorkout } from '../../workouts/planBlocks';
import { isRelayEvent } from '../../results/relayUtils';
import MeetBoard from '../meet-board/MeetBoard';
import { syncCompetitions, unlinkCompetition } from '../meetCalendarSync';
import { DEFAULT_CHECKIN_MINS } from '../raceDayModel';
import { buildAthleteRosterRows } from '../raceRosterModel';
import { weekdayOf } from '../raceCountdown';
import AthleteRosterMatrix from './AthleteRosterMatrix';
import CoachTimelineBoard from './CoachTimelineBoard';
import ExcelImportModal from './ExcelImportModal';
import MeetEntryEditor from './MeetEntryEditor';
import MeetSaveStatus from './MeetSaveStatus';
import useMeetStore from './useMeetStore';

const TABS = [{ id: 'board', label: '每天安排' }, { id: 'entries', label: '賽程' }, { id: 'roster', label: '名單' }, { id: 'timeline', label: '熱身' }];
const DAY_KEYS = { 週一: 'mon', 週二: 'tue', 週三: 'wed', 週四: 'thu', 週五: 'fri', 週六: 'sat', 週日: 'sun' };
const field = 'h-11 rounded-xs border border-line bg-surface px-3 text-sm text-ink outline-none focus:border-track';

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

  const rosterRows = useMemo(() => (meet ? buildAthleteRosterRows(meet, athletes, plans) : []), [meet, athletes, plans]);
  const workoutMap = useMemo(() => new Map(workouts.map((w) => [w.id, w])), [workouts]);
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
    setActiveId(next.id);
    setInfoOpen(!extra.name);
    setTab('board');
    showToast?.(message);
  };
  const remove = async () => {
    if (!window.confirm(`確定刪除「${meet.name}」嗎？賽程、名單和每天的安排都會刪掉。`)) return;
    try {
      await deleteRaceMeet(meet.id);
    } catch (err) {
      showToast?.(`沒有刪掉：${err.message}`, 'error');
      return;
    }
    const next = unlinkCompetition(config.current.list, meet.id);
    if (next) updateAppConfig?.({ competitions: next }, { silent: true });
    store.forget(meet.id);
    setActiveId('');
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

  return (
    <div className="space-y-4">
      <header data-guide="meets" className="flex flex-wrap items-center gap-2">
        {meet && (
          <select aria-label="選比賽" value={meet.id} onChange={(e) => setActiveId(e.target.value)} className={`${field} w-full min-w-0 text-base font-bold sm:w-auto sm:max-w-md`}>
            {meets.map((m) => <option key={m.id} value={m.id}>{m.name}{m.start_date ? `（${m.start_date.slice(5).replace('-', '/')}）` : ''}{m.status === 'draft' ? '　草稿' : ''}</option>)}
          </select>
        )}
        {meet && <MeetSaveStatus meet={meet} status={status[meet.id]} onRetry={() => store.retry(meet.id)} onResolve={(mine) => store.resolve(meet.id, mine)} />}
        {canEdit && (
          <div className="flex items-center gap-2 sm:ml-auto">
            <button type="button" onClick={() => create({}, '已新增，先填名稱和日期')} className="inline-flex h-11 items-center gap-1.5 rounded-xs border border-line bg-surface px-3.5 text-sm font-bold text-ink hover:border-ink"><Plus className="h-4 w-4" />新增比賽</button>
            <button type="button" onClick={() => setImportOpen(true)} className="inline-flex h-11 items-center gap-1.5 rounded-xs border border-line bg-surface px-3.5 text-sm font-bold text-ink hover:border-ink"><FileSpreadsheet className="h-4 w-4" />Excel 匯入</button>
          </div>
        )}
      </header>

      {loading ? <p className="field-sheet p-8 text-center text-sm text-muted">讀取中…</p> : !meet ? (
        <p data-guide="info" className="field-sheet p-8 text-center text-sm text-muted">還沒有比賽。可以按「新增比賽」，或用 Excel 匯入大會賽程。</p>
      ) : (
        <>
          {canEdit && (
            <details data-guide="info" className="field-sheet px-4 py-3 text-sm" open={infoOpen} onToggle={(e) => setInfoOpen(e.currentTarget.open)}>
              <summary className="flex min-h-8 cursor-pointer items-center font-bold text-ink"><span className="shrink-0">比賽資料</span><span className="ml-2 text-xs font-medium text-muted">{meet.start_date}{meet.end_date && meet.end_date !== meet.start_date ? ` 到 ${meet.end_date}` : ''}{(meet.notices || []).length ? `，提醒 ${meet.notices.length} 則` : ''}</span></summary>
              <div className="flex flex-wrap items-end gap-3 pt-3">
                <label className="min-w-[12rem] flex-1 space-y-1"><span className="block text-xs font-bold text-muted">名稱</span><input value={meet.name} onChange={(e) => update({ ...meet, name: e.target.value })} className={`${field} w-full`} /></label>
                <label className="space-y-1"><span className="block text-xs font-bold text-muted">第一天</span><input type="date" value={meet.start_date || ''} onChange={(e) => e.target.value && update({ ...meet, start_date: e.target.value, end_date: (meet.end_date || '') < e.target.value ? e.target.value : meet.end_date })} className={field} /></label>
                <label className="space-y-1"><span className="block text-xs font-bold text-muted">最後一天</span><input type="date" min={meet.start_date || undefined} value={meet.end_date || meet.start_date || ''} onChange={(e) => e.target.value && update({ ...meet, end_date: e.target.value })} className={field} /></label>
                <label className="space-y-1"><span className="block text-xs font-bold text-muted">誰看得到</span>
                  <select value={meet.status || 'published'} onChange={(e) => update({ ...meet, status: e.target.value }, { now: true })} className={field}><option value="published">選手看得到</option><option value="draft">草稿</option><option value="archived">已結束，收起來</option></select>
                </label>
                <MoreMenu items={[{ label: '刪除這場比賽', icon: Trash2, onClick: remove, danger: true }]} />
              </div>
              <label className="block space-y-1 pt-3"><span className="block text-xs font-bold text-muted">給全隊的提醒，一行一則</span>
                <textarea key={meet.id} rows={3} defaultValue={(meet.notices || []).join('\n')} onChange={(e) => update({ ...meet, notices: e.target.value.split('\n').map((x) => x.trim()).filter(Boolean) })} placeholder="例：帶比賽服、號碼布、別針、學生證、釘鞋" className="w-full rounded-xs border border-line bg-surface p-3 text-sm text-ink outline-none focus:border-track" />
              </label>
            </details>
          )}

          <TextTabs label="比賽管理" items={TABS} value={tab} onChange={setTab} />

          {tab === 'board' && <MeetBoard key={meet.id} meet={meet} athletes={athletes} plans={plans} workouts={workouts} planText={planText} canEdit={canEdit} onUpdate={update} onCopy={copy} onSaveResult={saveResult} />}
          {tab === 'entries' && <MeetEntryEditor meet={meet} athletes={athletes} canEditRace={canEdit} onUpdateMeet={update} showToast={showToast} />}
          {tab === 'roster' && <AthleteRosterMatrix meet={meet} rosterRows={rosterRows} trainingGroups={trainingGroups} canEditRace={canEdit} onUpdateMeet={update} onCopyText={copy} />}
          {tab === 'timeline' && <CoachTimelineBoard meet={meet} rosterRows={rosterRows} canEditRace={canEdit} onSavePlan={savePlan} />}
        </>
      )}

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

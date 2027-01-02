import { useEffect, useRef, useState } from 'react';
import { useApp } from '../../../contexts/AppContext';
import { formatCombinedForLine, formatMark } from '../../../engine/combinedEvents';
import { checkMarkRange, markQuestion } from '../../../engine/seasonEngine';
import { scoreSession } from '../../../engine/combinedSession';
import { confirmAction } from '../../../components/common/ConfirmDialog';
import { mergeResults } from '../../athlete-records/recordsModel';
import HistoryPanel from './HistoryPanel';
import LiveEditor from './LiveEditor';
import SessionForm from './SessionForm';
import { syncText, useCombinedSessions } from './useCombinedSessions';

const nextRender = () => new Promise((resolve) => { setTimeout(resolve, 0); });

/** 比賽中和歷次成績。先看這次所有全能選手，點一位才進個人 */
export default function CombinedLive({ mode, setMode, athlete, onSelectAthlete }) {
  const { athletes, trainingGroups, appConfig, competitionResults, handleAddCompetitionResult, pushUndo, showToast } = useApp();
  const data = useCombinedSessions();
  const { sessions, store, conflicts } = data;
  const [openId, setOpenId] = useState(null);
  const [adding, setAdding] = useState(null); // 'live' | 'past'
  const [showOne, setShowOne] = useState(false);
  const nameOf = (id) => athletes.find((a) => a.id === id)?.name || '選手';
  const live = sessions.filter((s) => s.status === 'live' && athletes.some((a) => a.id === s.athlete_id)).sort((a, b) => b.start_date.localeCompare(a.start_date) || nameOf(a.athlete_id).localeCompare(nameOf(b.athlete_id), 'zh-TW'));
  const opened = live.find((s) => s.id === openId) || null;

  // 每次登錄都要用最新的選手資料，連續存好幾筆才不會後面蓋掉前面
  const addResult = useRef(handleAddCompetitionResult);
  addResult.current = handleAddCompetitionResult;

  // 上面的選單換人：跟著打開那位這次的比賽
  const lastAthlete = useRef(athlete?.id);
  useEffect(() => {
    if (lastAthlete.current === athlete?.id) return;
    lastAthlete.current = athlete?.id;
    if (opened?.athlete_id === athlete?.id) return;
    setOpenId(live.find((s) => s.athlete_id === athlete?.id)?.id || null);
    setShowOne(true);
  });

  const open = (session) => {
    setOpenId(session.id);
    setAdding(null);
    setMode('live');
    if (session.athlete_id !== athlete?.id) onSelectAthlete?.(session.athlete_id);
  };
  const logTotal = (session, total) => addResult.current({ id: session.id, athleteId: session.athlete_id, event: '全能運動', markRaw: String(total), meetName: session.meet_name, meetDate: session.start_date, round: '決賽', notes: '', sameRace: true, markConfirmed: true });

  // 成績不合理先問；要在把這場記成比完之前問，按「回去改」才改得到。全部問過就回傳 true
  const askMarks = async (athleteId, marks) => {
    const sex = athletes.find((a) => a.id === athleteId)?.sex;
    for (const { event, value, raw } of marks) {
      const issue = checkMarkRange({ event, value, raw, sex });
      if (issue && !(await confirmAction(markQuestion({ event, who: nameOf(athleteId), issue })))) return false;
    }
    return true;
  };

  const start = async (fields) => {
    if (fields.total_only) {
      if (!(await askMarks(fields.athlete_id, [{ event: '全能運動', value: fields.total_only }]))) return undefined;
      const row = store.create({ ...fields, status: 'finished', finished_at: new Date().toISOString() });
      if (row.total_only !== fields.total_only) return showToast('這場已經有紀錄了', 'error');
      setAdding(null);
      return logTotal(row, fields.total_only);
    }
    const row = store.create(fields);
    if (row.status === 'finished') return showToast('這場已經存過了，在歷次成績按「改成績」', 'error');
    return open(row);
  };

  const finish = async (session, score, singles) => {
    if (!score.abandoned && !(await askMarks(session.athlete_id, score.items.filter((i) => i.value !== null).map((i) => ({ event: i.event.eventKey, value: i.value }))))) return undefined;
    store.patch(session.id, { status: 'finished', finished_at: session.finished_at || new Date().toISOString() });
    store.flush();
    if (session.athlete_id !== athlete?.id) onSelectAthlete?.(session.athlete_id);
    setOpenId(null);
    setShowOne(true);
    setMode('history');
    if (score.abandoned) return showToast(session.finished_at ? '改成棄賽了。成績庫原本那筆總分還在，要刪請到「成績與紀錄」' : `${nameOf(session.athlete_id)}這場記成棄賽，沒有寫進成績庫`);
    await logTotal(session, score.total);
    for (const item of singles) {
      await nextRender();
      await addResult.current({ athleteId: session.athlete_id, event: item.event.eventKey, markRaw: formatMark(item.event, item.value), wind: item.wind, meetName: session.meet_name, meetDate: session.start_date, round: '全能', notes: '', sameRace: true, markConfirmed: true });
    }
    return undefined;
  };

  const remove = (session) => {
    store.patch(session.id, { deleted_at: new Date().toISOString() });
    setOpenId(null);
    const undo = () => store.patch(session.id, { deleted_at: null });
    pushUndo?.({ label: `刪掉 ${nameOf(session.athlete_id)}的${session.meet_name}全能`, undoFn: undo, redoFn: () => store.patch(session.id, { deleted_at: new Date().toISOString() }) });
    if (session.finished_at) showToast('這裡刪掉了。成績庫的總分還在，要刪請到「成績與紀錄」');
  };

  const copy = async (session, score) => {
    const text = formatCombinedForLine(score, `${nameOf(session.athlete_id)}｜${session.meet_name}`);
    try {
      await navigator.clipboard.writeText(text);
      showToast('戰報複製好了');
    } catch {
      showToast('這個瀏覽器不能複製', 'error');
    }
  };

  const status = <p role="status" className="text-sm text-muted">{syncText(data)}</p>;
  const form = adding && <SessionForm key={adding} past={adding === 'past'} athletes={athletes} trainingGroups={trainingGroups} competitions={appConfig?.competitions} athlete={athlete} onSubmit={start} onCancel={() => setAdding(null)} />;

  if (mode === 'history') {
    return (
      <div className="space-y-3">
        {status}
        {form}
        <HistoryPanel athletes={athletes} athlete={athlete} sessions={sessions} results={mergeResults(competitionResults, athlete)} showOne={showOne && Boolean(athlete)} onOpen={(id) => { setShowOne(true); if (id !== athlete?.id) onSelectAthlete?.(id); }} onBack={() => setShowOne(false)} onAdd={() => setAdding('past')} onEdit={(s) => open(store.patch(s.id, { status: 'live' }))} onDelete={remove} />
      </div>
    );
  }
  return (
    <div className="space-y-4">
      {status}
      <div data-guide="ce-people" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {live.map((s) => {
          const score = scoreSession(s);
          const on = s.id === opened?.id;
          return (
            <button key={s.id} type="button" aria-pressed={on} onClick={() => (on ? setOpenId(null) : open(s))} className={`field-sheet flex min-h-16 items-center justify-between gap-3 px-4 py-3 text-left ${on ? 'outline outline-2 outline-[rgb(var(--fg-ink))]' : ''}`}>
              <span className="min-w-0"><strong className="block truncate text-sm text-ink">{nameOf(s.athlete_id)}</strong><span className="block truncate text-sm text-muted">{conflicts[s.id]?.length ? '有一項要確認' : `${score.division.name}　${score.completed}/${score.totalEvents} 項`}　{s.meet_name}</span></span>
              <strong className="font-scoreboard text-2xl font-extrabold tabular-nums text-ink">{score.abandoned ? '棄賽' : score.completed ? score.total : '—'}</strong>
            </button>
          );
        })}
        <button type="button" onClick={() => setAdding('live')} className="min-h-12 rounded-lg border border-dashed sm:min-h-16 border-line-strong px-4 text-sm font-bold text-ink">加選手</button>
      </div>
      {form}
      {!live.length && !adding && <p className="field-sheet p-6 text-center text-sm text-muted">比賽當天按「加選手」，之後一項一項填，關掉再開也還在。</p>}
      {opened && !adding && <LiveEditor key={opened.id} session={opened} athleteName={nameOf(opened.athlete_id)} sessions={sessions} conflicts={conflicts[opened.id]} store={store} onFinish={finish} onDelete={remove} onCopy={copy} />}
    </div>
  );
}

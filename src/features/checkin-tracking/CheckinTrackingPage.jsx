import { useEffect, useMemo, useState } from 'react';
import { useArrival } from '../../hooks/useArrival';
import { ChevronLeft, ChevronRight, MessageSquare } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useApp } from '../../contexts/AppContext';
import GlassTabs from '../../components/common/GlassTabs';
import { useLeaveLogs } from '../../services/leaveService';
import { deleteReply, replyCheckin } from '../../services/checkinTrackService';
import { fetchActiveConsentMap } from '../../services/supabase/consentsApi';
import { addDaysToDateKey, todayTaipei } from '../../utils/taipeiDate';
import { personPath } from '../team-first/useFocusAthlete';
import { useCopy } from '../site-copy/useCopy';
import AthleteDaysDialog from './AthleteDaysDialog';
import { STATUS, buildTrackingRows, clockText, sortRows, summarize, windowDates, wroteLate } from './trackingModel';
import { useTracking } from './useTracking';

const chip = (on) => `h-11 rounded-xs border px-3 text-sm font-bold ${on ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink hover:border-ink'}`;
const WEEKDAY = ['日', '一', '二', '三', '四', '五', '六'];
const weekdayOf = (d) => WEEKDAY[new Date(`${d}T00:00:00Z`).getUTCDay()];

// 回報追蹤：先看全隊幾點填、誰寫了話，點選手才看內容和回應
export default function CheckinTrackingPage() {
  const { athletes, trainingGroups, coachProfile, showToast } = useApp();
  const t = useCopy();
  const navigate = useNavigate();
  const isPhysio = coachProfile?.role === 'physio';
  const today = useMemo(() => todayTaipei(), []);
  const [date, setDate] = useState(today);
  // 從待辦點進來會帶要看什麼
  const [params] = useSearchParams();
  const [view, setView] = useState(params.get('view') === 'week' ? 'week' : 'day');
  const [group, setGroup] = useState('all');
  const [only, setOnly] = useState(['waiting', 'missing', 'noConsent'].includes(params.get('only')) ? params.get('only') : '');
  useArrival('tracking', (job) => {
    setDate(today);
    setView('day');
    setOnly(job.only || '');
  });
  const [openId, setOpenId] = useState(null);
  const [consents, setConsents] = useState(null);
  const { leaves } = useLeaveLogs();
  const dates = useMemo(() => windowDates(date), [date]);
  const data = useTracking({ from: dates[0], to: date, enabled: !isPhysio, remember: true });

  useEffect(() => {
    let alive = true;
    fetchActiveConsentMap()
      .then(({ schemaReady, map }) => alive && schemaReady && Object.keys(map).length > 0 && setConsents(new Set(Object.keys(map))))
      .catch(() => null); // 讀不到同意書就不標，不影響看回報
    return () => { alive = false; };
  }, []);

  const rows = useMemo(
    () => buildTrackingRows({ athletes: athletes.filter((a) => group === 'all' || (a.groupId || 'distance') === group), checkins: data.checkins, replies: data.replies, leaves, consents, date }),
    [athletes, group, data.checkins, data.replies, leaves, consents, date]
  );
  const sum = useMemo(() => summarize(rows), [rows]);
  const shown = useMemo(
    () => sortRows(rows, view).filter((r) => (only === 'waiting' ? (view === 'week' ? r.waiting : r.today.waiting) : only === 'missing' ? (view === 'week' ? r.filled === 0 && r.today.status !== 'leave' : r.today.status === 'missing') : only === 'noConsent' ? consents && !consents.has(r.athlete.id) : true)),
    [rows, view, only, consents]
  );
  const open = rows.find((r) => r.athlete.id === openId) || null;
  const canDelete = (r) => coachProfile?.role === 'super_admin' || !coachProfile?.id || r.coachId === coachProfile.id;

  if (isPhysio) return <p className="field-sheet p-4 text-base text-ink">選手寫給教練的話，目前只有教練看得到。痛點和身體狀況在今天的名單裡。</p>;

  const reply = async (athleteId, day, text) => {
    await replyCheckin(athleteId, day, text);
    showToast(text.trim() ? '回應送出了' : '他會看到你看過了');
    data.reload();
  };
  const remove = async (id) => {
    const ok = await deleteReply(id);
    showToast(ok ? '收回了' : '只能收回自己寫的', ok ? undefined : 'error');
    data.reload();
  };
  const waiting = view === 'week' ? sum.waitingWeek : sum.waitingToday;

  return (
    <div className="space-y-4">
      {open && <AthleteDaysDialog row={open} canDelete={canDelete} onReply={reply} onDelete={remove} onOpenProfile={() => navigate(personPath('/coach/monitor', open.athlete.id))} onClose={() => setOpenId(null)} />}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-black text-ink">{t('coach.nav.tracking')}</h1>
        <div data-guide="trackday" className="flex items-center gap-1">
          <button type="button" aria-label="前一天" onClick={() => setDate((d) => addDaysToDateKey(d, -1))} className="flex h-11 w-11 items-center justify-center rounded-xs border border-line bg-surface text-ink"><ChevronLeft className="h-4 w-4" /></button>
          <span className="min-w-[6.5rem] text-center text-base font-bold text-ink tabular-nums">{date === today ? '今天 ' : ''}{Number(date.slice(5, 7))}/{Number(date.slice(8, 10))}（{weekdayOf(date)}）</span>
          <button type="button" aria-label="後一天" disabled={date >= today} onClick={() => setDate((d) => addDaysToDateKey(d, 1))} className="flex h-11 w-11 items-center justify-center rounded-xs border border-line bg-surface text-ink disabled:opacity-30"><ChevronRight className="h-4 w-4" /></button>
        </div>
      </header>

      <GlassTabs guide="trackview" label="看一天或一週" value={view} onChange={(v) => { setView(v); setOnly(''); }} items={[{ id: 'day', label: '這一天' }, { id: 'week', label: '7 天', sub: sum.waitingWeek ? `${sum.waitingWeek} 則沒看` : '' }]} />

      {data.missing && <p role="status" className="field-sheet bg-sand-tint p-4 text-base text-ink">資料庫還沒更新，時間和選手寫的話要更新後才會開始記。</p>}
      {data.failed && <p role="alert" className="field-sheet bg-sand-tint p-4 text-base text-ink">讀不到回報時間。<button type="button" onClick={data.reload} className="link-text min-h-11 px-2 font-bold text-track">再讀一次</button></p>}

      <section className="field-sheet overflow-hidden">
        <div className="space-y-3 border-b border-line bg-paper px-4 py-3">
          <div className="wk-seg flex overflow-x-auto rounded-full p-1 sm:inline-flex">
            {[{ id: 'all', short_name: '全部' }, ...trainingGroups].map((g) => <button key={g.id} type="button" aria-pressed={group === g.id} onClick={() => setGroup(g.id)} className={`h-10 flex-auto whitespace-nowrap rounded-full px-3.5 text-sm font-bold ${group === g.id ? 'wk-seg-on text-ink' : 'text-muted'}`}>{g.short_name}</button>)}
          </div>
          {view === 'day' && <p className="text-sm text-muted tabular-nums">{[`填了 ${sum.done} 人`, sum.pre && `只填練前 ${sum.pre} 人`, sum.missing && `沒填 ${sum.missing} 人`, sum.leave && `請假 ${sum.leave} 人`, sum.noPin && `還沒設 PIN ${sum.noPin} 人`, sum.noConsent && `沒有同意書 ${sum.noConsent} 人`].filter(Boolean).join('　')}</p>}
          <div data-guide="trackonly" className="pick-bar flex flex-wrap gap-1.5">
            <button type="button" aria-pressed={only === 'waiting'} onClick={() => setOnly((o) => (o === 'waiting' ? '' : 'waiting'))} className={chip(only === 'waiting')}>等你看 {waiting}</button>
            <button type="button" aria-pressed={only === 'missing'} onClick={() => setOnly((o) => (o === 'missing' ? '' : 'missing'))} className={chip(only === 'missing')}>{view === 'week' ? '7 天都沒填' : '沒填'}</button>
            {sum.noConsent > 0 && <button type="button" aria-pressed={only === 'noConsent'} onClick={() => setOnly((o) => (o === 'noConsent' ? '' : 'noConsent'))} className={chip(only === 'noConsent')}>沒有同意書</button>}
          </div>
        </div>
        {shown.length === 0 ? <p className="px-4 py-10 text-center text-sm text-muted">{only === 'waiting' ? '都看過了' : '沒有符合的選手'}</p> : (
          <ul className="divide-y divide-line">
            {shown.map((row) => (
              <li key={row.athlete.id} data-guide="trackrow">
                <button type="button" onClick={() => setOpenId(row.athlete.id)} data-tone={(view === 'week' ? row.waiting : row.today.waiting) ? 'hard' : undefined} className="wk-row grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-4 py-3 text-left hover:bg-subtle/60">
                  <span className="min-w-0">
                    <span className="block text-[0.9375rem] font-bold text-ink">{row.athlete.name}</span>
                    <span className="block text-[0.75rem] text-muted">{[row.athlete.mainEvent, row.athlete.grade].filter(Boolean).join(' · ')}</span>
                  </span>
                  {view === 'day' ? <DayCell day={row.today} /> : <WeekCell row={row} />}
                  {view === 'day' && row.today.checkin?.note && <span className="col-span-2 line-clamp-2 break-words text-sm text-ink">{row.today.checkin.note}</span>}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function DayCell({ day }) {
  const c = day.checkin;
  const noted = c?.note ? (day.waiting ? '等你看' : day.replies.some((r) => r.body) ? '回過了' : '看過了') : '';
  if (!['done', 'pre'].includes(day.status)) return <span className="text-right text-sm text-muted">{STATUS[day.status].label}</span>;
  return (
    <span className="text-right text-sm tabular-nums text-ink">
      {c?.preAt && <span className="block">練前 {clockText(c.preAt, day.date)}</span>}
      {day.status === 'done' && <span className="block font-bold">{c?.postAt ? `練後 ${clockText(c.postAt, day.date)}` : '填了'}</span>}
      {c?.filledBy === 'coach' && <span className="block text-[0.75rem] text-muted">教練代填</span>}
      {c?.filledBy !== 'coach' && wroteLate(c) && <span className="block text-[0.75rem] font-bold text-sand">補寫</span>}
      {noted && <span className={`inline-flex items-center gap-1 text-[0.75rem] font-bold ${day.waiting ? 'text-track' : 'text-muted'}`}><MessageSquare className="h-3.5 w-3.5" />{noted}</span>}
    </span>
  );
}

function WeekCell({ row }) {
  return (
    <span className="flex flex-col items-end gap-1">
      <span className="flex gap-1">
        {row.days.map((d) => (
          <span key={d.date} className="flex flex-col items-center gap-0.5" title={`${d.date} ${STATUS[d.status].label}`}>
            <span className={`h-3 w-3 rounded-full ${STATUS[d.status].dot} ${d.waiting ? 'outline outline-2 outline-offset-1 outline-track' : ''}`} />
            <span className="text-[0.6875rem] leading-none text-muted">{weekdayOf(d.date)}</span>
          </span>
        ))}
      </span>
      <span className={`text-[0.75rem] tabular-nums ${row.waiting ? 'font-bold text-track' : 'text-muted'}`}>{row.waiting ? `${row.waiting} 則等你看` : `填了 ${row.filled} 天`}</span>
    </span>
  );
}

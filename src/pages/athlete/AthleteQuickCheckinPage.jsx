import { useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import GlassTabs from '../../components/common/GlassTabs';
import { confirmAction } from '../../components/common/ConfirmDialog';
import { PreCheckForm } from '../../components/athlete/PreCheckCard';
import WeekReport from '../../components/athlete/WeekReport';
import CheckinForm from '../../features/checkin/CheckinForm';
import ConsentLockNotice from '../../features/checkin/ConsentLockNotice';
import { firstPart, preCheckOn } from '../../features/checkin/weekReport';
import { useWeekReport } from '../../features/checkin/useWeekReport';
import { BACKFILL_DAYS, DOW, dowIndex, md } from '../../features/journal/journalDates';
import { HOOPER_ITEMS } from '../../engine/loadEngine';
import { useLeaveLogs } from '../../services/leaveService';
import { getWeekStartMonday } from '../../utils/weeklySheetsEngine';
import { addDaysToDateKey, getMondayDateKey, getTaipeiDayKey, todayTaipei } from '../../utils/taipeiDate';
import { useCopy } from '../../features/site-copy/useCopy';

const taipeiHour = () => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Taipei', hour: '2-digit', hourCycle: 'h23' }).format(new Date()));
const NAV = 'icon-btn flex h-11 w-11 shrink-0 items-center justify-center rounded-xs text-ink disabled:opacity-30';

/** 我的回報：上面選哪一天，下面分練前、練後。表單本體在 PreCheckCard 和 features/checkin */
export default function AthleteQuickCheckinPage() {
  const { currentAthlete, session, activeConsentMap, consentSchemaReady, importAthleteCsvLogs, getAthleteWeeklySheet, isSessionCompleted } = useApp();
  const t = useCopy();
  const csvRef = useRef(null);
  const [params, setParams] = useSearchParams();
  const today = todayTaipei();
  const earliest = addDaysToDateKey(today, -BACKFILL_DAYS);
  // 格式不對、還沒到或太久以前的日期都當作今天
  const asked = params.get('date') || '';
  const date = /^\d{4}-\d{2}-\d{2}$/.test(asked) && addDaysToDateKey(asked, 0) === asked && asked < today && asked >= earliest ? asked : '';
  const at = date || today;
  const { leaves } = useLeaveLogs({ athleteId: currentAthlete?.id });
  const week = useWeekReport({ athlete: currentAthlete, at, today, leaves });
  const day = week[dowIndex(at)];
  const pre = preCheckOn(currentAthlete, at);

  // 進來時決定一次就好，練前送出之後畫面不會自己跳走
  const [first] = useState(() => {
    const thisWeek = getWeekStartMonday(today);
    const dayKey = getTaipeiDayKey();
    const todays = getAthleteWeeklySheet?.(currentAthlete?.id, thisWeek)?.payload?.days?.find((d) => d.dayKey === dayKey)?.sessions || [];
    const trained = todays.length > 0 && todays.every((s) => isSessionCompleted?.(currentAthlete?.id, dayKey, s.id, thisWeek));
    return firstPart({ athlete: currentAthlete, date: today, today, trained, hour: taipeiHour() });
  });
  const askedPart = params.get('part');
  const part = ['pre', 'post'].includes(askedPart) ? askedPart : date ? 'post' : first;
  const [editing, setEditing] = useState(false);

  const isCoach = session?.role === 'coach';
  const isConsentLocked = Boolean(consentSchemaReady && !activeConsentMap?.[currentAthlete?.id]);

  // 換一天表單會重來，填到一半先問
  const openDay = async (next) => {
    if (next === at) return;
    if (window.__MDJH_FORM_DIRTY__ && !(await confirmAction({ title: '這天還沒送出，要換到別天嗎？', detail: '剛剛填的不會留著。', confirmLabel: '換到別天', cancelLabel: '繼續填' }))) return;
    window.__MDJH_FORM_DIRTY__ = false;
    setEditing(false);
    setParams({ date: next, part }, { replace: true });
  };
  const monday = getMondayDateKey(at);
  const prev = addDaysToDateKey(at, -7) < earliest ? earliest : addDaysToDateKey(at, -7);
  const next = addDaysToDateKey(at, 7) > today ? today : addDaysToDateKey(at, 7);
  const isThisWeek = monday === getMondayDateKey(today);
  const sub = (on) => (on ? '填了' : day.off ? '' : '沒填');

  return (
    <div className="space-y-4">
      <section className="field-sheet overflow-hidden">
        <div className="card-band flex items-center justify-between gap-2 py-1.5 pl-4 pr-1.5">
          <h1 className="text-xl font-black text-ink">{t('athlete.checkin.title')}</h1>
          <div className="flex items-center text-sm font-bold tabular-nums text-ink">
            <button type="button" aria-label="上一週" disabled={getMondayDateKey(prev) === monday} onClick={() => openDay(prev)} className={NAV}><ChevronLeft className="h-5 w-5" /></button>
            <span aria-live="polite" className="whitespace-nowrap">{isThisWeek ? '本週' : `${md(monday)}–${md(addDaysToDateKey(monday, 6))}`}</span>
            <button type="button" aria-label="下一週" disabled={isThisWeek} onClick={() => openDay(next)} className={NAV}><ChevronRight className="h-5 w-5" /></button>
          </div>
        </div>
        <div className="p-3 sm:p-4"><WeekReport week={week} value={at} onPick={(d) => openDay(d.date)} /></div>
      </section>

      <section className="field-sheet overflow-hidden">
        <div className="card-band flex flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-6">
          <h2 className="text-lg font-black tabular-nums text-ink">{date ? md(date) : '今天'}（{DOW[dowIndex(at)]}）</h2>
          <GlassTabs guide="part" label="練前或練後" value={part} onChange={(id) => setParams({ date: at, part: id }, { replace: true })} items={[{ id: 'pre', label: '練前', sub: sub(day.pre) }, { id: 'post', label: '練後', sub: sub(day.post) }]} />
        </div>
        <div className="space-y-6 p-4 sm:p-6">
          {isConsentLocked && <ConsentLockNotice />}
          {part === 'pre' && (
            <PrePart key={`${currentAthlete?.id}|${at}`} athlete={currentAthlete} date={at} isToday={!date} pre={pre} locked={isConsentLocked} editing={editing} setEditing={setEditing} />
          )}
          {/* 切到練前時練後先藏起來，填到一半的不會不見 */}
          <div className={part === 'post' ? 'space-y-6' : 'hidden'}>
            {date && isCoach ? <p className="text-base text-ink">{day.post ? '這天練後填了，內容在「我的紀錄」的日誌。' : '這天練後沒有填。'}預覽時不能替選手補寫。</p> : (
              <>
                {date && !day.post && <p className="text-base text-ink">照那天的情況填，想不起來的就填大概。教練看得到是哪一天寫的。</p>}
                {/* key 讓切換選手或日期時表單整個重置，避免 A 的數字寫進 B */}
                <CheckinForm
                  key={`${currentAthlete?.id}|${date}`}
                  athlete={currentAthlete}
                  locked={isConsentLocked}
                  date={date}
                  afterSave={date && params.get('from') === 'journal' ? `/athlete/analytics?tab=journal&at=${date}` : null}
                />
                <div className="text-center">
                  <button data-guide="csv" type="button" onClick={() => csvRef.current?.click()} className="inline-flex h-11 items-center gap-1 px-3 text-sm text-muted underline underline-offset-4">
                    {t('athlete.checkin.importCsv')}
                  </button>
                  <input
                    ref={csvRef} type="file" accept=".csv,text/csv" className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const text = await file.text();
                      await importAthleteCsvLogs(currentAthlete.id, text);
                      e.target.value = '';
                    }}
                  />
                </div>
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

/** 練前：今天的可以填、可以改；以前的只能看，隔幾天再想當時的感覺不準 */
function PrePart({ athlete, date, isToday, pre, locked, editing, setEditing }) {
  const t = useCopy();
  if (pre && !editing) {
    return (
      <div data-guide="precheck" className="space-y-4">
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {HOOPER_ITEMS.map((x) => (
            <div key={x.key} className="rounded-xs bg-paper px-3 py-2">
              <dt className="text-sm text-muted">{x.label}</dt>
              <dd className="text-xl font-black tabular-nums text-ink">{pre[x.key] ?? '—'}<span className="text-sm font-bold text-muted">/5</span></dd>
            </div>
          ))}
        </dl>
        <p className="text-sm text-muted">1 最好，5 最差</p>
        {typeof pre.hasPain === 'boolean' && <p className="text-base font-bold text-ink">{pre.hasPain ? '有地方痛' : '沒有地方痛'}</p>}
        {isToday && !locked && <button type="button" onClick={() => setEditing(true)} className="tint-btn h-12 w-full rounded-xs text-base font-bold text-ink">修改練前</button>}
      </div>
    );
  }
  if (!isToday) return <p className="text-base text-ink">這天練前沒有填。練前只能當天填，練後可以補。</p>;
  return (
    <fieldset disabled={locked} className="min-w-0 space-y-3">
      <h3 className="text-base font-black text-ink">{t('athlete.checkin.preTitle')}</h3>
      <PreCheckForm athlete={athlete} dateKey={date} saved={pre} onSaved={() => setEditing(false)} />
    </fieldset>
  );
}

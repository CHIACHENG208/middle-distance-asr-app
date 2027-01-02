import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, ChevronDown } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { hasCheckedInToday } from '../../pages/coach/today/rosterModel';
import { HOOPER_ITEMS } from '../../engine/loadEngine';
import { HOOPER_CHOICES } from '../../features/checkin/checkinConfig';
import { EMPTY_PRE_CHECK, preCheckDraft, preCheckMissing } from '../../features/checkin/preCheckForm';
import { createPainEntry } from '../../features/pain/painModel';
import { insertPainEntries } from '../../services/athleteSelfService';
import { todayTaipei } from '../../utils/taipeiDate';
import { preCheckOn } from '../../features/checkin/weekReport';
import { useWeekReport } from '../../features/checkin/useWeekReport';
import { useCopy } from '../../features/site-copy/useCopy';
import { choice } from './choice';
import WeekReport from './WeekReport';

const QUICK_SITES = [
  { code: 'hamstring', label: '大腿後側' },
  { code: 'shin_front', label: '小腿前側' },
  { code: 'achilles', label: '阿基里斯腱' },
  { code: 'knee_front', label: '膝蓋前面' },
  { code: 'calf', label: '小腿後側' },
  { code: 'heel_plantar', label: '腳跟、腳底' },
  { code: 'ankle', label: '腳踝' },
  { code: 'low_back', label: '下背' },
];

const MODES = [['ok', ['可以練，', '沒有痛']], ['tired', ['有點累']], ['pain', ['有地方痛']]];

/** 一題一列：左邊問題，右邊 1–5。5 代表什麼寫在題目下面，才知道自己按的是哪一頭 */
function Scale({ item, value, onPick }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
      <span className="min-w-[6rem] flex-1"><span className="block font-bold text-ink">{item.label}</span><span className="block text-xs leading-tight text-muted">5 {item.highLabel}</span></span>
      <div role="radiogroup" aria-label={item.label} className="pick-bar flex shrink-0 gap-1">
        {HOOPER_CHOICES.map((n) => <button key={n} type="button" role="radio" aria-checked={value === n} onClick={() => onPick(n)} className={choice(value === n, 'h-11 w-10 tabular-nums')}>{n}</button>)}
      </div>
    </div>
  );
}

/** 哪裡痛、多痛 */
function PainQuestions({ form, set }) {
  return (
    <div className="space-y-3">
      <p className="font-bold text-ink">哪裡痛？教練會看到，課表也會跟著改。</p>
      <div className="grid grid-cols-2 gap-1.5">
        {QUICK_SITES.map((s) => <button key={s.code} type="button" aria-pressed={form.siteCode === s.code} onClick={() => set({ siteCode: s.code })} className={choice(form.siteCode === s.code, 'px-3 text-left')}>{s.label}</button>)}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <span className="shrink-0 font-bold text-ink">多痛？10 最痛</span>
        <div className="pick-bar flex gap-1">
          {[2, 3, 4, 5, 7].map((n) => <button key={n} type="button" aria-pressed={form.painNrs === n} onClick={() => set({ painNrs: n })} className={choice(form.painNrs === n, 'h-11 w-10 tabular-nums')}>{n}</button>)}
        </div>
      </div>
    </div>
  );
}

/**
 * 練前的題目（存成 timing: 'pre'）。這四題只在這裡問，練後回報不再問。
 * 三個按鈕都要自己答完四題，不先選好，也不幫忙補數字；換按鈕時答過的會留著。
 * saved：今天已經填過、現在要改。說過有地方痛的不能在這裡改成沒有，免得警訊被按掉。
 */
export function PreCheckForm({ athlete, dateKey, saved = null, onSaved }) {
  const { submitPreCheck, showToast } = useApp();
  const keepPain = saved?.hasPain === true;
  const [mode, setMode] = useState(saved ? (keepPain ? 'ok' : 'tired') : null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(() => (saved ? { ...EMPTY_PRE_CHECK, hooper: Object.fromEntries(HOOPER_ITEMS.map((x) => [x.key, saved[x.key]])), hasPain: false } : EMPTY_PRE_CHECK));
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const missing = preCheckMissing(mode, form);
  const submit = async () => {
    if (!athlete?.id || saving || missing > 0) return;
    setSaving(true);
    try {
      const draft = { ...preCheckDraft(mode, form, dateKey), sleepHours: saved?.sleepHours ?? null, ...(keepPain ? { hasPain: true, redflags: saved.redflags || {} } : {}) };
      if (draft.hasPain && !keepPain) {
        const entry = createPainEntry({
          siteCode: form.siteCode,
          siteLabel: QUICK_SITES.find((s) => s.code === form.siteCode)?.label || form.siteCode,
          side: 'unknown',
          painTypes: [form.painNrs >= 4 ? 'ache' : 'tight'],
          nrs: form.painNrs,
          timing: 'during',
        });
        // 部位沒存到雲端也不擋住問卷，但要讓選手知道，才會記得當面講
        await insertPainEntries(athlete.id, dateKey, [entry]).catch(() => showToast?.('痛的部位沒有存到，記得直接跟教練說', 'error'));
      }
      await submitPreCheck(athlete.id, draft);
      onSaved?.();
    } finally {
      setSaving(false);
    }
  };

  const questions = (
    <div className="space-y-2.5">
      <p className="text-muted">1 最好，5 最差</p>
      {HOOPER_ITEMS.map((item) => <Scale key={item.key} item={item} value={form.hooper[item.key]} onPick={(n) => set({ hooper: { ...form.hooper, [item.key]: n } })} />)}
    </div>
  );

  return (
    <div data-guide="precheck" className="space-y-3 text-sm">
      {!saved && (
        <div className="pick-bar grid grid-cols-3 gap-2">
          {/* 三個一樣大、一樣顏色，要答的題目也一樣多：哪個比較省事，就會有人為了省事按哪個 */}
          {MODES.map(([id, label]) => <button key={id} type="button" disabled={saving} aria-pressed={mode === id} onClick={() => setMode(mode === id ? null : id)} className={choice(mode === id, 'min-h-14 px-1 text-base leading-tight')}>{label.map((x) => <span key={x} className="inline-block">{x}</span>)}</button>)}
        </div>
      )}

      {mode && (
        <div className={`space-y-4 ${saved ? '' : 'border-t border-line pt-3'}`}>
          {mode === 'pain' && <PainQuestions form={form} set={set} />}
          {questions}
          {keepPain && <p className="font-bold text-ink">哪裡痛已經記下來了。好一點或更痛，直接跟教練說。</p>}
          {mode === 'tired' && (
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-ink">有沒有哪裡痛？</span>
              <div className="pick-bar flex gap-1.5">
                {[[false, '沒有'], [true, '有']].map(([v, label]) => <button key={label} type="button" aria-pressed={form.hasPain === v} onClick={() => set({ hasPain: v })} className={choice(form.hasPain === v, 'h-11 px-5')}>{label}</button>)}
              </div>
            </div>
          )}
          {mode === 'tired' && form.hasPain && <PainQuestions form={form} set={set} />}
          <button type="button" disabled={saving || missing > 0} onClick={submit} className={`h-12 w-full rounded-xs border text-base font-bold ${missing > 0 ? 'border-line bg-surface text-muted' : 'border-track bg-track text-white hover:bg-track-dark'}`}>
            {saving ? '送出中…' : missing > 0 ? `還差 ${missing} 題` : '送出'}
          </button>
        </div>
      )}
    </div>
  );
}

/** 今天頁上的「本週回報」：平常只有一行，按一下看七天，再點一天進去改 */
function WeekRow({ athlete, dateKey, leaves }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const week = useWeekReport({ athlete, at: dateKey, today: dateKey, leaves });
  const owe = week.filter((d) => d.owe).length;
  return (
    <div data-guide="weekrow" className="border-t border-line">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-12 w-full items-center justify-between gap-2 text-base font-bold text-ink">
        <span>本週回報</span>
        <span className="flex items-center gap-1 text-sm">{owe > 0 && `${owe} 天練後沒填`}<ChevronDown aria-hidden="true" className={`h-5 w-5 transition-transform ${open ? 'rotate-180' : ''}`} /></span>
      </button>
      {open && <div className="pb-2"><WeekReport week={week} onPick={(d) => navigate(`/athlete/checkin?date=${d.date}`)} /></div>}
    </div>
  );
}

/** 今天頁最上面那張卡。trained：今天的課都按過練完了，就先請他填練後 */
export default function PreCheckCard({ athlete, today, trained = false, leaves = [] }) {
  const t = useCopy();
  const dateKey = today || todayTaipei();
  const checkedIn = hasCheckedInToday(athlete || {}, dateKey);
  const preDone = Boolean(preCheckOn(athlete, dateKey));
  const week = <WeekRow athlete={athlete} dateKey={dateKey} leaves={leaves} />;

  if (checkedIn || preDone || trained) {
    return (
      <section data-guide="checked" className="field-sheet px-4 pt-2 text-sm">
        <div className="flex min-h-12 items-center justify-between gap-2 pb-2">
          <span className="flex items-center gap-2 text-base font-bold text-turf"><Check className="h-5 w-5 shrink-0" />{checkedIn ? '今天的回報填好了' : trained ? '今天練完了' : '練前填好了'}</span>
          <Link to="/athlete/checkin?part=post" className={`inline-flex h-12 shrink-0 items-center rounded-xs px-5 text-base font-bold ${checkedIn ? 'tint-btn text-ink' : 'bg-track text-white'}`}>{checkedIn ? '看回報' : '填練後'}</Link>
        </div>
        {week}
      </section>
    );
  }
  return (
    <section className="field-sheet px-4 pt-4">
      <div data-guide="check" className="pb-3">
        <h2 className="band-top mb-3 py-3 text-base font-black text-ink">{t('athlete.checkin.preTitle')}</h2>
        <PreCheckForm athlete={athlete} dateKey={dateKey} />
      </div>
      {week}
    </section>
  );
}

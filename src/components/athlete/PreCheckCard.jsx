import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { hasCheckedInToday } from '../../pages/coach/today/rosterModel';
import { HOOPER_ITEMS } from '../../engine/loadEngine';
import { HOOPER_CHOICES } from '../../features/checkin/checkinConfig';
import { EMPTY_PRE_CHECK, preCheckDraft, preCheckMissing } from '../../features/checkin/preCheckForm';
import { createPainEntry } from '../../features/pain/painModel';
import { insertPainEntries } from '../../services/athleteSelfService';
import { todayTaipei } from '../../utils/taipeiDate';
import { choice } from './choice';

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
      <div role="radiogroup" aria-label={item.label} className="flex shrink-0 gap-1">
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
        <div className="flex gap-1">
          {[2, 3, 4, 5, 7].map((n) => <button key={n} type="button" aria-pressed={form.painNrs === n} onClick={() => set({ painNrs: n })} className={choice(form.painNrs === n, 'h-11 w-10 tabular-nums')}>{n}</button>)}
        </div>
      </div>
    </div>
  );
}

/**
 * 練前快填（存成 timing: 'pre'），練後回報在 /athlete/checkin，練前答過的四題不會再問。
 * 三個按鈕都要自己答完四題，不先選好，也不幫忙補數字；換按鈕時答過的會留著。
 */
export default function PreCheckCard({ athlete, today }) {
  const { submitPreCheck, showToast } = useApp();
  const dateKey = today || todayTaipei();
  const checkedIn = hasCheckedInToday(athlete || {}, dateKey);
  const preDone = athlete?.todayCheck?.date === dateKey && athlete?.todayCheck?.timing === 'pre';

  const [mode, setMode] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(EMPTY_PRE_CHECK);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  if (checkedIn || preDone) {
    return (
      <div data-guide="checked" className="field-sheet flex min-h-14 items-center justify-between gap-2 py-1.5 pl-4 pr-1.5 text-sm">
        <span className="flex items-center gap-2 font-bold text-turf"><Check className="h-5 w-5" />{checkedIn ? '今天的回報填好了' : '練前填好了'}</span>
        {checkedIn
          ? <Link to="/athlete/checkin" className="inline-flex h-11 items-center px-3 font-bold text-muted underline underline-offset-4">要改</Link>
          : <Link to="/athlete/checkin" className="inline-flex h-11 items-center px-3 font-bold text-muted underline underline-offset-4">填回報</Link>}
      </div>
    );
  }

  const missing = preCheckMissing(mode, form);
  const submit = async () => {
    if (!athlete?.id || saving || missing > 0) return;
    setSaving(true);
    try {
      const draft = preCheckDraft(mode, form, dateKey);
      if (draft.hasPain) {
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
    <section data-guide="check" className="field-sheet space-y-3 p-4 text-sm">
      <div className="band-top flex items-center justify-between gap-2 py-0.5">
        <h2 className="text-base font-black text-ink">今天身體怎麼樣？</h2>
        <Link to="/athlete/checkin" className="inline-flex h-11 items-center font-bold text-ink underline underline-offset-4">已經練完了</Link>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {/* 三個一樣大、一樣顏色，要答的題目也一樣多：哪個比較省事，就會有人為了省事按哪個 */}
        {MODES.map(([id, label]) => <button key={id} type="button" disabled={saving} aria-pressed={mode === id} onClick={() => setMode(mode === id ? null : id)} className={choice(mode === id, 'min-h-14 px-1 text-base leading-tight')}>{label.map((x) => <span key={x} className="inline-block">{x}</span>)}</button>)}
      </div>

      {mode && (
        <div className="space-y-4 border-t border-line pt-3">
          {mode === 'pain' && <PainQuestions form={form} set={set} />}
          {questions}
          {mode === 'tired' && (
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-ink">有沒有哪裡痛？</span>
              <div className="flex gap-1.5">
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
    </section>
  );
}

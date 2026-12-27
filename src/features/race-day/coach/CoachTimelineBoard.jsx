import { useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { md, weekdayText } from '../../coach-home/dateText';
import HomeCard, { smallBtn } from '../../coach-home/HomeCard';
import BoardDialog from '../meet-board/BoardDialog';
import { PLAN_STATUS_OPTIONS, sortWarmupItems } from '../raceDayModel';

const STATUS_LABEL = Object.fromEntries(PLAN_STATUS_OPTIONS.map((o) => [o.id, o.label]));
const field = 'h-11 w-full min-w-0 rounded-xs border border-line bg-surface px-2.5 text-base text-ink outline-none focus:border-track disabled:bg-paper';
const Label = ({ text, children }) => <label className="block min-w-0 space-y-1"><span className="block text-sm font-bold text-muted">{text}</span>{children}</label>;
const Time = ({ text, value, own }) => <span className="whitespace-nowrap">{text} <strong className="tabular-nums text-ink">{value || '沒填'}</strong>{own && <span className="ml-1">（改過）</span>}</span>;

/** 一位選手一場的熱身表 */
function PlanDialog({ item, meet, canEdit, onSave, onClose }) {
  const { athlete, entry, plan } = item;
  const [draft, setDraft] = useState(() => ({
    meet_id: meet.id, entry_id: entry.id, athlete_id: athlete.id,
    custom_race_time: plan?.custom_race_time || '', custom_checkin_time: plan?.custom_checkin_time || '',
    warmup_items: sortWarmupItems(plan?.warmup_items || []), athlete_note: plan?.athlete_note || '', coach_note: plan?.coach_note || '', status: plan?.status || 'planned',
  }));
  const [saving, setSaving] = useState(false);
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const step = (i, patch) => set({ warmup_items: draft.warmup_items.map((w, k) => (k === i ? { ...w, ...patch } : w)) });
  const save = async () => {
    setSaving(true);
    try {
      await onSave({ ...draft, warmup_items: sortWarmupItems(draft.warmup_items) });
      onClose();
    } catch {
      // 上層已經說沒有存到，視窗留著，內容不會不見
    } finally {
      setSaving(false);
    }
  };
  return (
    <BoardDialog wide title={athlete.name} sub={`${entry.eventName} ${entry.round || ''}`} onClose={onClose}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Label text="改起賽時間"><input type="time" disabled={!canEdit} value={draft.custom_race_time} onChange={(e) => set({ custom_race_time: e.target.value })} className={field} /></Label>
        <Label text="改檢錄時間"><input type="time" disabled={!canEdit} value={draft.custom_checkin_time} onChange={(e) => set({ custom_checkin_time: e.target.value })} className={field} /></Label>
        <Label text="現在到哪"><select disabled={!canEdit} value={draft.status} onChange={(e) => set({ status: e.target.value })} className={field}>{PLAN_STATUS_OPTIONS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select></Label>
      </div>
      <Label text="給這位選手的提醒"><textarea rows={2} disabled={!canEdit} value={draft.coach_note} onChange={(e) => set({ coach_note: e.target.value })} placeholder="例：前 400m 穩住 68 秒" className="w-full rounded-xs border border-line bg-surface p-2.5 text-base text-ink outline-none focus:border-track disabled:bg-paper" /></Label>
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-bold text-ink">熱身步驟</h3>
          {canEdit && <button type="button" onClick={() => set({ warmup_items: [...draft.warmup_items, { id: `w-${Date.now()}`, time: '', text: '', done: false }] })} className={smallBtn}>新增步驟</button>}
        </div>
        {draft.warmup_items.length === 0 && <p className="text-base text-muted">還沒有熱身步驟。</p>}
        {draft.warmup_items.map((w, i) => (
          <div key={w.id || i} className="grid grid-cols-[7.5rem_minmax(0,1fr)_2.75rem] items-center gap-1.5">
            <input type="time" aria-label={`第 ${i + 1} 步時間`} disabled={!canEdit} value={w.time || ''} onChange={(e) => step(i, { time: e.target.value })} className={field} />
            <input aria-label={`第 ${i + 1} 步內容`} disabled={!canEdit} value={w.text || ''} onChange={(e) => step(i, { text: e.target.value })} placeholder="做什麼" className={field} />
            {canEdit && <button type="button" aria-label={`刪除第 ${i + 1} 步`} onClick={() => set({ warmup_items: draft.warmup_items.filter((_, k) => k !== i) })} className="flex h-11 w-11 items-center justify-center text-muted hover:text-track"><Trash2 className="h-4 w-4" /></button>}
          </div>
        ))}
      </div>
      {draft.athlete_note && <p className="rounded-xs bg-paper p-3 text-base text-ink">選手寫的：{draft.athlete_note}</p>}
      {canEdit && <button type="button" disabled={saving} onClick={save} className="h-12 w-full rounded-xs bg-track text-base font-bold text-white disabled:opacity-50">{saving ? '儲存中…' : '儲存，選手也會看到'}</button>}
    </BoardDialog>
  );
}

/** 照起賽時間排：每個人幾點熱身、檢錄、起賽 */
export default function CoachTimelineBoard({ meet, rosterRows = [], canEditRace = false, onSavePlan }) {
  const [open, setOpen] = useState(null);
  const days = useMemo(() => {
    const map = new Map();
    for (const { athlete, entries, conflicts } of rosterRows) {
      const clash = new Set(conflicts.flatMap((c) => [`${c.date}|${c.first}`, `${c.date}|${c.second}`]));
      for (const x of entries) {
        const d = x.entry.date || '';
        map.set(d, [...(map.get(d) || []), { athlete, ...x, clash: clash.has(`${d}|${x.entry.eventName}`) }]);
      }
    }
    return [...map].sort(([a], [b]) => a.localeCompare(b)).map(([date, items]) => ({ date, items: items.sort((a, b) => (a.times.raceTime || '99').localeCompare(b.times.raceTime || '99')) }));
  }, [rosterRows]);

  if (!days.length) return <p className="field-sheet p-6 text-center text-base text-muted">還沒有人排項目。</p>;
  return (
    <div className="card-cols">
      {days.map(({ date, items }) => (
        <HomeCard key={date || 'none'} title={date ? `${md(date)} ${weekdayText(date)}` : '還沒選日期'} count={`${items.length} 人次`}>
          <ul className="divide-y divide-line border-t border-line">
            {items.map((x) => {
              const state = x.plan?.status || 'planned';
              return (
                <li data-guide="row" key={`${x.entry.id}-${x.athlete.id}`} className="flex items-center gap-3 px-4 py-2.5">
                  <strong className="w-[3.75rem] shrink-0 font-scoreboard text-2xl font-extrabold tabular-nums text-ink">{x.times.raceTime || '未定'}</strong>
                  <div className="min-w-0 flex-1">
                    <p className="text-base font-bold leading-snug text-ink">{x.athlete.name}<span className="ml-2 font-normal">{x.entry.eventName} {x.entry.round}</span></p>
                    <p className="flex flex-wrap gap-x-3 text-sm text-muted"><Time text="熱身" value={x.warmups.find((w) => w.time)?.time} /><Time text="檢錄" value={x.times.checkinTime} own={x.times.checkinManual} />{x.times.raceTimeManual && <span>起賽時間改過</span>}{state !== 'planned' && <strong className="text-turf">{STATUS_LABEL[state] || state}</strong>}</p>
                    {x.clash && <p className="text-sm font-bold text-alert">和另一項撞場</p>}
                    {x.plan?.coach_note && <p className="text-sm text-ink">提醒：{x.plan.coach_note}</p>}
                  </div>
                  <button type="button" onClick={() => setOpen(x)} className={smallBtn}>{canEditRace ? '改熱身' : '看熱身'}</button>
                </li>
              );
            })}
          </ul>
        </HomeCard>
      ))}
      {open && <PlanDialog key={`${open.entry.id}-${open.athlete.id}`} item={open} meet={meet} canEdit={canEditRace} onSave={onSavePlan} onClose={() => setOpen(null)} />}
    </div>
  );
}

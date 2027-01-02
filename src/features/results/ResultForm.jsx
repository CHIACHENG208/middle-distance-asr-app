import { useState } from 'react';
import { isWindAffectedEvent } from '../../engine/seasonEngine';
import { todayTaipei } from '../../utils/taipeiDate';
import { isRelayEvent } from './relayUtils';

const field = 'h-11 w-full rounded-xs border border-line bg-surface px-3 text-base text-ink outline-none focus:border-track';
const Label = ({ text, children, className = '' }) => <label className={`block space-y-1 ${className}`}><span className="text-sm font-bold text-muted">{text}</span>{children}</label>;

/** 登錄一筆正式成績。event／athleteId 從上一頁帶進來 */
export default function ResultForm({ athletes, trainingGroups, competitions, events, start, onSubmit }) {
  const today = todayTaipei();
  // 最近比完或正在比的先列，通常就是要登錄的那場
  const recent = [...competitions].filter((c) => c?.name && c.date && c.date <= today).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4);
  const [form, setForm] = useState({ athleteId: start?.athleteId || '', event: start?.event || '', meetName: recent[0]?.name || '', meetDate: recent[0]?.date || today, markRaw: '', wind: '', round: '決賽', place: '' });
  const [legs, setLegs] = useState(['', '', '', '']);
  const [saving, setSaving] = useState(false);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const relay = isRelayEvent(form.event);
  const windy = isWindAffectedEvent(form.event);
  const options = trainingGroups.map((g) => {
    const own = athletes.filter((a) => (a.groupId || 'distance') === g.id);
    return own.length ? <optgroup key={g.id} label={g.name}>{own.map((a) => <option key={a.id} value={a.id}>{a.name}　{a.mainEvent}</option>)}</optgroup> : null;
  });
  const ready = form.markRaw.trim() && form.event.trim() && form.meetName.trim() && (relay ? legs.filter(Boolean).length === 4 : form.athleteId);
  const submit = async (e) => {
    e.preventDefault();
    if (!ready || saving) return;
    setSaving(true);
    const ids = legs.filter(Boolean);
    const saved = await onSubmit({ ...form, athleteId: relay ? ids[0] : form.athleteId, relayAthleteIds: relay ? ids : undefined, wind: windy ? form.wind : '', notes: '' });
    setSaving(false);
    if (saved) set({ markRaw: '', place: '', wind: '' });
  };
  return (
    <form data-guide="form" data-block="form" onSubmit={submit} className="field-sheet overflow-hidden">
      <h2 className="card-band flex min-h-[3rem] items-center px-4 text-base font-black text-ink">登錄一筆成績</h2>
      <div className="space-y-4 border-t border-line p-4">
      {recent.length > 0 && (
        <div className="pick-bar flex flex-wrap gap-1.5">
          {recent.map((c) => <button key={c.id || c.name} type="button" aria-pressed={form.meetName === c.name} onClick={() => set({ meetName: c.name, meetDate: c.date })} className={`h-11 rounded-xs border px-3 text-sm font-bold ${form.meetName === c.name ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink hover:border-ink'}`}>{c.name}</button>)}
        </div>
      )}
      <div className="form-grid">
        <Label text="比賽" className="col-span-2"><input required value={form.meetName} onChange={(e) => set({ meetName: e.target.value })} className={field} /></Label>
        <Label text="日期"><input type="date" required value={form.meetDate} onChange={(e) => set({ meetDate: e.target.value })} className={field} /></Label>
        <Label text="賽別"><select value={form.round} onChange={(e) => set({ round: e.target.value })} className={field}>{[['預賽', '預賽'], ['準決賽', '準決賽'], ['決賽', '決賽'], ['測驗賽', '隊內測驗']].map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></Label>
        <Label text="項目"><input required list="md-track-events-list" value={form.event} onChange={(e) => set({ event: e.target.value })} placeholder="例：1500m" className={field} /></Label>
        {!relay && <Label text="選手"><select required value={form.athleteId} onChange={(e) => { const a = athletes.find((x) => x.id === e.target.value); set({ athleteId: e.target.value, ...(a?.mainEvent && !form.event ? { event: a.mainEvent } : {}) }); }} className={field}><option value="">選一位</option>{options}</select></Label>}
        <Label text="成績"><input required value={form.markRaw} onChange={(e) => set({ markRaw: e.target.value })} placeholder="例：4:15.30" className={`${field} font-bold tabular-nums`} /></Label>
        {windy && <Label text="風速，不知道可以空著"><input value={form.wind} onChange={(e) => set({ wind: e.target.value })} placeholder="例：+1.2" className={field} /></Label>}
        <Label text="名次，可以不填"><input value={form.place} onChange={(e) => set({ place: e.target.value })} placeholder="例：第 2 名" className={field} /></Label>
      </div>
      {relay && <div className="form-grid">{legs.map((id, i) => <Label key={i} text={`第 ${i + 1} 棒`}><select value={id} onChange={(e) => setLegs((prev) => prev.map((x, k) => (k === i ? e.target.value : x)))} className={field}><option value="">選一位</option>{options}</select></Label>)}</div>}
      <button type="submit" disabled={!ready || saving} className="h-12 w-full rounded-xs bg-track px-6 text-base font-bold text-white hover:bg-track-dark disabled:opacity-40">{saving ? '儲存中…' : '存成績'}</button>
      </div>
    </form>
  );
}

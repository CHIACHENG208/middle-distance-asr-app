import { useState } from 'react';
import NumberInput from '../../../components/common/NumberInput';
import { COMBINED_DIVISIONS, DIVISION_ORDER, guessDivisionForAthlete } from '../../../engine/combinedEvents';
import { addDaysToDateKey, todayTaipei } from '../../../utils/taipeiDate';

const field = 'h-11 w-full rounded-xs border border-line bg-surface px-3 text-sm text-ink outline-none focus:border-track';
const Label = ({ text, children, className = '' }) => <label className={`block space-y-1 ${className}`}><span className="text-sm font-bold text-muted">{text}</span>{children}</label>;

/** 開一場新的，或補登以前的。past：補登，可以只填總分 */
export default function SessionForm({ athletes, trainingGroups, competitions, athlete, past = false, onSubmit, onCancel }) {
  const today = todayTaipei();
  // 補登列比完的，新的一場列這幾天和接下來的
  const near = (competitions || [])
    .filter((c) => c?.name && c.date && (past ? c.date <= today : c.date >= addDaysToDateKey(today, -5)))
    .sort((a, b) => (past ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)))
    .slice(0, 4);
  const [form, setForm] = useState(() => {
    const division = guessDivisionForAthlete(athlete);
    const meet = past ? null : near.find((c) => c.date <= today) || near[0];
    return { athleteId: athlete?.id || '', division, meetName: meet?.name || '', date: meet?.date || (past ? '' : today), target: past ? '' : COMBINED_DIVISIONS[division].defaultTarget, kind: 'marks', total: '' };
  });
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const total = Math.round(Number(form.total) || 0);
  const totalOnly = past && form.kind === 'total';
  const ready = form.athleteId && form.meetName.trim() && form.date && (!totalOnly || (total > 0 && total <= 10000));
  const pickAthlete = (id) => {
    const division = guessDivisionForAthlete(athletes.find((a) => a.id === id));
    set({ athleteId: id, division, ...(past ? {} : { target: COMBINED_DIVISIONS[division].defaultTarget }) });
  };
  const submit = (e) => {
    e.preventDefault();
    if (!ready) return;
    const goal = Math.min(10000, Math.round(Number(form.target) || 0));
    onSubmit({ athlete_id: form.athleteId, division_id: form.division, meet_name: form.meetName, start_date: form.date, target: goal || null, ...(totalOnly ? { total_only: total } : {}) });
  };
  return (
    <form onSubmit={submit} className="field-sheet space-y-4 p-4">
      <h2 className="band-top text-base font-black text-ink">{past ? '補登以前的全能成績' : '開始一場全能'}</h2>
      {near.length > 0 && (
        <div className="pick-bar flex flex-wrap gap-1.5">
          {near.map((c) => {
            const on = form.meetName === c.name && form.date === c.date;
            return <button key={c.id || c.name} type="button" aria-pressed={on} onClick={() => set({ meetName: c.name, date: c.date })} className={`h-11 rounded-xs border px-3 text-sm font-bold ${on ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink hover:border-ink'}`}>{c.name}</button>;
          })}
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Label text="選手"><select required value={form.athleteId} onChange={(e) => pickAthlete(e.target.value)} className={field}><option value="">選一位</option>{trainingGroups.map((g) => {
          const own = athletes.filter((a) => (a.groupId || 'distance') === g.id);
          return own.length ? <optgroup key={g.id} label={g.name}>{own.map((a) => <option key={a.id} value={a.id}>{a.name}　{a.mainEvent}</option>)}</optgroup> : null;
        })}</select></Label>
        <Label text="組別"><select value={form.division} onChange={(e) => set({ division: e.target.value, ...(past ? {} : { target: COMBINED_DIVISIONS[e.target.value].defaultTarget }) })} className={field}>{DIVISION_ORDER.map((id) => <option key={id} value={id}>{COMBINED_DIVISIONS[id].name}</option>)}</select></Label>
        <Label text="比賽"><input required maxLength={80} value={form.meetName} onChange={(e) => set({ meetName: e.target.value })} className={field} /></Label>
        <Label text="第一天日期"><input type="date" required max={past ? today : undefined} value={form.date} onChange={(e) => set({ date: e.target.value })} className={field} /></Label>
        {!past && <Label text="目標總分，可以改"><NumberInput min="0" max="10000" value={form.target} onChange={(e) => set({ target: e.target.value })} className={field} /></Label>}
        {past && <Label text="有哪些資料"><select value={form.kind} onChange={(e) => set({ kind: e.target.value })} className={field}><option value="marks">有每一項成績</option><option value="total">只記得總分</option></select></Label>}
        {totalOnly && <Label text="總分"><NumberInput min="1" max="10000" value={form.total} onChange={(e) => set({ total: e.target.value })} className={field} /></Label>}
      </div>
      <div className="flex gap-2">
        <button type="submit" disabled={!ready} className="h-11 rounded-xs bg-track px-6 text-sm font-bold text-white hover:bg-track-dark disabled:opacity-40">{totalOnly ? '存總分' : past ? '接著填各項' : '開始'}</button>
        <button type="button" onClick={onCancel} className="h-11 rounded-xs border border-line bg-surface px-4 text-sm font-bold text-ink">取消</button>
      </div>
    </form>
  );
}

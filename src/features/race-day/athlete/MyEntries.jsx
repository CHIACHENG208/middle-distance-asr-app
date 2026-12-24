import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import NumberInput from '../../../components/common/NumberInput';
import { defaultLeadMinsForEvent } from '../personalRaceTimeline';
import { weekdayOf } from '../raceCountdown';
import { clashText } from '../clashModel';
import AthleteWarmupPlanner from './AthleteWarmupPlanner';

const ROUNDS = ['預賽', '複賽', '準決賽', '決賽', '計時決賽'];
const EVENTS = ['100m', '200m', '400m', '800m', '1500m', '3000m', '100mH', '110mH', '400mH', '2000m障礙', '4x100m接力', '4x400m接力', '跳高', '跳遠', '三級跳遠', '鉛球', '鐵餅', '標槍', '全能運動'];
const field = 'h-11 w-full rounded-xs border border-line bg-surface px-2.5 text-sm text-ink outline-none focus:border-track';

function AddForm({ date, mainEvent, onAdd, onClose }) {
  const [f, setF] = useState({ date, eventName: EVENTS.includes(mainEvent) ? mainEvent : '100m', round: '預賽', raceTime: '', leadMins: defaultLeadMinsForEvent(mainEvent || '100m'), laneOrHeat: '' });
  const set = (patch) => setF((prev) => ({ ...prev, ...patch }));
  return (
    <form onSubmit={(e) => { e.preventDefault(); onAdd(f); onClose(); }} className="grid grid-cols-2 gap-3 border-t border-line p-4 text-sm">
      <label className="space-y-1"><span className="text-muted">日期</span><input type="date" required value={f.date} onChange={(e) => set({ date: e.target.value })} className={field} /></label>
      <label className="space-y-1"><span className="text-muted">幾點比</span><input type="time" required value={f.raceTime} onChange={(e) => set({ raceTime: e.target.value })} className={field} /></label>
      <label className="space-y-1"><span className="text-muted">項目</span><select value={f.eventName} onChange={(e) => set({ eventName: e.target.value, leadMins: defaultLeadMinsForEvent(e.target.value) })} className={field}>{EVENTS.map((x) => <option key={x}>{x}</option>)}</select></label>
      <label className="space-y-1"><span className="text-muted">賽別</span><select value={f.round} onChange={(e) => set({ round: e.target.value })} className={field}>{ROUNDS.map((x) => <option key={x}>{x}</option>)}</select></label>
      <label className="space-y-1"><span className="text-muted">提早幾分鐘檢錄</span><NumberInput min={10} max={180} value={f.leadMins} onChange={(e) => set({ leadMins: Number(e.target.value) || 0 })} className={field} /></label>
      <label className="space-y-1"><span className="text-muted">組別、道次（可以空著）</span><input value={f.laneOrHeat} onChange={(e) => set({ laneOrHeat: e.target.value })} placeholder="第 3 組第 5 道" className={field} /></label>
      <div className="col-span-2 flex gap-2"><button type="submit" className="h-12 flex-1 rounded-xs bg-track font-bold text-white">加入</button><button type="button" onClick={onClose} className="h-12 rounded-xs border border-line px-5 font-bold text-ink">取消</button></div>
    </form>
  );
}

/** 我的項目：看時間、填成績、調整熱身。教練排的不能刪，自己加的可以 */
export default function MyEntries({ entries, meet, plans, athlete, defaultDate, conflicts, gatherOf = () => '', onAdd, onRemove, onRecord, onSavePlan, showToast }) {
  const [adding, setAdding] = useState(false);
  const planOf = (id) => plans.find((p) => p.entry_id === id) || null;
  return (
    <section data-guide="entries" className="field-sheet overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2.5"><h2 className="text-base font-bold text-ink">我的項目</h2><button type="button" onClick={() => setAdding((v) => !v)} className="inline-flex h-11 items-center gap-1 px-2 text-sm font-bold text-ink"><Plus className="h-4 w-4" />自己加一項</button></div>
      {adding && <AddForm date={defaultDate} mainEvent={athlete?.mainEvent} onAdd={onAdd} onClose={() => setAdding(false)} />}
      {conflicts.map((c) => <p key={`${c.firstId}-${c.secondId}`} className="border-t border-line bg-sand-tint px-4 py-2.5 text-sm text-ink">{c.clash ? `${clashText(c.clash)}先跟教練說。` : `${c.firstLabel}和${c.secondLabel}只差 ${c.gapMins} 分鐘。先跟檢錄處和教練說。`}</p>)}
      {!entries.length && !adding && <p className="border-t border-line p-4 text-sm text-muted">還沒有項目。教練排好會出現在這裡，也可以自己先加。</p>}
      <ul className="divide-y divide-line border-t border-line">
        {entries.map((e) => {
          const official = meet?.entries?.find((x) => x.id === e.officialEntryId);
          const plan = planOf(e.officialEntryId);
          return (
            <li key={e.id} className="px-4 py-3">
              <div className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <strong className="text-base text-ink">{e.eventName} {e.round}</strong>
                  <p className="text-sm tabular-nums text-muted">{Number(e.date.slice(5, 7))}/{Number(e.date.slice(8, 10))}（{weekdayOf(e.date).replace('週', '')}）{[gatherOf(e.date) && `${gatherOf(e.date)} 集合`, e.checkinTime && `${e.checkinTime} 檢錄`, e.raceTime ? `${e.raceTime} 比賽` : '時間未定', e.laneOrHeat].filter(Boolean).join('，')}</p>
                </div>
                <button type="button" onClick={() => onRecord(e)} className="h-11 shrink-0 rounded-xs border border-line px-3 text-sm font-bold tabular-nums text-ink">{e.resultMark || '填成績'}</button>
                {e.source === 'self' && <button type="button" aria-label={`刪除${e.eventName}`} onClick={() => onRemove(e.id)} className="flex h-11 w-9 items-center justify-center text-muted"><Trash2 className="h-4 w-4" /></button>}
              </div>
              {(plan?.coach_note || official?.coachWarmupNote) && <p className="mt-2 text-sm text-ink"><span className="text-muted">教練：</span>{plan?.coach_note || official.coachWarmupNote}</p>}
              {official && (
                <details className="mt-1 text-sm"><summary className="flex min-h-11 cursor-pointer items-center text-muted underline underline-offset-4">調整時間和熱身步驟</summary>
                  <AthleteWarmupPlanner meetId={meet.id} athleteId={athlete.id} entry={official} plan={plan} defaultCheckinMins={meet.default_checkin_mins} onSave={onSavePlan} showToast={showToast} />
                </details>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

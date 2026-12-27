import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import NumberInput from '../../../components/common/NumberInput';
import { todayTaipei } from '../../../utils/taipeiDate';
import { md, weekdayText } from '../../coach-home/dateText';
import HomeCard, { smallBtn } from '../../coach-home/HomeCard';
import { meetDays } from '../meetDayModel';
import { DEFAULT_CHECKIN_MINS, formatHHMM, inferEventCategory, parseHHMM, shiftMeetEntryTimes } from '../raceDayModel';
import { findPrelimCandidates, toggleAthleteInList } from '../raceRosterModel';
import EntryPicker from './EntryPicker';

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const LEADS = [['track', '徑賽'], ['field', '田賽'], ['relay', '接力'], ['combined', '全能']];
const field = 'h-11 w-full min-w-0 rounded-xs border border-line bg-surface px-2.5 text-base text-ink outline-none focus:border-track disabled:bg-paper';
const dayText = (d) => (ISO.test(d || '') ? `${md(d)} ${weekdayText(d)}` : d || '還沒選日期');
const timesOf = (e) => (e.timeSlots || []).map((s) => s.time).join(' / ');

function parseSlotsInput(raw) {
  const parts = String(raw || '').match(/\d{1,2}:\d{2}/g) || [];
  const valid = [...new Set(parts.map((p) => parseHHMM(p)).filter((m) => m !== null).map(formatHHMM))];
  return valid.map((time, idx) => ({ label: valid.length > 1 ? `第${idx + 1}組` : '起賽', time }));
}

/** 標題放在欄位上面，寬的時候一場排成一列 */
const Cell = ({ text, className = '', children }) => <label className={`entry-cell ${className}`}><span className="text-xs text-muted">{text}</span>{children}</label>;

export default function MeetEntryEditor({ meet, athletes = [], trainingGroups = [], canEditRace = false, onUpdateMeet, showToast }) {
  const [pickingId, setPickingId] = useState(null);
  const [delayDate, setDelayDate] = useState('');

  const entries = meet?.entries || [];
  const dates = [...new Set(entries.map((e) => e.date).filter(Boolean))].sort();
  const days = [...new Set([...meetDays(meet), ...entries.map((e) => e.date || '')])].sort();
  const defaults = { ...DEFAULT_CHECKIN_MINS, ...(meet?.default_checkin_mins || {}) };
  const nameOf = new Map(athletes.map((a) => [a.id, a.name]));
  const save = (next) => canEditRace && onUpdateMeet({ ...meet, entries: next });

  const delay = (mins) => {
    save(shiftMeetEntryTimes(entries, { date: delayDate || null, deltaMins: mins }));
    showToast?.(`${delayDate ? dayText(delayDate) : '全部'}的場次延後 ${mins} 分`);
  };
  const add = (date) => {
    const id = `ent-${Date.now()}`;
    save([...entries, { id, date, eventName: '1500m', round: '決賽', category: 'track', timeSlots: [{ label: '起賽', time: '09:30' }], checkinBeforeMin: null, coachWarmupNote: '', athleteIds: [], delayMins: 0 }]);
    setPickingId(id);
  };
  const change = (id, patch) => save(entries.map((e) => (e.id !== id ? e : { ...e, ...patch, ...(patch.eventName !== undefined ? { category: inferEventCategory(patch.eventName) } : {}) })));
  const takePrelims = (id, ids) => {
    save(entries.map((e) => (e.id === id ? { ...e, athleteIds: [...new Set([...(e.athleteIds || []), ...ids])] } : e)));
    showToast?.(`已帶入 ${ids.length} 位預賽選手`);
  };

  // 同一天照時間排，還沒填時間的排最後。存檔的順序不變
  const ofDay = (d) => entries.filter((e) => (e.date || '') === d).sort((a, b) => (timesOf(a) || '99').localeCompare(timesOf(b) || '99'));

  const row = (e) => {
    const picking = pickingId === e.id;
    const people = (e.athleteIds || []).map((id) => nameOf.get(id)).filter(Boolean);
    const prelims = picking ? findPrelimCandidates(entries, e) : [];
    return (
      <li data-guide="entry" key={e.id} className="space-y-2 px-4 py-3">
        <div className="entry-row">
          <Cell text="項目" className="entry-event"><input disabled={!canEditRace} value={e.eventName || ''} onChange={(x) => change(e.id, { eventName: x.target.value })} placeholder="例：1500m" className={`${field} font-bold`} /></Cell>
          <Cell text="賽別"><input disabled={!canEditRace} value={e.round || ''} onChange={(x) => change(e.id, { round: x.target.value })} placeholder="預賽、決賽" className={field} /></Cell>
          <Cell text="時間，分組用 / 隔開"><input disabled={!canEditRace} defaultValue={timesOf(e)} key={`${e.id}-${timesOf(e)}`} onBlur={(x) => x.target.value.trim() !== timesOf(e) && change(e.id, { timeSlots: parseSlotsInput(x.target.value) })} placeholder="10:30 / 10:48" className={`${field} tabular-nums`} /></Cell>
          <Cell text="提早幾分檢錄"><NumberInput disabled={!canEditRace} value={e.checkinBeforeMin ?? ''} placeholder={String(defaults[e.category || inferEventCategory(e.eventName)] ?? 25)} onChange={(x) => change(e.id, { checkinBeforeMin: x.target.value === '' ? null : Number(x.target.value) })} className={`${field} tabular-nums`} /></Cell>
          <Cell text="哪一天"><select disabled={!canEditRace} value={e.date || ''} onChange={(x) => change(e.id, { date: x.target.value })} className={field}>{days.map((d) => <option key={d || 'none'} value={d}>{dayText(d)}</option>)}</select></Cell>
          {canEditRace && <button type="button" aria-label={`刪除 ${e.eventName}${e.round || ''}`} onClick={() => save(entries.filter((x) => x.id !== e.id))} className="entry-del flex h-11 w-11 items-center justify-center rounded-xs text-muted hover:text-track"><Trash2 className="h-4 w-4" /></button>}
        </div>
        <div className="entry-who">
          <div className="flex items-start gap-3">
            <p className="min-w-0 flex-1 py-2.5 text-base leading-snug text-ink"><strong className="mr-2 whitespace-nowrap">{people.length} 人</strong>{people.join('、') || <span className="text-muted">還沒選人</span>}</p>
            {canEditRace && <button type="button" aria-expanded={picking} onClick={() => setPickingId(picking ? null : e.id)} className={smallBtn}>{picking ? '選好了' : '選人'}</button>}
          </div>
          <input disabled={!canEditRace} aria-label={`${e.eventName} 熱身建議`} value={e.coachWarmupNote || ''} onChange={(x) => change(e.id, { coachWarmupNote: x.target.value })} placeholder="熱身建議，選手看得到。例：賽前 50 分慢跑 12 分，4×80m 漸快" className={field} />
        </div>
        {picking && <EntryPicker entry={e} athletes={athletes} groups={trainingGroups} prelimIds={prelims} onToggle={(id) => save(toggleAthleteInList(entries, e.id, id))} onTakePrelims={() => takePrelims(e.id, prelims)} />}
      </li>
    );
  };

  return (
    <div className="entry-grid">
      {canEditRace && (
        <HomeCard block="entry-tools" title="時間設定">
          <div data-guide="delay" className="space-y-2 border-t border-line px-4 py-3">
            <p className="text-sm font-bold text-ink">大會延誤，往後延</p>
            <div className="flex flex-wrap gap-1.5">
              <select aria-label="延後哪一天" value={delayDate} onChange={(e) => setDelayDate(e.target.value)} className={`${field} !w-auto`}><option value="">全部日期</option>{dates.map((d) => <option key={d} value={d}>{dayText(d)}</option>)}</select>
              {[10, 15, 20, 30].map((m) => <button key={m} type="button" disabled={!entries.length} onClick={() => delay(m)} className={`${smallBtn} tabular-nums`}>+{m} 分</button>)}
            </div>
          </div>
          <div data-guide="lead" className="space-y-2 border-t border-line px-4 py-3">
            <p className="text-sm font-bold text-ink">檢錄提早幾分鐘</p>
            <div className="grid grid-cols-4 gap-2">
              {LEADS.map(([k, label]) => (
                <label key={k} className="space-y-1 text-sm text-muted"><span className="block">{label}</span>
                  <NumberInput min={5} max={120} value={defaults[k]} onChange={(e) => onUpdateMeet({ ...meet, default_checkin_mins: { ...defaults, [k]: Number(e.target.value) || DEFAULT_CHECKIN_MINS[k] } })} className={`${field} text-center font-bold tabular-nums`} />
                </label>
              ))}
            </div>
          </div>
        </HomeCard>
      )}
      <div className="entry-days space-y-3.5">
        {(days.length ? days : [meet.start_date || todayTaipei()]).map((d) => {
          const list = ofDay(d);
          return (
            <HomeCard key={d || 'none'} title={dayText(d)} count={`${list.length} 場`} action={canEditRace && <button type="button" onClick={() => add(d || meet.start_date || todayTaipei())} className={smallBtn}>新增場次</button>}>
              {list.length ? <ul className="divide-y divide-line border-t border-line">{list.map(row)}</ul> : <p className="border-t border-line px-4 py-3 text-base text-muted">這天還沒有場次。</p>}
            </HomeCard>
          );
        })}
      </div>
    </div>
  );
}

import { useMemo, useState } from 'react';
import { Bookmark, Check, ListChecks, Plus, RotateCcw, Trash2 } from 'lucide-react';
import {
  PLAN_STATUS_OPTIONS,
  applyWarmupTemplate,
  parseHHMM,
  resolveEffectiveTimes,
  sortWarmupItems,
} from '../raceDayModel';
import { loadWarmupTemplate, saveWarmupTemplate } from '../../../services/raceDayService';

export default function AthleteWarmupPlanner({
  meetId,
  athleteId,
  entry,
  plan,
  defaultCheckinMins,
  onSave,
  showToast,
}) {
  const [raceTime, setRaceTime] = useState(plan?.custom_race_time || '');
  const [checkinTime, setCheckinTime] = useState(plan?.custom_checkin_time || '');
  const [warmups, setWarmups] = useState(() => sortWarmupItems(plan?.warmup_items || []));
  const [status, setStatus] = useState(plan?.status || 'planned');
  const [athleteNote, setAthleteNote] = useState(plan?.athlete_note || '');
  const [saving, setSaving] = useState(false);

  const times = useMemo(
    () =>
      resolveEffectiveTimes(
        entry,
        { custom_race_time: raceTime, custom_checkin_time: checkinTime },
        defaultCheckinMins
      ),
    [entry, raceTime, checkinTime, defaultCheckinMins]
  );

  const handleSaveTemplate = () => {
    const chkMins = parseHHMM(times.checkinTime);
    const tpl = warmups
      .filter((w) => String(w.text || '').trim())
      .map((w) => {
        const wMins = parseHHMM(w.time);
        return {
          beforeCheckinMin: chkMins !== null && wMins !== null ? Math.max(0, chkMins - wMins) : null,
          text: w.text.trim(),
        };
      });
    if (tpl.length === 0) {
      showToast?.('至少要有一個步驟');
      return;
    }
    saveWarmupTemplate(athleteId, tpl);
    showToast?.('已存成我的慣用熱身範本');
  };

  const handleApplyTemplate = () => {
    const tpl = loadWarmupTemplate(athleteId);
    if (!tpl || tpl.length === 0) {
      showToast?.('還沒有存過常用的熱身');
      return;
    }
    setWarmups(sortWarmupItems(applyWarmupTemplate(tpl, times.checkinTime)));
    showToast?.('已依本場檢錄時間套用慣用熱身');
  };

  const handleSavePlan = async () => {
    setSaving(true);
    try {
      await onSave({
        meet_id: meetId,
        entry_id: entry.id,
        athlete_id: athleteId,
        custom_race_time: raceTime || null,
        custom_checkin_time: checkinTime || null,
        warmup_items: sortWarmupItems(warmups),
        athlete_note: athleteNote,
        coach_note: plan?.coach_note || '',
        status,
      });
    } finally {
      setSaving(false);
    }
  };

  const slots = entry.timeSlots || [];

  return (
    <div className="space-y-3 pb-2 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="font-bold text-sm text-ink">
          {entry.date} · {entry.eventName}（{entry.round}）
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="h-11 rounded border border-line bg-paper px-2 font-bold text-ink"
        >
          {PLAN_STATUS_OPTIONS.map((o) => (
            <option key={o.id} value={o.id}>{o.label}</option>
          ))}
        </select>
      </div>

      {entry.coachWarmupNote && (
        <div className="rounded bg-paper px-2.5 py-1.5 text-ink">
          <span className="font-bold text-track">項目熱身建議：</span>
          {entry.coachWarmupNote}
        </div>
      )}
      {plan?.coach_note && (
        <div className="rounded bg-turf-tint px-2.5 py-1.5 font-bold text-turf">
          教練給你的提醒：{plan.coach_note}
        </div>
      )}

      {slots.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-muted">我在哪一組：</span>
          {slots.map((s) => (
            <button
              key={s.time}
              type="button"
              onClick={() => setRaceTime(s.time)}
              className={`h-11 rounded border px-2 font-mono font-bold ${
                times.raceTime === s.time
                  ? 'border-track bg-track text-white'
                  : 'border-line bg-paper text-ink'
              }`}
            >
              {s.label} {s.time}
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <label className="space-y-1">
          <span className="text-muted">起賽時間</span>
          <input
            type="time"
            value={raceTime || times.raceTime}
            onChange={(e) => setRaceTime(e.target.value)}
            className="w-full h-11 rounded border border-line bg-paper px-2 font-mono font-bold text-track"
          />
        </label>
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-muted">檢錄（前 {times.leadMins} 分）</span>
            {times.checkinManual && (
              <button
                type="button"
                onClick={() => setCheckinTime('')}
                className="inline-flex items-center gap-0.5 text-[0.6875rem] font-bold text-track"
              >
                <RotateCcw className="h-3 w-3" />改回自動
              </button>
            )}
          </div>
          <input
            type="time"
            value={checkinTime || times.checkinTime}
            onChange={(e) => setCheckinTime(e.target.value)}
            className="w-full h-11 rounded border border-line bg-paper px-2 font-mono font-bold text-ink"
          />
        </div>
      </div>

      <div className="space-y-1.5 pt-1">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <span className="font-bold text-ink">我的熱身步驟</span>
          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={handleApplyTemplate}
              className="inline-flex h-11 items-center gap-1 rounded border border-line bg-paper px-2 font-bold text-ink"
            >
              <ListChecks className="h-3 w-3 text-track" />套用慣用
            </button>
            <button
              type="button"
              onClick={handleSaveTemplate}
              className="inline-flex h-11 items-center gap-1 rounded border border-line bg-paper px-2 font-bold text-ink"
            >
              <Bookmark className="h-3 w-3" />存成慣用
            </button>
            <button
              type="button"
              onClick={() =>
                setWarmups([...warmups, { id: `w-${Date.now()}`, time: '', text: '', done: false }])
              }
              className="inline-flex h-11 items-center gap-1 rounded border border-track bg-track-tint px-2 font-bold text-track"
            >
              <Plus className="h-3 w-3" />新增
            </button>
          </div>
        </div>

        {warmups.map((w, idx) => (
          <div key={w.id || idx} className="flex flex-wrap items-center gap-1.5 sm:flex-nowrap">
            <input
              type="checkbox"
              checked={Boolean(w.done)}
              onChange={(e) => {
                const next = [...warmups];
                next[idx] = { ...w, done: e.target.checked };
                setWarmups(next);
              }}
            />
            <input
              type="time"
              value={w.time || ''}
              onChange={(e) => {
                const next = [...warmups];
                next[idx] = { ...w, time: e.target.value };
                setWarmups(next);
              }}
              className="h-11 w-[7.5rem] flex-1 sm:w-28 sm:flex-none rounded border border-line bg-paper px-1.5 font-mono text-ink"
            />
            <input
              type="text"
              value={w.text || ''}
              onChange={(e) => {
                const next = [...warmups];
                next[idx] = { ...w, text: e.target.value };
                setWarmups(next);
              }}
              placeholder="熱身內容（例：慢跑 10 分）"
              className={`order-last h-11 min-w-0 flex-[1_0_100%] rounded sm:order-none sm:flex-1 border border-line bg-paper px-2 text-ink ${w.done ? 'line-through opacity-60' : ''}`}
            />
            <button
              type="button"
              onClick={() => setWarmups(warmups.filter((_, i) => i !== idx))}
              className="flex h-11 w-11 shrink-0 items-center justify-center text-muted hover:text-track"
              aria-label="刪除步驟"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-2 pt-1">
        <input
          type="text"
          value={athleteNote}
          onChange={(e) => setAthleteNote(e.target.value)}
          placeholder="個人備註（給自己或教練看）"
          className="flex-1 h-11 rounded border border-line bg-paper px-2.5 text-ink"
        />
        <button
          type="button"
          disabled={saving}
          onClick={handleSavePlan}
          className="inline-flex h-11 shrink-0 items-center gap-1 rounded bg-track px-3 font-bold text-white hover:bg-track-dark disabled:opacity-50"
        >
          <Check className="h-3.5 w-3.5" />
          {saving ? '儲存中…' : '儲存'}
        </button>
      </div>
    </div>
  );
}

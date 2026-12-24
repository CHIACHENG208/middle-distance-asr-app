import NumberInput from '../../../components/common/NumberInput';
import { useState } from 'react';
import { ArrowUpRight, Clock, Plus, Trash2, Users } from 'lucide-react';
import {
  DEFAULT_CHECKIN_MINS,
  inferEventCategory,
  parseHHMM,
  formatHHMM,
  shiftMeetEntryTimes,
} from '../raceDayModel';
import { findPrelimCandidates, toggleAthleteInList } from '../raceRosterModel';
import { todayTaipei } from '../../../utils/taipeiDate';

function parseSlotsInput(raw) {
  const parts = String(raw || '').match(/\d{1,2}:\d{2}/g) || [];
  const valid = [...new Set(parts.map((p) => parseHHMM(p)).filter((m) => m !== null).map(formatHHMM))];
  return valid.map((time, idx) => ({ label: valid.length > 1 ? `第${idx + 1}組` : '起賽', time }));
}

export default function MeetEntryEditor({ meet, athletes = [], canEditRace = false, onUpdateMeet, showToast }) {
  const [pickingEntryId, setPickingEntryId] = useState(null);
  const [delayDate, setDelayDate] = useState('');

  const entries = meet?.entries || [];
  const dates = [...new Set(entries.map((e) => e.date).filter(Boolean))].sort();
  const defaults = { ...DEFAULT_CHECKIN_MINS, ...(meet?.default_checkin_mins || {}) };

  const handleDelay = (deltaMins) => {
    if (!canEditRace) return;
    const next = shiftMeetEntryTimes(entries, { date: delayDate || null, deltaMins });
    onUpdateMeet({ ...meet, entries: next });
    showToast?.(`已將${delayDate || '全賽會'}場次順延 +${deltaMins} 分鐘`);
  };

  const handleAddEntry = () => {
    if (!canEditRace) return;
    const newEntry = {
      id: `ent-${Date.now()}`,
      date: meet.start_date || todayTaipei(),
      eventName: '1500m',
      round: '決賽',
      category: 'track',
      timeSlots: [{ label: '起賽', time: '09:30' }],
      checkinBeforeMin: null,
      coachWarmupNote: '',
      athleteIds: [],
      delayMins: 0,
    };
    onUpdateMeet({ ...meet, entries: [...entries, newEntry] });
  };

  const updateEntry = (id, patch) => {
    if (!canEditRace) return;
    const next = entries.map((e) => {
      if (e.id !== id) return e;
      const merged = { ...e, ...patch };
      if (patch.eventName !== undefined) merged.category = inferEventCategory(patch.eventName);
      return merged;
    });
    onUpdateMeet({ ...meet, entries: next });
  };

  const removeEntry = (id) => {
    if (!canEditRace) return;
    onUpdateMeet({ ...meet, entries: entries.filter((e) => e.id !== id) });
  };

  const handleSelectAllPrelims = (entryId, prelimIds) => {
    if (!canEditRace || prelimIds.length === 0) return;
    const next = entries.map((e) =>
      e.id === entryId ? { ...e, athleteIds: [...new Set([...(e.athleteIds || []), ...prelimIds])] } : e
    );
    onUpdateMeet({ ...meet, entries: next });
    showToast?.(`已帶入 ${prelimIds.length} 位預賽選手`);
  };

  return (
    <div className="space-y-3 text-xs">
      {canEditRace && (
        <div className="field-sheet p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div data-guide="delay" className="flex flex-wrap items-center gap-1.5">
              <Clock className="h-4 w-4 text-track" />
              <span className="font-bold text-ink">大會延誤，全部順延：</span>
              <select
                value={delayDate}
                onChange={(e) => setDelayDate(e.target.value)}
                className="h-10 rounded border border-line bg-surface px-2 text-ink"
              >
                <option value="">全部日期</option>
                {dates.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
              {[10, 15, 20, 30].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => handleDelay(m)}
                  className="h-10 rounded border border-sand bg-sand-tint px-2.5 font-bold text-sand hover:opacity-85"
                >
                  +{m}分
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleAddEntry}
              className="inline-flex h-10 items-center gap-1 rounded bg-track px-3 font-bold text-white hover:bg-track-dark"
            >
              <Plus className="h-3.5 w-3.5" />
              新增場次
            </button>
          </div>

          <div data-guide="lead" className="flex flex-wrap items-center gap-3 border-t border-line pt-2.5">
            <span className="font-bold text-muted">賽會預設檢錄提前(分)：</span>
            {[
              ['track', '徑賽'],
              ['field', '田賽'],
              ['relay', '接力'],
              ['combined', '全能'],
            ].map(([k, label]) => (
              <label key={k} className="inline-flex items-center gap-1">
                <span className="text-ink">{label}</span>
                <NumberInput
                  min={5}
                  max={120}
                  value={defaults[k]}
                  onChange={(e) =>
                    onUpdateMeet({
                      ...meet,
                      default_checkin_mins: { ...defaults, [k]: Number(e.target.value) || DEFAULT_CHECKIN_MINS[k] },
                    })
                  }
                  className="w-14 h-10 rounded border border-line bg-surface px-2 text-center font-mono text-ink"
                />
              </label>
            ))}
          </div>
        </div>
      )}

      {entries.length === 0 ? (
        <div className="field-sheet p-6 text-center text-muted">還沒有賽程。從 Excel 匯入，或按「新增場次」。</div>
      ) : (
        <div className="space-y-2.5">
          {entries.map((entry) => {
            const isPicking = pickingEntryId === entry.id;
            const prelimIds = isPicking ? findPrelimCandidates(entries, entry) : [];
            const prelimSet = new Set(prelimIds);
            const sortedAthletes = isPicking
              ? [...athletes].sort((a, b) => Number(prelimSet.has(b.id)) - Number(prelimSet.has(a.id)))
              : athletes;
            const slotStr = (entry.timeSlots || []).map((s) => s.time).join(' / ');

            return (
              <div data-guide="entry" key={entry.id} className="field-sheet p-3.5 space-y-2.5">
                <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-center">
                  <input
                    type="date"
                    disabled={!canEditRace}
                    value={entry.date || ''}
                    onChange={(e) => updateEntry(entry.id, { date: e.target.value })}
                    className="h-10 rounded border border-line bg-surface px-2 text-ink disabled:bg-paper"
                  />
                  <input
                    type="text"
                    disabled={!canEditRace}
                    value={entry.eventName || ''}
                    onChange={(e) => updateEntry(entry.id, { eventName: e.target.value })}
                    placeholder="項目（如 1500m）"
                    className="h-10 rounded border border-line bg-surface px-2 font-bold text-ink disabled:bg-paper"
                  />
                  <input
                    type="text"
                    disabled={!canEditRace}
                    value={entry.round || ''}
                    onChange={(e) => updateEntry(entry.id, { round: e.target.value })}
                    placeholder="預賽／決賽"
                    className="h-10 rounded border border-line bg-surface px-2 text-ink disabled:bg-paper"
                  />
                  <input
                    type="text"
                    disabled={!canEditRace}
                    defaultValue={slotStr}
                    key={`${entry.id}-${slotStr}`}
                    onBlur={(e) => updateEntry(entry.id, { timeSlots: parseSlotsInput(e.target.value) })}
                    placeholder="10:30 / 10:48"
                    className="h-10 rounded border border-line bg-surface px-2 font-mono text-ink disabled:bg-paper"
                  />
                  <div className="flex items-center gap-1">
                    <span className="text-muted shrink-0">檢錄</span>
                    <NumberInput
                      disabled={!canEditRace}
                      value={entry.checkinBeforeMin ?? ''}
                      placeholder={String(defaults[entry.category || inferEventCategory(entry.eventName)] ?? 25)}
                      onChange={(e) =>
                        updateEntry(entry.id, { checkinBeforeMin: e.target.value === '' ? null : Number(e.target.value) })
                      }
                      className="w-16 h-10 rounded border border-line bg-surface px-2 text-center font-mono text-ink disabled:bg-paper"
                    />
                    <span className="text-muted">分</span>
                  </div>
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPickingEntryId(isPicking ? null : entry.id)}
                      className={`inline-flex h-10 items-center gap-1 rounded border px-2.5 font-bold ${
                        isPicking ? 'border-track bg-track text-white' : 'border-line bg-surface text-ink hover:bg-subtle'
                      }`}
                    >
                      <Users className="h-3.5 w-3.5" />
                      名單 ({(entry.athleteIds || []).length})
                    </button>
                    {canEditRace && (
                      <button
                        type="button"
                        onClick={() => removeEntry(entry.id)}
                        className="p-1.5 text-muted hover:text-track"
                        aria-label="刪除場次"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                <input
                  type="text"
                  disabled={!canEditRace}
                  value={entry.coachWarmupNote || ''}
                  onChange={(e) => updateEntry(entry.id, { coachWarmupNote: e.target.value })}
                  placeholder="教練準備／熱身建議（選手看得到，例如：賽前 50 分慢跑 12 分＋4x80m 漸速）"
                  className="w-full h-10 rounded border border-line bg-paper px-2.5 text-ink disabled:opacity-75"
                />

                {isPicking && (
                  <div className="rounded border border-line bg-paper p-3 space-y-2">
                    {prelimIds.length > 0 && canEditRace && (
                      <div className="flex items-center justify-between rounded bg-track-tint px-2.5 py-1.5 text-track">
                        <span className="inline-flex items-center gap-1 font-bold">
                          <ArrowUpRight className="h-3.5 w-3.5" />
                          已將同項目預賽選手置頂（{prelimIds.length} 人）
                        </span>
                        <button
                          type="button"
                          onClick={() => handleSelectAllPrelims(entry.id, prelimIds)}
                          className="rounded bg-track px-2.5 py-0.5 font-bold text-white"
                        >
                          全部帶入決賽
                        </button>
                      </div>
                    )}
                    <div className="flex flex-wrap gap-2">
                      {sortedAthletes.map((a) => {
                        const checked = (entry.athleteIds || []).includes(a.id);
                        return (
                          <label
                            key={a.id}
                            className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 cursor-pointer ${
                              prelimSet.has(a.id) ? 'border-track bg-surface font-bold text-track' : 'border-line bg-surface text-ink'
                            }`}
                          >
                            <input
                              type="checkbox"
                              disabled={!canEditRace}
                              checked={checked}
                              onChange={() =>
                                onUpdateMeet({
                                  ...meet,
                                  entries: toggleAthleteInList(entries, entry.id, a.id),
                                })
                              }
                            />
                            <span>{a.name}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

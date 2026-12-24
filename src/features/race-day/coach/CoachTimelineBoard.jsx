import { useMemo, useState } from 'react';
import { AlertTriangle, Check, Edit3, Plus, Trash2, X } from 'lucide-react';
import { PLAN_STATUS_OPTIONS, sortWarmupItems } from '../raceDayModel';

const STATUS_LABEL = Object.fromEntries(PLAN_STATUS_OPTIONS.map((o) => [o.id, o.label]));

export default function CoachTimelineBoard({ meet, rosterRows = [], canEditRace = false, onSavePlan }) {
  const [editing, setEditing] = useState(null); // { athlete, entry, plan, times }
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);

  const groupedByDate = useMemo(() => {
    const map = new Map();
    for (const row of rosterRows) {
      const conflictSet = new Set(row.conflicts.flatMap((c) => [c.first, c.second]));
      for (const pkt of row.entries) {
        const d = pkt.entry.date || '未指定日期';
        const list = map.get(d) || [];
        list.push({
          athlete: row.athlete,
          ...pkt,
          hasConflict: conflictSet.has(pkt.entry.eventName),
        });
        map.set(d, list);
      }
    }
    return [...map.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, items]) => ({
        date,
        items: items.sort((a, b) => (a.times.raceTime || '').localeCompare(b.times.raceTime || '')),
      }));
  }, [rosterRows]);

  const openEditor = (item) => {
    setEditing(item);
    setDraft({
      meet_id: meet.id,
      entry_id: item.entry.id,
      athlete_id: item.athlete.id,
      custom_race_time: item.plan?.custom_race_time || '',
      custom_checkin_time: item.plan?.custom_checkin_time || '',
      warmup_items: sortWarmupItems(item.plan?.warmup_items || []),
      athlete_note: item.plan?.athlete_note || '',
      coach_note: item.plan?.coach_note || '',
      status: item.plan?.status || 'planned',
    });
  };

  const handleSave = async () => {
    if (!draft || !canEditRace) return;
    setSaving(true);
    try {
      await onSavePlan({ ...draft, warmup_items: sortWarmupItems(draft.warmup_items) });
      setEditing(null);
      setDraft(null);
    } finally {
      setSaving(false);
    }
  };

  if (groupedByDate.length === 0) {
    return <div className="field-sheet p-6 text-center text-xs text-muted">還沒有人排項目。</div>;
  }

  return (
    <div className="space-y-4 text-xs">
      {groupedByDate.map(({ date, items }) => (
        <section key={date} className="field-sheet overflow-hidden">
          <div className="border-b border-line bg-paper px-3.5 py-2 font-bold text-ink">
            {date}（共 {items.length} 人次）
          </div>
          <div className="divide-y divide-line">
            {items.map((item) => {
              const firstWarmup = item.warmups.find((w) => w.time)?.time || '--:--';
              const st = item.plan?.status || 'planned';
              return (
                <div data-guide="row" key={`${item.entry.id}-${item.athlete.id}`} className="flex flex-wrap items-center justify-between gap-2 p-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm text-ink">{item.athlete.name}</span>
                      <span className="rounded bg-track-tint px-2 py-0.5 font-bold text-track">
                        {item.entry.eventName}（{item.entry.round}）
                      </span>
                      <span className="rounded border border-line bg-paper px-2 py-0.5 text-ink">
                        {STATUS_LABEL[st] || st}
                      </span>
                      {item.hasConflict && (
                        <span className="inline-flex items-center gap-1 rounded bg-sand-tint px-2 py-0.5 font-bold text-sand">
                          <AlertTriangle className="h-3 w-3" />撞場警示
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 font-mono text-[0.6875rem] text-muted">
                      <span>熱身 {firstWarmup}</span>
                      <span>
                        檢錄 <strong className="text-ink">{item.times.checkinTime || '--:--'}</strong>
                        {item.times.checkinManual && <em className="ml-1 rounded bg-sand-tint px-1 not-italic font-sans text-sand">生微調</em>}
                      </span>
                      <span>
                        起賽 <strong className="text-track">{item.times.raceTime || '--:--'}</strong>
                        {item.times.raceTimeManual && <em className="ml-1 rounded bg-track-tint px-1 not-italic font-sans text-track">自選</em>}
                      </span>
                    </div>
                    {item.plan?.coach_note && (
                      <div className="text-[0.6875rem] text-turf font-bold">教練提醒：{item.plan.coach_note}</div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => openEditor(item)}
                    className="inline-flex h-10 items-center gap-1 rounded border border-line bg-surface px-3 font-bold text-ink hover:bg-subtle"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    {canEditRace ? '編輯／看熱身表' : '檢視熱身表'}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      ))}

      {editing && draft && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4">
          <div className="field-sheet w-full max-w-lg max-h-[90vh] overflow-y-auto bg-surface p-5 space-y-3.5">
            <div className="flex items-center justify-between border-b border-line pb-2.5">
              <div className="font-bold text-sm text-ink">
                {editing.athlete.name} · {editing.entry.eventName}（{editing.entry.round}）
              </div>
              <button type="button" onClick={() => setEditing(null)} className="p-1 text-muted hover:text-ink">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <label className="space-y-1">
                <span className="text-muted">起賽時間（代改）</span>
                <input
                  type="time"
                  disabled={!canEditRace}
                  value={draft.custom_race_time}
                  onChange={(e) => setDraft({ ...draft, custom_race_time: e.target.value })}
                  className="w-full h-10 rounded border border-line bg-surface px-2 font-mono text-ink"
                />
              </label>
              <label className="space-y-1">
                <span className="text-muted">檢錄時間（代改）</span>
                <input
                  type="time"
                  disabled={!canEditRace}
                  value={draft.custom_checkin_time}
                  onChange={(e) => setDraft({ ...draft, custom_checkin_time: e.target.value })}
                  className="w-full h-10 rounded border border-line bg-surface px-2 font-mono text-ink"
                />
              </label>
              <label className="space-y-1">
                <span className="text-muted">現場進度</span>
                <select
                  disabled={!canEditRace}
                  value={draft.status}
                  onChange={(e) => setDraft({ ...draft, status: e.target.value })}
                  className="w-full h-10 rounded border border-line bg-surface px-2 text-ink"
                >
                  {PLAN_STATUS_OPTIONS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                </select>
              </label>
            </div>

            <label className="block space-y-1">
              <span className="font-bold text-ink">給這位選手的提醒</span>
              <textarea
                rows={2}
                disabled={!canEditRace}
                value={draft.coach_note}
                onChange={(e) => setDraft({ ...draft, coach_note: e.target.value })}
                placeholder="例如：起跑前 30 分補水、前 400m 穩守 68 秒"
                className="w-full rounded border border-line bg-surface p-2 text-ink"
              />
            </label>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-ink">個人熱身步驟（教練可代為增刪調整）</span>
                {canEditRace && (
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        warmup_items: [...draft.warmup_items, { id: `w-${Date.now()}`, time: '', text: '', done: false }],
                      })
                    }
                    className="inline-flex h-10 items-center gap-1 rounded border border-line bg-paper px-2 font-bold text-ink"
                  >
                    <Plus className="h-3 w-3" />新增步驟
                  </button>
                )}
              </div>
              {draft.warmup_items.length === 0 && <div className="text-muted">這位還沒有熱身步驟</div>}
              {draft.warmup_items.map((w, idx) => (
                <div key={w.id || idx} className="flex items-center gap-1.5">
                  <input
                    type="time"
                    disabled={!canEditRace}
                    value={w.time || ''}
                    onChange={(e) => {
                      const next = [...draft.warmup_items];
                      next[idx] = { ...w, time: e.target.value };
                      setDraft({ ...draft, warmup_items: next });
                    }}
                    className="w-28 h-10 rounded border border-line bg-surface px-2 font-mono text-ink"
                  />
                  <input
                    type="text"
                    disabled={!canEditRace}
                    value={w.text || ''}
                    onChange={(e) => {
                      const next = [...draft.warmup_items];
                      next[idx] = { ...w, text: e.target.value };
                      setDraft({ ...draft, warmup_items: next });
                    }}
                    placeholder="熱身內容"
                    className="flex-1 h-10 rounded border border-line bg-surface px-2 text-ink"
                  />
                  {canEditRace && (
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({ ...draft, warmup_items: draft.warmup_items.filter((_, i) => i !== idx) })
                      }
                      className="p-1 text-muted hover:text-track"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {draft.athlete_note && (
              <div className="rounded bg-paper p-2 text-muted">選手備註：{draft.athlete_note}</div>
            )}

            <div className="flex justify-end gap-2 border-t border-line pt-3">
              <button type="button" onClick={() => setEditing(null)} className="h-10 rounded border border-line bg-surface px-3 font-bold text-ink">
                關閉
              </button>
              {canEditRace && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSave}
                  className="inline-flex h-10 items-center gap-1 rounded bg-track px-4 font-bold text-white hover:bg-track-dark disabled:opacity-50"
                >
                  <Check className="h-3.5 w-3.5" />
                  {saving ? '儲存中…' : '儲存並同步選手'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

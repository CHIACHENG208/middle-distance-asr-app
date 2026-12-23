import { useMemo, useState } from 'react';
import { Copy, Clock, X } from 'lucide-react';
import {
  DEFAULT_TIMING,
  HALF_KINDS,
  athleteDay,
  halfKindMeta,
  leaveText,
  meetDays,
  setCell,
  tripsOf,
} from '../meetDayModel';
import { weekdayOf } from '../raceCountdown';

const TIMING_FIELDS = [
  { key: 'checkinMin', label: '比賽前多久檢錄', unit: '分' },
  { key: 'warmupMin', label: '檢錄前多久熱身', unit: '分' },
  { key: 'arriveMin', label: '到場後找位置', unit: '分' },
  { key: 'travelMin', label: '車程', unit: '分' },
  { key: 'boardMin', label: '集合後上車', unit: '分' },
];

/** 教練端多日比賽總表：每人每日上下午一格、自動車次倒推、留校帶隊老師與延誤順延 */
export default function MeetBoard({
  meet,
  athletes,
  canEditRace,
  onUpdateMeet,
  onCopyText,
}) {
  const days = useMemo(() => meetDays(meet), [meet]);
  const [selectedDay, setSelectedDay] = useState(() => days[0] || '');
  const [editing, setEditing] = useState(null); // { athlete, date, half, cell }
  const [showAllAthletes, setShowAllAthletes] = useState(false);

  const activeDay = days.includes(selectedDay) ? selectedDay : days[0] || '';
  const timing = { ...DEFAULT_TIMING, ...(meet?.day_plan?.timing || {}) };

  const competingIds = useMemo(() => {
    const ids = new Set();
    (meet?.entries || []).forEach((e) => (e.athleteIds || []).forEach((id) => ids.add(id)));
    Object.values(meet?.day_plan?.cells || {}).forEach((byAth) => {
      Object.keys(byAth || {}).forEach((id) => ids.add(id));
    });
    return ids;
  }, [meet]);

  const visibleAthletes = useMemo(() => {
    if (showAllAthletes || competingIds.size === 0) return athletes;
    return athletes.filter((a) => competingIds.has(a.id));
  }, [athletes, competingIds, showAllAthletes]);

  const tripsByDay = useMemo(() => {
    const map = {};
    days.forEach((d) => {
      map[d] = tripsOf(meet, d, athletes);
    });
    return map;
  }, [meet, days, athletes]);

  const activeTrips = tripsByDay[activeDay] || [];

  const missingChaperones = useMemo(() => {
    const list = [];
    days.forEach((d) => {
      visibleAthletes.forEach((a) => {
        const dayObj = athleteDay(meet, a.id, d);
        if (dayObj.am.kind === 'school_train' && !dayObj.am.chaperone) {
          list.push(`${a.name} ${d.slice(5).replace('-', '/')} 上午在校練尚未填帶隊老師`);
        }
      });
    });
    return list.slice(0, 5);
  }, [days, visibleAthletes, meet]);

  const updateTiming = (patch) => {
    if (!canEditRace) return;
    const nextPlan = {
      ...(meet.day_plan || {}),
      timing: { ...timing, ...patch },
    };
    onUpdateMeet({ ...meet, day_plan: nextPlan });
  };

  const applyDelay = (deltaMin) => {
    const nextDelay = Math.max(0, (Number(timing.delayMin) || 0) + deltaMin);
    updateTiming({ delayMin: nextDelay });
  };

  const saveEditingCell = () => {
    if (!editing || !canEditRace) return;
    const nextPlan = setCell(
      meet.day_plan,
      editing.date,
      editing.athlete.id,
      editing.half,
      editing.cell
    );
    onUpdateMeet({ ...meet, day_plan: nextPlan });
    setEditing(null);
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_270px]">
      {/* 左側主區：多日總表 + 當天車次流程 */}
      <div className="min-w-0 space-y-4">
        <section className="field-sheet overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-paper px-4 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-ink">
                出賽 {competingIds.size} 人 · 留校 {Math.max(0, athletes.length - competingIds.size)} 人
              </span>
              <button
                type="button"
                onClick={() => setShowAllAthletes((v) => !v)}
                className="h-8 rounded-xs border border-line bg-surface px-2.5 font-bold text-ink hover:border-ink"
              >
                {showAllAthletes ? '只看出賽選手' : `顯示全隊（${athletes.length} 人）`}
              </button>
            </div>
            <div className="flex items-center gap-2">
              {canEditRace && (
                <label className="inline-flex items-center gap-1 text-muted">
                  <span>起迄</span>
                  <input
                    type="date"
                    value={meet.start_date || ''}
                    onChange={(e) => onUpdateMeet({ ...meet, start_date: e.target.value })}
                    className="h-8 rounded-xs border border-line bg-surface px-1.5 font-mono text-ink"
                  />
                  <span>–</span>
                  <input
                    type="date"
                    value={meet.end_date || meet.start_date || ''}
                    onChange={(e) => onUpdateMeet({ ...meet, end_date: e.target.value })}
                    className="h-8 rounded-xs border border-line bg-surface px-1.5 font-mono text-ink"
                  />
                </label>
              )}
              {activeDay && (
                <button
                  type="button"
                  onClick={() =>
                    onCopyText?.(
                      leaveText(meet, activeDay, athletes),
                      `已複製 ${activeDay} 公假名單`
                    )
                  }
                  className="inline-flex h-8 items-center gap-1 rounded-xs border border-line bg-surface px-2.5 font-bold text-ink hover:border-ink"
                >
                  <Copy className="h-3.5 w-3.5" />
                  當日公假
                </button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-xs">
              <thead>
                <tr className="border-b border-line bg-paper text-left">
                  <th className="w-32 px-3 py-2.5 font-bold text-muted">選手</th>
                  {days.map((d) => {
                    const dayTrips = tripsByDay[d] || [];
                    const isSelected = d === activeDay;
                    return (
                      <th
                        key={d}
                        onClick={() => setSelectedDay(d)}
                        className={`cursor-pointer border-l border-line px-3 py-2.5 align-top transition ${
                          isSelected ? 'bg-track-tint/40' : 'hover:bg-subtle/60'
                        }`}
                      >
                        <div className="font-black text-ink">
                          {d.slice(5).replace('-', '/')}（{weekdayOf(d)}）
                        </div>
                        {dayTrips.length > 0 ? (
                          <div className="mt-0.5 space-y-0.5 font-mono text-[0.6875rem] font-bold text-track">
                            {dayTrips.map((tr) => (
                              <div key={tr.index}>
                                {tr.label} {tr.gather} 集合
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="mt-0.5 text-[0.6875rem] font-normal text-muted">無出賽</div>
                        )}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {visibleAthletes.map((ath) => (
                  <tr key={ath.id} className="hover:bg-paper/40">
                    <td className="px-3 py-2.5 align-top">
                      <div className="font-bold text-ink">{ath.name}</div>
                      <div className="text-[0.6875rem] text-muted">{ath.mainEvent || ath.grade || ''}</div>
                    </td>
                    {days.map((d) => {
                      const dayObj = athleteDay(meet, ath.id, d);
                      return (
                        <td key={d} className="border-l border-line p-1.5 align-top">
                          <div className="space-y-1">
                            {['am', 'pm'].map((half) => {
                              const cell = dayObj[half];
                              const meta = halfKindMeta(cell.kind);
                              return (
                                <button
                                  key={half}
                                  type="button"
                                  disabled={!canEditRace}
                                  onClick={() =>
                                    setEditing({
                                      athlete: ath,
                                      date: d,
                                      half,
                                      cell: { ...cell },
                                    })
                                  }
                                  className={`block w-full rounded-xs border px-2 py-1 text-left text-[0.6875rem] font-semibold transition ${meta.tone} ${
                                    canEditRace ? 'hover:border-ink' : 'cursor-default'
                                  }`}
                                >
                                  <span className="truncate block">
                                    {cell.note || meta.label}
                                  </span>
                                  {cell.chaperone && (
                                    <span className="block text-[0.625rem] opacity-80">
                                      帶隊：{cell.chaperone}
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="border-t border-line bg-paper px-4 py-2 text-[0.6875rem] text-muted">
            每格上面是上午、下面是下午。點任一格可改成比賽、在校練、上課、休息或移動，並填寫在校帶隊老師。
          </div>
        </section>

        {/* 當天車次與流程 + 大會延誤順延 */}
        <section className="field-sheet p-4 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-track" />
              <h2 className="text-sm font-black text-ink">
                {activeDay ? `${activeDay.slice(5).replace('-', '/')} 當天流程` : '當天流程'}
              </h2>
              {Number(timing.delayMin) > 0 && (
                <span className="rounded-xs bg-track-tint px-2 py-0.5 font-mono font-bold text-track">
                  已順延 +{timing.delayMin} 分
                </span>
              )}
            </div>
            {canEditRace && (
              <div className="flex items-center gap-1.5">
                <span className="text-muted">大會延誤</span>
                {[10, 20, 30].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => applyDelay(m)}
                    className="h-9 rounded-xs border border-line bg-surface px-2.5 font-mono font-bold text-ink hover:border-track"
                  >
                    +{m}
                  </button>
                ))}
                {Number(timing.delayMin) > 0 && (
                  <button
                    type="button"
                    onClick={() => updateTiming({ delayMin: 0 })}
                    className="h-9 rounded-xs border border-line bg-paper px-2.5 font-bold text-muted hover:text-ink"
                  >
                    歸零
                  </button>
                )}
              </div>
            )}
          </div>

          {activeTrips.length === 0 ? (
            <p className="rounded-xs border border-dashed border-line bg-paper p-4 text-center text-muted">
              這天還沒有排定出賽項目。到「賽程與熱身設定」新增項目，或點上方日期切換。
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left font-mono">
                <thead>
                  <tr className="border-b border-line text-[0.6875rem] text-muted font-sans">
                    <th className="py-1.5 pr-3">車次</th>
                    <th className="py-1.5 pr-3">集合</th>
                    <th className="py-1.5 pr-3">到場</th>
                    <th className="py-1.5 pr-3">熱身</th>
                    <th className="py-1.5 pr-3">檢錄</th>
                    <th className="py-1.5 pr-3">比賽</th>
                    <th className="py-1.5">選手</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {activeTrips.map((tr) => (
                    <tr key={tr.index}>
                      <td className="py-2 pr-3 font-sans font-bold text-ink">{tr.label}</td>
                      <td className="py-2 pr-3 font-bold text-ink">{tr.gather}</td>
                      <td className="py-2 pr-3 text-muted">{tr.arrive}</td>
                      <td className="py-2 pr-3 text-muted">{tr.warmup}</td>
                      <td className="py-2 pr-3 font-bold text-ink">{tr.checkin}</td>
                      <td className="py-2 pr-3 font-sans font-bold text-track">{tr.eventSummary}</td>
                      <td className="py-2 font-sans text-ink">{tr.athleteNames.join('、')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* 右側欄：待處理提醒 + 時間怎麼算 */}
      <aside className="space-y-4 text-xs">
        {missingChaperones.length > 0 && (
          <section className="rounded-xs border border-sand/50 bg-sand-tint/60 p-4 space-y-1.5">
            <h3 className="font-black text-ink">待確認（{missingChaperones.length}）</h3>
            <ul className="space-y-1 text-ink/90">
              {missingChaperones.map((msg, i) => (
                <li key={i}>• {msg}</li>
              ))}
            </ul>
          </section>
        )}

        <section className="field-sheet p-4 space-y-3">
          <h3 className="text-sm font-black text-ink">時間怎麼算</h3>
          <div className="space-y-2">
            {TIMING_FIELDS.map((f) => (
              <label key={f.key} className="flex items-center justify-between gap-2">
                <span className="text-muted">{f.label}</span>
                <span className="inline-flex items-center gap-1">
                  <input
                    type="number"
                    min={0}
                    max={240}
                    disabled={!canEditRace}
                    value={timing[f.key]}
                    onChange={(e) => updateTiming({ [f.key]: Math.max(0, Number(e.target.value) || 0) })}
                    className="h-9 w-16 rounded-xs border border-line bg-surface px-2 text-right font-mono font-bold text-ink"
                  />
                  <span className="text-muted">{f.unit}</span>
                </span>
              </label>
            ))}
          </div>
          <p className="text-[0.6875rem] text-muted">改這裡，全部車次的集合與熱身時間一起重算。</p>
        </section>
      </aside>

      {/* 編輯單格彈窗 */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4">
          <div className="w-full max-w-sm rounded-xs border border-line bg-surface p-4 space-y-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="font-black text-ink text-sm">
                {editing.athlete.name} · {editing.date.slice(5).replace('-', '/')} {editing.half === 'am' ? '上午' : '下午'}
              </div>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="flex h-9 w-9 items-center justify-center rounded-xs text-muted hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-5 gap-1">
              {HALF_KINDS.map((k) => (
                <button
                  key={k.id}
                  type="button"
                  onClick={() =>
                    setEditing((prev) => ({
                      ...prev,
                      cell: {
                        ...prev.cell,
                        kind: k.id,
                        note: prev.cell.note === halfKindMeta(prev.cell.kind).label ? k.label : prev.cell.note,
                      },
                    }))
                  }
                  className={`h-11 rounded-xs border font-bold ${
                    editing.cell.kind === k.id
                      ? 'border-track bg-track text-white'
                      : 'border-line bg-paper text-ink'
                  }`}
                >
                  {k.label}
                </button>
              ))}
            </div>

            <label className="block space-y-1">
              <span className="font-bold text-ink">內容說明</span>
              <input
                type="text"
                value={editing.cell.note || ''}
                onChange={(e) =>
                  setEditing((prev) => ({
                    ...prev,
                    cell: { ...prev.cell, note: e.target.value },
                  }))
                }
                placeholder="例：晨練 起跑 4 趟 / 100m 預賽 09:30 / 上課"
                className="h-10 w-full rounded-xs border border-line bg-paper px-2.5 text-ink"
              />
            </label>

            {(editing.cell.kind === 'school_train' || editing.cell.kind === 'class') && (
              <label className="block space-y-1">
                <span className="font-bold text-ink">在校帶隊／負責老師（選填）</span>
                <input
                  type="text"
                  value={editing.cell.chaperone || ''}
                  onChange={(e) =>
                    setEditing((prev) => ({
                      ...prev,
                      cell: { ...prev.cell, chaperone: e.target.value },
                    }))
                  }
                  placeholder="例：陳教練 / 班導"
                  className="h-10 w-full rounded-xs border border-line bg-paper px-2.5 text-ink"
                />
              </label>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="h-11 rounded-xs border border-line bg-paper px-4 font-bold text-ink"
              >
                取消
              </button>
              <button
                type="button"
                onClick={saveEditingCell}
                className="h-11 rounded-xs bg-track px-4 font-bold text-white hover:bg-track-dark"
              >
                儲存
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

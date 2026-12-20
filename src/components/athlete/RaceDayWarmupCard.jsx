import React, { useEffect, useMemo, useState } from 'react';
import { CheckSquare, ChevronDown, ChevronUp, Flag, Square, Timer } from 'lucide-react';
import { computeRaceDayTimeline } from '../../engine/seasonEngine';
import { defaultLeadMinsForEvent } from '../../features/race-day/personalRaceTimeline';
import { todayTaipei } from '../../utils/taipeiDate';

const RACE_DAY_STORAGE_PREFIX = 'md_raceday_plan_v1_';

export default function RaceDayWarmupCard({
  athlete,
  competitions = [],
  raceDayCuesConfig = {},
}) {
  const storageKey = `${RACE_DAY_STORAGE_PREFIX}${athlete?.id || 'guest'}`;

  // 檢查未來 3 天內是否有賽事，若有則自動凸顯提示
  const imminentMeet = useMemo(() => {
    const todayIso = todayTaipei();
    return (Array.isArray(competitions) ? competitions : []).find((c) => {
      if (!c?.date) return false;
      const diffDays =
        (new Date(`${c.date}T00:00:00Z`) - new Date(`${todayIso}T00:00:00Z`)) / 86400000;
      return diffDays >= -1 && diffDays <= 3;
    });
  }, [competitions]);

  const [open, setOpen] = useState(() => Boolean(imminentMeet));
  const [eventName, setEventName] = useState(athlete?.mainEvent || '100m');
  const [raceTime, setRaceTime] = useState('14:30');
  const [callRoomLeadMin, setCallRoomLeadMin] = useState(() =>
    defaultLeadMinsForEvent(athlete?.mainEvent || '100m')
  );
  const [checkedIds, setCheckedIds] = useState([]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.eventName) setEventName(parsed.eventName);
        else if (athlete?.mainEvent) setEventName(athlete.mainEvent);
        if (parsed.raceTime) setRaceTime(parsed.raceTime);
        if (parsed.callRoomLeadMin) setCallRoomLeadMin(Number(parsed.callRoomLeadMin));
        if (Array.isArray(parsed.checkedIds)) setCheckedIds(parsed.checkedIds);
        return;
      }
    } catch {
      // ignore storage read error
    }
    setEventName(athlete?.mainEvent || '100m');
    setCheckedIds([]);
  }, [storageKey, athlete?.mainEvent]);

  const persistLocal = (patch) => {
    try {
      const next = {
        eventName,
        raceTime,
        callRoomLeadMin,
        checkedIds,
        ...patch,
      };
      window.localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const hasTechMarks = Boolean(
    athlete?.specialtyMetrics?.techMarks?.hurdle ||
      athlete?.specialtyMetrics?.techMarks?.highJump ||
      athlete?.specialtyMetrics?.techMarks?.longJump
  );

  const groupId = athlete?.groupId || 'distance';
  const timeline = useMemo(
    () =>
      computeRaceDayTimeline({
        raceTime,
        callRoomLeadMin,
        groupId,
        eventName,
        customCues: raceDayCuesConfig?.[groupId] || null,
        hasTechMarks,
      }),
    [raceTime, callRoomLeadMin, groupId, eventName, raceDayCuesConfig, hasTechMarks]
  );

  const toggleStep = (nodeId) => {
    const next = checkedIds.includes(nodeId)
      ? checkedIds.filter((x) => x !== nodeId)
      : [...checkedIds, nodeId];
    setCheckedIds(next);
    persistLocal({ checkedIds: next });
  };

  return (
    <section className="field-sheet overflow-hidden text-xs num-precision">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full px-3.5 py-2.5 bg-ink text-white flex items-center justify-between gap-2 text-left"
      >
        <div className="flex items-center gap-2 min-w-0">
          <Timer className="w-4 h-4 text-split shrink-0" />
          <span className="font-bold truncate">
            比賽日模式：檢錄倒推熱身時間軸
          </span>
          {imminentMeet && (
            <span className="px-1.5 py-0.5 rounded-xs bg-track text-white font-mono text-[0.625rem] font-bold shrink-0">
              {imminentMeet.name}
            </span>
          )}
        </div>
        <span className="inline-flex items-center gap-1 font-mono text-[0.6875rem] text-split shrink-0">
          <span>檢錄 {timeline.callRoomClock}</span>
          {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </button>

      {open && (
        <div className="p-3.5 space-y-3.5 bg-surface">
          {/* 輸入起賽時間與檢錄提前分鐘 */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-2.5 bg-paper border border-line rounded-xs">
            <label className="space-y-1">
              <span className="font-mono text-[0.625rem] font-bold text-muted uppercase">
                參賽項目
              </span>
              <input
                type="text"
                value={eventName}
                onChange={(e) => {
                  setEventName(e.target.value);
                  persistLocal({ eventName: e.target.value });
                }}
                placeholder="如 100m / 跳遠 / 1500m"
                className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface font-bold text-ink outline-none focus:border-track"
              />
            </label>

            <label className="space-y-1">
              <span className="font-mono text-[0.625rem] font-bold text-muted uppercase">
                正式起賽時間
              </span>
              <input
                type="time"
                value={raceTime}
                onChange={(e) => {
                  setRaceTime(e.target.value);
                  persistLocal({ raceTime: e.target.value });
                }}
                className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface font-mono font-bold text-ink outline-none focus:border-track"
              />
            </label>

            <div className="space-y-1">
              <span className="font-mono text-[0.625rem] font-bold text-muted uppercase block">
                賽前檢錄提前時間
              </span>
              <div className="grid grid-cols-4 gap-1">
                {[15, 20, 30, 40].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => {
                      setCallRoomLeadMin(mins);
                      persistLocal({ callRoomLeadMin: mins });
                    }}
                    className={`h-9 rounded-xs border font-mono font-bold transition ${
                      Number(callRoomLeadMin) === mins
                        ? 'bg-track text-white border-track'
                        : 'bg-surface text-ink border-line hover:bg-subtle'
                    }`}
                  >
                    {mins}分
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 倒推熱身節點時間軸 */}
          <div className="divide-y divide-line border border-line rounded-xs overflow-hidden">
            {timeline.nodes.map((node) => {
              const done = checkedIds.includes(node.id);
              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => toggleStep(node.id)}
                  className={`w-full px-3 py-2.5 text-left flex items-start gap-3 transition ${
                    done
                      ? 'bg-subtle/70 text-muted'
                      : node.critical
                        ? 'bg-track-tint/70 hover:bg-track-tint'
                        : 'bg-surface hover:bg-paper'
                  }`}
                >
                  <div className="pt-0.5 shrink-0">
                    {done ? (
                      <CheckSquare className="w-4 h-4 text-turf" />
                    ) : (
                      <Square className="w-4 h-4 text-muted" />
                    )}
                  </div>

                  <div className="w-16 shrink-0">
                    <div
                      className={`font-scoreboard text-xl font-extrabold leading-none ${
                        done ? 'line-through text-muted' : node.critical ? 'text-track' : 'text-ink'
                      }`}
                    >
                      {node.clock}
                    </div>
                    <div className="font-mono text-[0.625rem] text-muted mt-0.5">{node.tag}</div>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div
                      className={`font-bold leading-snug ${
                        done ? 'line-through text-muted' : 'text-ink'
                      }`}
                    >
                      {node.title}
                    </div>
                    <div className="text-[0.6875rem] text-muted mt-0.5 leading-relaxed">
                      {node.detail}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* 教練 3 條賽中提示 */}
          <div className="p-3 bg-paper border-l-4 border-l-track border border-line rounded-xs space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-mono text-[0.625rem] font-bold uppercase tracking-wider text-track">
                <Flag className="w-3.5 h-3.5" />
                COACH RACE CUES // 教練賽中技術提示
              </span>
              {checkedIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setCheckedIds([]);
                    persistLocal({ checkedIds: [] });
                  }}
                  className="text-[0.6875rem] font-bold text-muted hover:text-ink"
                >
                  重置勾選
                </button>
              )}
            </div>
            <ol className="space-y-1 text-xs text-ink font-medium list-decimal list-inside">
              {timeline.coachCues.map((cue, idx) => (
                <li key={idx} className="leading-relaxed">
                  {cue}
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </section>
  );
}

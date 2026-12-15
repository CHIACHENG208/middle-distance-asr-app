import React, { useMemo, useState } from 'react';
import { Calendar, Flag, Trophy } from 'lucide-react';
import {
  evaluateQualifyingGap,
  isWindAffectedEvent,
  normalizeEventKey,
} from '../../engine/seasonEngine';
import { todayTaipei } from '../../utils/taipeiDate';

function daysDiff(fromIso, toIso) {
  const a = new Date(`${fromIso}T00:00:00Z`).getTime();
  const b = new Date(`${toIso}T00:00:00Z`).getTime();
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.round((b - a) / 86400000);
}

export default function AthleteCompetitionCard({
  athlete,
  competitions = [],
  results = [],
  standards,
}) {
  const [selectedEvent, setSelectedEvent] = useState('all');
  const todayIso = useMemo(() => todayTaipei(), []);

  const upcomingMeets = useMemo(() => {
    return (Array.isArray(competitions) ? competitions : [])
      .filter((c) => c && c.date && String(c.date).slice(0, 10) >= todayIso)
      .map((c) => ({
        ...c,
        dateIso: String(c.date).slice(0, 10),
        daysLeft: daysDiff(todayIso, String(c.date).slice(0, 10)),
      }))
      .sort((a, b) => a.dateIso.localeCompare(b.dateIso))
      .slice(0, 5);
  }, [competitions, todayIso]);

  const sortedResults = useMemo(() => {
    return [...(results || [])]
      .filter((r) => r && !r.deleted_at && !r.deletedAt)
      .sort((a, b) =>
        String(b.meet_date || b.meetDate || '').localeCompare(
          String(a.meet_date || a.meetDate || '')
        )
      );
  }, [results]);

  const eventOptions = useMemo(() => {
    const set = new Set();
    for (const r of sortedResults) {
      const evt = normalizeEventKey(r.event);
      if (evt) set.add(evt);
    }
    return [...set];
  }, [sortedResults]);

  const filteredResults = useMemo(() => {
    if (selectedEvent === 'all') return sortedResults;
    return sortedResults.filter((r) => normalizeEventKey(r.event) === selectedEvent);
  }, [sortedResults, selectedEvent]);

  const eventStandardsMap = useMemo(() => {
    const map = new Map();
    for (const evt of eventOptions) {
      map.set(
        evt,
        evaluateQualifyingGap({
          athlete,
          event: evt,
          results: sortedResults,
          standards,
        })
      );
    }
    return map;
  }, [athlete, eventOptions, sortedResults, standards]);

  return (
    <section className="field-sheet overflow-hidden text-xs num-precision">
      <div className="flex items-center justify-between border-b border-line bg-paper px-4 py-2.5">
        <span className="flex items-center gap-1.5 font-bold text-ink">
          <Trophy className="h-3.5 w-3.5 text-track" />
          賽事日程與官方成績紀錄
        </span>
        <span className="font-mono text-[0.6875rem] text-muted">
          共 {sortedResults.length} 筆正式成績
        </span>
      </div>

      <div className="space-y-4 p-4">
        {/* 即將到來的賽季目標賽事 */}
        {upcomingMeets.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-[0.6875rem] font-bold text-muted">
              <Calendar className="h-3.5 w-3.5 text-track" />
              近期賽季目標賽事
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {upcomingMeets.map((m, idx) => (
                <div
                  key={m.id || `${m.name}-${idx}`}
                  className="flex items-center justify-between gap-2 rounded-xs border border-line bg-paper px-3 py-2"
                >
                  <div className="min-w-0">
                    <div className="truncate font-bold text-ink">{m.name || '目標賽事'}</div>
                    <div className="font-mono text-[0.6875rem] text-muted">
                      {m.dateIso}
                      {m.priority ? ` · ${m.priority} 級` : ''}
                    </div>
                  </div>
                  <span className="shrink-0 rounded-xs border border-track/35 bg-track-tint px-2 py-0.5 font-mono text-[0.6875rem] font-extrabold text-track">
                    {m.daysLeft === 0 ? '今天' : `倒數 ${m.daysLeft} 天`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 歷年官方賽事成績 */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[0.6875rem] font-bold text-muted">
              <Flag className="h-3.5 w-3.5 text-track" />
              個人官方參賽成績
            </span>
            {eventOptions.length > 1 && (
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => setSelectedEvent('all')}
                  className={`rounded-xs border px-2 py-0.5 text-[0.6875rem] font-bold transition ${
                    selectedEvent === 'all'
                      ? 'border-ink bg-ink text-white'
                      : 'border-line bg-paper text-ink hover:bg-subtle'
                  }`}
                >
                  全部 ({sortedResults.length})
                </button>
                {eventOptions.map((evt) => (
                  <button
                    key={evt}
                    type="button"
                    onClick={() => setSelectedEvent(evt)}
                    className={`rounded-xs border px-2 py-0.5 text-[0.6875rem] font-bold transition ${
                      selectedEvent === evt
                        ? 'border-track bg-track text-white'
                        : 'border-line bg-surface text-ink hover:bg-subtle'
                    }`}
                  >
                    {evt}
                  </button>
                ))}
              </div>
            )}
          </div>

          {selectedEvent !== 'all' && eventStandardsMap.get(selectedEvent)?.hasStandard && (
            <div className="flex items-center justify-between gap-2 rounded-xs border border-line bg-paper px-3 py-2 text-[0.6875rem]">
              <span className="font-bold text-ink">
                {selectedEvent} 達標進度（最佳 {eventStandardsMap.get(selectedEvent).bestFormatted}）
              </span>
              <span
                className={`font-mono font-extrabold ${
                  eventStandardsMap.get(selectedEvent).qualified ? 'text-turf' : 'text-track'
                }`}
              >
                {eventStandardsMap.get(selectedEvent).gapText}
              </span>
            </div>
          )}

          {filteredResults.length === 0 ? (
            <div className="rounded-xs border border-dashed border-line bg-paper p-5 text-center text-[0.6875rem] text-muted">
              尚無官方賽事成績紀錄，待教練於後台登錄或匯入成績單後自動同步顯示。
            </div>
          ) : (
            <ul className="divide-y divide-line rounded-xs border border-line bg-surface">
              {filteredResults.map((r) => {
                const evt = normalizeEventKey(r.event);
                const windNum =
                  r.wind !== null && r.wind !== undefined && r.wind !== '' ? Number(r.wind) : null;
                const overWind = isWindAffectedEvent(evt) && windNum !== null && windNum > 2.0;
                return (
                  <li key={r.id} className="flex items-center justify-between gap-2 px-3 py-2.5">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-xs border border-line bg-paper px-1.5 py-0.5 font-mono text-[0.625rem] font-bold text-ink">
                          {evt || r.event}
                        </span>
                        <span className="truncate font-bold text-ink">
                          {r.meet_name || r.meetName || '正式賽會'}
                        </span>
                        {(r.round || r.place) && (
                          <span className="text-[0.6875rem] text-muted">
                            {[r.round, r.place].filter(Boolean).join(' · ')}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 font-mono text-[0.6875rem] text-muted">
                        <span>{String(r.meet_date || r.meetDate || '').slice(0, 10)}</span>
                        {windNum !== null && (
                          <span className={overWind ? 'font-bold text-sand' : ''}>
                            風速 {windNum >= 0 ? `+${windNum.toFixed(1)}` : windNum.toFixed(1)}
                            {overWind ? '（超風）' : ''}
                          </span>
                        )}
                        {r.notes && <span className="truncate">· {r.notes}</span>}
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-sm font-extrabold text-track">
                      {r.mark_raw || r.markRaw}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

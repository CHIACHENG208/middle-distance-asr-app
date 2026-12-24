import React, { useEffect, useMemo, useState } from 'react';
import { Calendar } from 'lucide-react';
import { todayTaipei } from '../../utils/taipeiDate';

export default function ConsistencyHeatmap({ athleteId, historyLogs = [] }) {
  const [heatmapMetric, setHeatmapMetric] = useState('distanceKm');
  const [selectedHeatmapDate, setSelectedHeatmapDate] = useState(null);

  useEffect(() => {
    setSelectedHeatmapDate(null);
  }, [athleteId]);

  const heatmapData = useMemo(() => {
    const logs = historyLogs || [];
    const latestStr =
      logs.length > 0 ? logs[logs.length - 1].date : todayTaipei();

    const parseUtc = (str) => {
      const [y, m, d] = str.split('-').map(Number);
      return new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1));
    };
    const fmtUtc = (dt) => dt.toISOString().slice(0, 10);

    const anchorDate = parseUtc(latestStr);
    const dowMon0 = (anchorDate.getUTCDay() + 6) % 7;
    const endSunday = new Date(anchorDate);
    endSunday.setUTCDate(endSunday.getUTCDate() + (6 - dowMon0));

    const byDate = new Map();
    for (const item of logs) {
      const hr = Number(item.avgHr) > 0 ? Number(item.avgHr) : 0;
      const prev = byDate.get(item.date);
      if (!prev) {
        byDate.set(item.date, {
          date: item.date,
          distanceKm: Number(item.distanceKm) || 0,
          durationMin: Number(item.durationMin) || 0,
          trimp: Number(item.trimp) || 0,
          avgHr: hr,
          hrSum: hr,
          hrCount: hr > 0 ? 1 : 0,
          notes: [item.note || '訓練紀錄'],
          count: 1,
        });
      } else {
        prev.distanceKm = Number((prev.distanceKm + (Number(item.distanceKm) || 0)).toFixed(2));
        prev.durationMin += Number(item.durationMin) || 0;
        prev.trimp = Number((prev.trimp + (Number(item.trimp) || 0)).toFixed(1));
        if (hr > 0) {
          prev.hrSum += hr;
          prev.hrCount += 1;
          prev.avgHr = Math.round(prev.hrSum / prev.hrCount);
        }
        prev.notes.push(item.note || '訓練紀錄');
        prev.count += 1;
      }
    }

    const weeks = [];
    const startMonday = new Date(endSunday);
    startMonday.setUTCDate(startMonday.getUTCDate() - 83);

    let maxDist = 12;
    let maxDur = 60;
    let maxTrimp = 90;
    for (const v of byDate.values()) {
      if (v.distanceKm > maxDist) maxDist = v.distanceKm;
      if (v.durationMin > maxDur) maxDur = v.durationMin;
      if (v.trimp > maxTrimp) maxTrimp = v.trimp;
    }

    for (let w = 0; w < 12; w++) {
      const days = [];
      for (let d = 0; d < 7; d++) {
        const cur = new Date(startMonday);
        cur.setUTCDate(startMonday.getUTCDate() + w * 7 + d);
        const dateStr = fmtUtc(cur);
        days.push({
          date: dateStr,
          shortDate: dateStr.slice(5),
          dowIndex: d,
          isFuture: cur > anchorDate,
          record: byDate.get(dateStr) || null,
        });
      }
      weeks.push({ weekIndex: w, headerLabel: days[0].shortDate, days });
    }

    const totalLoggedKm = Number(logs.reduce((acc, x) => acc + (Number(x.distanceKm) || 0), 0).toFixed(1));
    const peakTrimp = logs.reduce((mx, x) => Math.max(mx, Number(x.trimp) || 0), 0);

    return {
      weeks,
      byDate,
      latestStr,
      maxDist,
      maxDur,
      maxTrimp,
      activeDays: byDate.size,
      totalLoggedKm,
      peakTrimp: Number(peakTrimp.toFixed(1)),
    };
  }, [historyLogs]);

  const activeHeatmapRecord = useMemo(() => {
    const targetDate = selectedHeatmapDate || heatmapData.latestStr;
    return heatmapData.byDate.get(targetDate) || null;
  }, [selectedHeatmapDate, heatmapData]);

  const getCellColor = (cell) => {
    if (cell.isFuture) return 'bg-paper border-line/60 opacity-45';
    if (!cell.record) return 'bg-subtle border-line hover:border-ink';
    const val =
      heatmapMetric === 'distanceKm'
        ? cell.record.distanceKm
        : heatmapMetric === 'durationMin'
          ? cell.record.durationMin
          : cell.record.trimp;
    const maxRef =
      heatmapMetric === 'distanceKm'
        ? heatmapData.maxDist
        : heatmapMetric === 'durationMin'
          ? heatmapData.maxDur
          : heatmapData.maxTrimp;
    const ratio = maxRef > 0 ? val / maxRef : 0;
    if (ratio >= 0.78) return 'bg-track border-track-dark text-white';
    if (ratio >= 0.52) return 'bg-turf border-turf text-white';
    if (ratio >= 0.28) return 'bg-sand border-sand text-white';
    return 'bg-turf-tint border-turf/40 text-turf';
  };

  return (
    <section className="field-sheet p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-track" />
          <div>
            <h3 className="font-editorial-title text-sm font-bold text-ink">近期 12 週訓練穩定度熱力圖</h3>
            <p className="text-[0.6875rem] text-muted">
              點一個日期看當天的跑量、心率和負荷
            </p>
          </div>
        </div>

        <div className="inline-flex rounded-xs bg-subtle p-0.5 border border-line text-[0.6875rem] font-bold">
          {[
            { id: 'distanceKm', label: '跑量 km' },
            { id: 'durationMin', label: '時間 min' },
            { id: 'trimp', label: 'TRIMP' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setHeatmapMetric(opt.id)}
              className={`px-2 py-1 rounded-xs transition ${
                heatmapMetric === opt.id
                  ? 'bg-ink text-white'
                  : 'text-muted hover:text-ink'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="inline-flex items-start gap-1.5 min-w-full">
          <div className="flex flex-col gap-1 pt-5 pr-1 font-mono text-[0.625rem] font-bold text-muted">
            {['一', '二', '三', '四', '五', '六', '日'].map((d) => (
              <div key={d} className="h-5 flex items-center">
                {d}
              </div>
            ))}
          </div>

          <div className="flex-1 grid grid-cols-12 gap-1">
            {heatmapData.weeks.map((wk, wIdx) => (
              <div key={wk.weekIndex} className="flex flex-col gap-1">
                <div className="flex h-4 justify-center whitespace-nowrap font-mono text-[0.5625rem] font-semibold text-muted tabular-nums">
                  {wIdx % 3 === 2 ? wk.headerLabel : ''}
                </div>
                {wk.days.map((cell) => {
                  const isPicked = (selectedHeatmapDate || heatmapData.latestStr) === cell.date;
                  const titleText = cell.record
                    ? `${cell.date}｜${cell.record.notes.join(' + ')}｜${cell.record.distanceKm} km｜${cell.record.durationMin} min｜TRIMP ${cell.record.trimp}`
                    : `${cell.date}｜無紀錄`;
                  return (
                    <button
                      key={cell.date}
                      type="button"
                      onClick={() => setSelectedHeatmapDate(cell.date)}
                      title={titleText}
                      className={`h-5 w-full rounded-xs border transition ${getCellColor(cell)} ${
                        isPicked ? 'ring-2 ring-ink ring-offset-1' : ''
                      }`}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="p-3 rounded-xs bg-paper border border-line space-y-2 tabular-nums">
        {activeHeatmapRecord ? (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="font-bold text-ink">
              {activeHeatmapRecord.date}：{activeHeatmapRecord.notes.join(' ＋ ')}
            </div>
            <div className="flex flex-wrap items-center gap-2 font-mono text-[0.6875rem] font-semibold text-muted">
              <span>{activeHeatmapRecord.distanceKm} km</span>
              <span>｜{activeHeatmapRecord.durationMin} min</span>
              {activeHeatmapRecord.avgHr > 0 && (
                <span>｜均心 {activeHeatmapRecord.avgHr} bpm</span>
              )}
              <span className="text-track font-bold">｜TRIMP {activeHeatmapRecord.trimp}</span>
            </div>
          </div>
        ) : (
          <div className="text-xs text-muted">
            {selectedHeatmapDate || heatmapData.latestStr}：當日無登錄訓練紀錄（休息或待匯入）
          </div>
        )}

        <div className="pt-2 border-t border-line grid grid-cols-3 gap-2 font-mono text-[0.6875rem]">
          <div>
            <span className="text-muted">紀錄天數：</span>
            <strong className="text-ink">{heatmapData.activeDays} 天</strong>
          </div>
          <div>
            <span className="text-muted">累積跑量：</span>
            <strong className="text-ink">{heatmapData.totalLoggedKm} km</strong>
          </div>
          <div>
            <span className="text-muted">峰值 TRIMP：</span>
            <strong className="text-track">{heatmapData.peakTrimp}</strong>
          </div>
        </div>
      </div>
    </section>
  );
}

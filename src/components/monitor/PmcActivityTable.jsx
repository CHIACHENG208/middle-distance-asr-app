import React from 'react';
import { Trash2 } from 'lucide-react';
import { fmtPaceKm } from '../../engine/physiology';

export default function PmcActivityTable({
  history = [],
  gear = [],
  onInspectRow,
  onDeleteRow,
}) {
  const gearMap = new Map((gear || []).map((g) => [g.id, g]));

  return (
    <section className="field-sheet p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-editorial-title text-sm sm:text-base font-bold text-ink">
            多源訓練活動明細（點擊任一列可載入跑姿動態剖析）
          </h3>
          <p className="text-xs text-muted">
            支援 Garmin / COROS / Strava / Apple Watch 匯入紀錄與單次效率因子 (EF) 對照
          </p>
        </div>
        <span className="font-mono text-xs font-bold text-muted">共 {history.length} 筆紀錄</span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left tabular-nums">
          <thead>
            <tr className="border-b border-line font-mono text-[0.6875rem] text-muted">
              <th className="py-2 pr-2">日期</th>
              <th className="py-2 px-2">訓練內容 / 來源 · 鞋款</th>
              <th className="py-2 px-2">距離 / 時間</th>
              <th className="py-2 px-2">平均/最大心率</th>
              <th className="py-2 px-2">跑姿動態</th>
              <th className="py-2 px-2">TRIMP / sRPE</th>
              <th className="py-2 px-2">CTL / TSB</th>
              <th className="py-2 pl-2 text-right">操作</th>
            </tr>
          </thead>
          <tbody>
            {[...history]
              .reverse()
              .slice(0, 12)
              .map((row) => {
                const shoe = row.shoeId ? gearMap.get(row.shoeId) : null;
                const paceText =
                  row.distanceKm && row.durationMin
                    ? fmtPaceKm((row.distanceKm * 1000) / (row.durationMin * 60))
                    : '--';
                return (
                  <tr
                    key={row.id}
                    onClick={() => onInspectRow(row)}
                    className="border-b border-line hover:bg-paper cursor-pointer transition"
                  >
                    <td className="py-2.5 pr-2 font-mono font-bold text-ink whitespace-nowrap">
                      {row.date}
                    </td>
                    <td className="py-2.5 px-2">
                      <div className="font-bold text-ink">{row.note}</div>
                      <div className="text-[0.6875rem] text-muted">
                        {row.source || '手動登錄'}
                        {row.mergedLogIds?.length ? `＋手錶 ${row.mergedLogIds.length} 筆（已合併）` : ''}
                        {shoe ? ` · ${shoe.name}` : ''}
                        {row.tempC !== undefined ? ` · ${row.tempC}°C` : ''}
                      </div>
                    </td>
                    <td className="py-2.5 px-2 whitespace-nowrap font-mono">
                      <div className="font-bold text-ink">
                        {row.distanceKm ? `${row.distanceKm} km` : '--'} / {row.durationMin ?? '--'}m
                      </div>
                      <div className="text-[0.6875rem] text-muted">{paceText}</div>
                    </td>
                    <td className="py-2.5 px-2 whitespace-nowrap font-mono">
                      <div className="font-semibold text-ink">
                        {row.avgHr > 0 ? `${row.avgHr}${row.maxHr ? ` / ${row.maxHr}` : ''} bpm` : '--'}
                      </div>
                      {row.sessionEf && (
                        <div className="text-[0.6875rem] text-turf font-bold">
                          EF {row.sessionEf}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-2 whitespace-nowrap font-mono text-[0.6875rem] text-muted">
                      {row.cadenceSpm ? `${row.cadenceSpm} spm` : '--'}
                      {row.gctMs ? ` · ${row.gctMs}ms` : ''}
                      {row.powerW ? ` · ${row.powerW}W` : ''}
                    </td>
                    <td className="py-2.5 px-2 whitespace-nowrap font-mono">
                      <span className="font-bold text-track">{row.trimp}</span> /{' '}
                      <span title={row.srpeLoad === null ? '沒有回報強度' : undefined}>{row.srpeLoad ?? '缺強度'}</span>
                    </td>
                    <td className="py-2.5 px-2 whitespace-nowrap font-mono">
                      {row.ctl} /{' '}
                      <span className="font-bold text-ink">
                        {row.tsb >= 0 ? '+' : ''}
                        {row.tsb}
                      </span>
                    </td>
                    <td className="py-2.5 pl-2 text-right" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => onDeleteRow(row.id)}
                        className="p-1.5 text-muted hover:text-track rounded-xs"
                        title="刪除此筆紀錄"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

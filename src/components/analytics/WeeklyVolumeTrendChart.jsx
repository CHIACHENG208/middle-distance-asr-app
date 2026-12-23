import NumberInput from '../common/NumberInput';
import React from 'react';

/**
 * 三層堆疊用灰階，只有要看的折線和目標線用紅色；顏色都走主題變數，深色主題也看得到
 * 無實測心率數據之 EF 點位誠實留空並顯示「待實測」，絕不虛構點位
 */
export default function WeeklyVolumeTrendChart({
  timeline,
  selectedEntryId,
  onSelectEntry,
  isStrengthOrSpeed = false,
  targetWeeklyKm,
  onChangeTargetWeeklyKm,
  targetWeeklyAu = 1200,
  onChangeTargetWeeklyAu,
  chartLineMode,
  onChangeChartLineMode,
}) {
  const safeTarget = isStrengthOrSpeed
    ? Math.max(200, Number(targetWeeklyAu) || 1200)
    : Math.max(5, Number(targetWeeklyKm) || 40);

  const maxPrimary = isStrengthOrSpeed
    ? Math.max(400, safeTarget * 1.18, ...timeline.map((t) => (t.analytics.totalLoadAu || 0) * 1.15))
    : Math.max(10, safeTarget * 1.18, ...timeline.map((t) => t.analytics.totalDistKm * 1.15));

  const maxWeekLoad = Math.max(500, ...timeline.map((t) => t.analytics.totalLoadAu * 1.15));
  const maxCnsDays = Math.max(5, ...timeline.map((t) => (t.analytics.highCnsDays || 0) + 1));
  const validEfValues = timeline.map((t) => t.efValue).filter((v) => Number.isFinite(v));
  const minEf = validEfValues.length > 0 ? Math.max(0.8, Math.min(...validEfValues) - 0.12) : 1.0;
  const maxEf = validEfValues.length > 0 ? Math.max(minEf + 0.25, Math.max(...validEfValues) + 0.1) : 2.0;

  const targetLineY = 190 - (safeTarget / maxPrimary) * 150;
  const svgW = Math.max(560, timeline.length * 130);
  const rightX = Math.max(520, timeline.length * 130 - 30);
  const chartWidth = rightX - 44;

  const getSecondaryY = (item) => {
    if (isStrengthOrSpeed) {
      return 190 - ((item.analytics.highCnsDays || 0) / maxCnsDays) * 140;
    }
    if (chartLineMode === 'load') {
      return 190 - (item.analytics.totalLoadAu / maxWeekLoad) * 145;
    }
    if (!Number.isFinite(item.efValue)) return null;
    return 190 - ((item.efValue - minEf) / (maxEf - minEf)) * 135;
  };

  const validPolylinePoints = timeline
    .map((item, idx) => {
      const y = getSecondaryY(item);
      if (y === null) return null;
      const step = chartWidth / timeline.length;
      return `${44 + step * idx + step / 2},${y}`;
    })
    .filter(Boolean);

  return (
    <section className="field-sheet p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
        <div>
          <div className="font-mono text-[0.625rem] font-bold tracking-widest uppercase text-muted">
            每週走勢
          </div>
          <h3 className="font-editorial-title text-base font-bold text-ink mt-0.5">
            {isStrengthOrSpeed ? '每週負荷與高強度天數' : '每週跑量結構與負荷趨勢'}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isStrengthOrSpeed ? (
            <label className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-xs bg-paper border border-line text-xs font-bold text-ink">
              <span>目標</span>
              <NumberInput
                min="300"
                max="5000"
                step="100"
                value={targetWeeklyAu}
                onChange={(e) => onChangeTargetWeeklyAu?.(Number(e.target.value) || 1200)}
                className="w-16 text-center font-mono font-bold text-ink bg-surface border border-line rounded-xs px-1 py-0.5 num-precision"
              />
              <span className="font-mono text-muted">AU</span>
            </label>
          ) : (
            <>
              <label className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-xs bg-paper border border-line text-xs font-bold text-ink">
                <span>週目標</span>
                <NumberInput
                  min="10"
                  max="180"
                  step="2"
                  value={targetWeeklyKm}
                  onChange={(e) => onChangeTargetWeeklyKm(Number(e.target.value) || 40)}
                  className="w-12 text-center font-mono font-bold text-ink bg-surface border border-line rounded-xs px-1 py-0.5 num-precision"
                />
                <span className="font-mono text-muted">km</span>
              </label>

              <div className="inline-flex rounded-xs bg-paper p-0.5 border border-line text-xs font-bold">
                <button
                  type="button"
                  onClick={() => onChangeChartLineMode('load')}
                  className={`px-2.5 py-1 rounded-xs transition ${
                    chartLineMode === 'load' ? 'bg-ink text-white' : 'text-muted hover:text-ink'
                  }`}
                >
                  折線：負荷 AU
                </button>
                <button
                  type="button"
                  onClick={() => onChangeChartLineMode('ef')}
                  className={`px-2.5 py-1 rounded-xs transition ${
                    chartLineMode === 'ef' ? 'bg-ink text-white' : 'text-muted hover:text-ink'
                  }`}
                >
                  折線：實測 EF
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* NYT 單一重點色圖例（灰階三層 ＋ 唯一跑道磚紅重點） */}
      <div className="flex flex-wrap items-center gap-3 font-mono text-[0.6875rem] font-bold text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 bg-line border border-line" />
          {isStrengthOrSpeed ? '恢復／活動度' : 'Z1–Z2 低強度'}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 bg-muted" />
          {isStrengthOrSpeed ? '技術／循環肌力' : 'Z3 閾值'}
        </span>
        <span className="inline-flex items-center gap-1.5 text-ink">
          <span className="w-2.5 h-2.5 bg-[rgb(var(--fg-ink))]" />
          {isStrengthOrSpeed ? '肌力／跳躍' : 'Z4+ 專項／極速'}
        </span>
        <span className="inline-flex items-center gap-1.5 text-track">
          <span className="w-3.5 h-0.5 bg-track" />
          {isStrengthOrSpeed ? '高強度天數' : chartLineMode === 'load' ? '總負荷折線' : '實測 EF（沒有資料就不畫）'}
        </span>
        <span className="inline-flex items-center gap-1.5 text-track">
          <span className="w-3.5 border-t-2 border-dashed border-track" />
          目標 {safeTarget} {isStrengthOrSpeed ? 'AU' : 'km'}
        </span>
      </div>

      <div className="w-full overflow-x-auto">
        <svg viewBox={`0 0 ${svgW} 240`} className="w-full min-w-[480px] h-60 select-none">
          {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
            const y = 190 - ratio * 150;
            const axisVal = Math.round(maxPrimary * ratio);
            return (
              <g key={idx}>
                <line
                  x1="44"
                  y1={y}
                  x2={rightX}
                  y2={y}
                  stroke={idx === 0 ? 'rgb(var(--fg-ink))' : 'rgb(var(--bd-line))'}
                  strokeWidth={idx === 0 ? '1' : '0.75'}
                  strokeDasharray={idx === 0 ? undefined : '2 3'}
                />
                <text x="38" y={y + 4} textAnchor="end" className="fill-muted text-[0.625rem] font-mono">
                  {isStrengthOrSpeed ? axisVal : `${axisVal}k`}
                </text>
              </g>
            );
          })}

          <line
            x1="44"
            y1={targetLineY}
            x2={rightX}
            y2={targetLineY}
            stroke="rgb(var(--fg-track))"
            strokeWidth="1.25"
            strokeDasharray="5 4"
          />
          <text
            x={rightX - 4}
            y={Math.max(14, targetLineY - 4)}
            textAnchor="end"
            className="fill-[rgb(var(--fg-track))] text-[0.625rem] font-mono font-bold"
          >
            TARGET {safeTarget} {isStrengthOrSpeed ? 'AU' : 'km'}
          </text>

          {timeline.map((item, idx) => {
            const step = chartWidth / timeline.length;
            const cx = 44 + step * idx + step / 2;
            const barW = Math.min(50, step * 0.52);
            const x = cx - barW / 2;
            const cnsB = item.analytics.cnsLoadBreakdown || { recoveryAu: 0, techCircuitAu: 0, highCnsAu: 0 };

            const hLow = isStrengthOrSpeed
              ? (cnsB.recoveryAu / maxPrimary) * 150
              : (item.analytics.easyDistKm / maxPrimary) * 150;
            const hMod = isStrengthOrSpeed
              ? (cnsB.techCircuitAu / maxPrimary) * 150
              : (item.analytics.moderateDistKm / maxPrimary) * 150;
            const hHigh = isStrengthOrSpeed
              ? (cnsB.highCnsAu / maxPrimary) * 150
              : (item.analytics.highDistKm / maxPrimary) * 150;

            const yLow = 190 - hLow;
            const yMod = yLow - hMod;
            const yHigh = yMod - hHigh;
            const isSelected = item.id === selectedEntryId;

            return (
              <g key={item.id} onClick={() => onSelectEntry(item.id)} className="cursor-pointer">
                {isSelected && (
                  <rect
                    x={x - 6}
                    y="24"
                    width={barW + 12}
                    height="196"
                    fill="rgb(var(--bg-track-tint))"
                    stroke="rgb(var(--fg-track))"
                    strokeWidth="1"
                  />
                )}
                <rect x={x} y={yLow} width={barW} height={Math.max(0, hLow)} fill="rgb(var(--bd-line))" />
                <rect x={x} y={yMod} width={barW} height={Math.max(0, hMod)} fill="rgb(var(--fg-muted))" />
                <rect x={x} y={yHigh} width={barW} height={Math.max(0, hHigh)} fill="rgb(var(--fg-ink))" />
                <text x={cx} y={Math.max(16, yHigh - 6)} textAnchor="middle" className="fill-[rgb(var(--fg-ink))] text-[0.6875rem] font-mono font-bold">
                  {isStrengthOrSpeed ? `${item.analytics.totalLoadAu} AU` : `${item.analytics.totalDistKm} km`}
                </text>
                <text
                  x={cx}
                  y="208"
                  textAnchor="middle"
                  className={`text-[0.6875rem] ${isSelected ? 'fill-[rgb(var(--fg-track))] font-bold' : 'fill-muted font-medium'}`}
                >
                  {item.label}
                </text>
                <text x={cx} y="222" textAnchor="middle" className="text-[0.625rem] font-mono font-bold fill-[rgb(var(--fg-track))]">
                  {isStrengthOrSpeed
                    ? `重的課 ${item.analytics.highCnsDays || 0} 天`
                    : chartLineMode === 'load'
                      ? `${item.analytics.totalLoadAu} AU`
                      : Number.isFinite(item.efValue)
                        ? `EF ${item.efValue.toFixed(2)}`
                        : 'EF 待實測'}
                </text>
              </g>
            );
          })}

          {validPolylinePoints.length > 1 && (
            <polyline
              fill="none"
              stroke="rgb(var(--fg-track))"
              strokeWidth="2.25"
              points={validPolylinePoints.join(' ')}
            />
          )}
          {timeline.map((item, idx) => {
            const y = getSecondaryY(item);
            if (y === null) return null;
            const step = chartWidth / timeline.length;
            return (
              <circle
                key={`pt-${item.id}`}
                cx={44 + step * idx + step / 2}
                cy={y}
                r="4"
                fill="rgb(var(--bg-surface))"
                stroke="rgb(var(--fg-track))"
                strokeWidth="2.25"
              />
            );
          })}
        </svg>
      </div>
    </section>
  );
}

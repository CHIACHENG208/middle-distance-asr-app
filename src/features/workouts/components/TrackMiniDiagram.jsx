import React from 'react';
import { computeMarkerGeometry, summarizeInOutZones } from '../../../engine/core/markerAndInOut';

/**
 * 標誌物／小欄架動態比例跑道示意圖（隨起點距離、標誌物間距遞增與延伸距離即時縮放）
 */
export function MarkerTrackDiagram({ setup, compact = false }) {
  if (!setup?.enabled) return null;
  const geo = computeMarkerGeometry(setup);
  const total = Math.max(1, geo.computedTotalM || geo.totalDistM || 20);
  const W = 520;
  const H = compact ? 52 : 66;
  const padL = 26;
  const padR = 28;
  const trackW = W - padL - padR;
  const yTrack = compact ? 32 : 40;
  const toX = (m) => padL + Math.min(1, Math.max(0, m / total)) * trackW;

  const firstX = toX(geo.startDistM);
  const lastMarkerM = geo.positionsM[geo.positionsM.length - 1] ?? geo.startDistM;
  const lastX = toX(lastMarkerM);
  const endX = padL + trackW;
  const isRaised = Number(setup.heightCm) > 0;

  return (
    <div className="rounded-xs border border-line bg-paper px-2.5 py-2 text-[0.6875rem]">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-1 font-mono text-[0.625rem] text-muted">
        <span className="font-bold text-ink">{geo.headline}</span>
        <span>
          {geo.spacingText} · TOTAL <strong className="text-track">{geo.totalDistM}m</strong>
        </span>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="block h-auto w-full select-none overflow-visible"
        role="img"
        aria-label={`標誌物配置示意圖：${geo.layoutText}`}
      >
        {/* 跑道底線 */}
        <line
          x1={padL}
          y1={yTrack}
          x2={endX}
          y2={yTrack}
          stroke="rgb(var(--bd-line))"
          strokeWidth="3"
        />
        {/* 加速段虛線 */}
        {geo.startDistM > 0 && (
          <>
            <line
              x1={padL}
              y1={yTrack}
              x2={firstX}
              y2={yTrack}
              stroke="rgb(var(--fg-sand))"
              strokeWidth="2.5"
              strokeDasharray="4 3"
            />
            <text
              x={(padL + firstX) / 2}
              y={yTrack + 13}
              textAnchor="middle"
              fontSize="9.5"
              fontFamily="var(--font-mono)"
              fontWeight="700"
              fill="rgb(var(--fg-sand))"
            >
              {geo.startDistM}m
            </text>
          </>
        )}

        {/* 標誌物有效區段主線 */}
        <line
          x1={firstX}
          y1={yTrack}
          x2={lastX}
          y2={yTrack}
          stroke="rgb(var(--bg-track))"
          strokeWidth="3"
        />

        {/* Run-out 延伸段 */}
        {geo.runOutM > 0 && (
          <>
            <line
              x1={lastX}
              y1={yTrack}
              x2={endX}
              y2={yTrack}
              stroke="rgb(var(--fg-turf))"
              strokeWidth="2.5"
              strokeDasharray="4 3"
            />
            <text
              x={(lastX + endX) / 2}
              y={yTrack + 13}
              textAnchor="middle"
              fontSize="9.5"
              fontFamily="var(--font-mono)"
              fontWeight="700"
              fill="rgb(var(--fg-turf))"
            >
              +{geo.runOutM}m
            </text>
          </>
        )}

        {/* START 起跑線 */}
        <line x1={padL} y1={yTrack - 11} x2={padL} y2={yTrack + 7} stroke="rgb(var(--fg-ink))" strokeWidth="2" />
        <text x={padL} y={11} textAnchor="middle" fontSize="8.5" fontFamily="var(--font-mono)" fontWeight="700" fill="rgb(var(--fg-muted))">
          0m
        </text>

        {/* 每一支小欄架 (∏) 或 圓盤 (●) 按真實距離比例繪製 */}
        {geo.positionsM.map((posM, idx) => {
          const x = toX(posM);
          return (
            <g key={idx}>
              {isRaised ? (
                <path
                  d={`M ${x - 3.5} ${yTrack} L ${x - 3.5} ${yTrack - 11} L ${x + 3.5} ${yTrack - 11} L ${x + 3.5} ${yTrack}`}
                  fill="none"
                  stroke="rgb(var(--bg-track))"
                  strokeWidth="2"
                />
              ) : (
                <ellipse
                  cx={x}
                  cy={yTrack - 2}
                  rx="4"
                  ry="2.3"
                  fill="rgb(var(--bg-track))"
                />
              )}
            </g>
          );
        })}

        {/* 首格與末格間距數值標示（漸進時一眼看出頭尾差距） */}
        {geo.rawGaps.length > 0 && (
          <>
            <text
              x={(toX(geo.positionsM[0]) + toX(geo.positionsM[1])) / 2}
              y={yTrack - 15}
              textAnchor="middle"
              fontSize="8.5"
              fontFamily="var(--font-mono)"
              fontWeight="700"
              fill="rgb(var(--fg-track))"
            >
              {geo.rawGaps[0]}
              {setup.spacingUnit === 'feet' ? 'ft' : 'm'}
            </text>
            {geo.rawGaps.length > 1 && geo.rawGaps[geo.rawGaps.length - 1] !== geo.rawGaps[0] && (
              <text
                x={(toX(geo.positionsM[geo.positionsM.length - 2]) + toX(lastMarkerM)) / 2}
                y={yTrack - 15}
                textAnchor="middle"
                fontSize="8.5"
                fontFamily="var(--font-mono)"
                fontWeight="700"
                fill="rgb(var(--fg-track))"
              >
                {geo.rawGaps[geo.rawGaps.length - 1]}
                {setup.spacingUnit === 'feet' ? 'ft' : 'm'}
              </text>
            )}
          </>
        )}

        {/* FINISH 終點線 */}
        <line x1={endX} y1={yTrack - 11} x2={endX} y2={yTrack + 7} stroke="rgb(var(--fg-ink))" strokeWidth="2" />
        <text x={endX} y={11} textAnchor="end" fontSize="8.5" fontFamily="var(--font-mono)" fontWeight="700" fill="rgb(var(--fg-ink))">
          {geo.totalDistM}m
        </text>
      </svg>
    </div>
  );
}

const ZONE_BAR_STYLE = {
  ACC: 'bg-sand text-white',
  SPRINT: 'bg-track text-white',
  FLOAT: 'bg-turf text-white',
  EASY: 'bg-ink text-white',
};

/**
 * In-and-Out 連續變速跑比例色帶示意圖（支援點擊色塊直接切換 ACC / SPRINT / FLOAT / EASY）
 */
export function InOutZoneDiagram({ zones = [], onCycleZone = null }) {
  const sum = summarizeInOutZones(zones);
  if (!sum.zones.length) return null;
  const total = Math.max(1, sum.isTime ? sum.totalSec : sum.totalDistM);

  return (
    <div className="space-y-1.5 rounded-xs border border-line bg-paper p-2.5 text-[0.6875rem]">
      <div className="flex flex-wrap items-center justify-between gap-1 font-mono text-[0.625rem] text-muted">
        <span className="font-bold text-ink">
          In-and-Out Track Zones {onCycleZone ? '（點色塊切換 ACC / SPRINT / FLOAT / EASY）' : ''}
        </span>
        <span>
          TOTAL <strong className="text-track">{sum.isTime ? `${sum.totalSec}s` : `${sum.totalDistM}m`}</strong>
          {!sum.isTime && sum.sprint90DistM > 0 ? ` · SPRINT ${sum.sprint90DistM}m` : ''}
        </span>
      </div>

      <div className="flex w-full overflow-hidden rounded-xs border border-ink/30">
        {sum.zones.map((z, idx) => {
          const val = z.unit === 'time' ? z.durationSec : z.distanceM;
          const widthPct = Math.max(10, (val / total) * 100);
          const cls = ZONE_BAR_STYLE[z.zoneKind] || ZONE_BAR_STYLE.SPRINT;
          const El = onCycleZone ? 'button' : 'div';
          return (
            <El
              key={z.id || idx}
              {...(onCycleZone
                ? {
                    type: 'button',
                    onClick: () => onCycleZone(idx),
                    title: '點擊切換此區段速度型態',
                  }
                : {})}
              style={{ flexGrow: widthPct, flexBasis: 0 }}
              className={`flex min-w-[3.1rem] flex-col items-center justify-center border-r border-white/25 px-1 py-1.5 text-center font-mono leading-tight last:border-r-0 ${cls} ${
                onCycleZone ? 'cursor-pointer hover:opacity-90' : ''
              }`}
            >
              <span className="text-[0.6875rem] font-extrabold">
                {val}
                {z.unit === 'time' ? 's' : 'm'}
              </span>
              <span className="text-[0.5625rem] font-bold tracking-wider opacity-95">
                {z.zoneKind}
              </span>
            </El>
          );
        })}
      </div>

      {sum.coneMarksM.length > 1 && (
        <div className="font-mono text-[0.625rem] text-muted">
          CONES: {sum.coneMarksM.map((m) => `${m}m`).join(' · ')}
        </div>
      )}
    </div>
  );
}

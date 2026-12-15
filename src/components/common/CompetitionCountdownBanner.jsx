import React, { useMemo } from 'react';
import { Flag } from 'lucide-react';
import { todayTaipei } from '../../utils/taipeiDate';

/**
 * 計算距離最近一場目標賽事天數（純函式）
 */
export function getNextCompetition(competitions = [], todayStr = todayTaipei()) {
  if (!Array.isArray(competitions) || competitions.length === 0) return null;
  const todayMs = Date.parse(`${todayStr}T00:00:00Z`);
  if (!Number.isFinite(todayMs)) return null;

  const upcoming = competitions
    .map((c) => {
      const targetMs = Date.parse(`${String(c.date || '').slice(0, 10)}T00:00:00Z`);
      if (!Number.isFinite(targetMs)) return null;
      const daysLeft = Math.round((targetMs - todayMs) / 86400000);
      return { ...c, daysLeft };
    })
    .filter((c) => c && c.daysLeft >= 0)
    .sort((a, b) => a.daysLeft - b.daysLeft);

  return upcoming[0] || null;
}

/**
 * 賽季目標賽事倒數橫幅（<= 14 天自動高亮減量調整期提醒）(P1-3)
 */
export default function CompetitionCountdownBanner({ competitions = [], compact = false }) {
  const nextMeet = useMemo(() => getNextCompetition(competitions), [competitions]);
  if (!nextMeet) return null;

  const isTaper = nextMeet.daysLeft <= 14;
  const isRaceDay = nextMeet.daysLeft === 0;

  return (
    <div
      className={`no-print px-3 sm:px-4 ${compact ? 'py-1.5' : 'py-2'} border-b text-xs flex flex-wrap items-center justify-between gap-2 num-precision ${
        isTaper
          ? 'bg-sand-tint border-sand/35 text-ink'
          : 'bg-surface border-line text-ink'
      }`}
    >
      <div className="flex items-center gap-2 font-bold">
        <Flag className="w-3.5 h-3.5 shrink-0 text-track" />
        <span>
          下一目標賽事：<strong>{nextMeet.name}</strong>（<span className="font-mono">{nextMeet.date}</span>
          {nextMeet.location ? ` · ${nextMeet.location}` : ''}）
        </span>
      </div>
      <div className="flex items-center gap-2">
        <span
          className={`px-2 py-0.5 rounded-xs font-mono font-bold ${
            isRaceDay
              ? 'bg-track text-white'
              : isTaper
                ? 'bg-sand text-white'
                : 'bg-ink text-split'
          }`}
        >
          {isRaceDay ? '今日比賽日！' : `倒數 D-${nextMeet.daysLeft} 天`}
        </span>
        {isTaper && !isRaceDay && (
          <span className="hidden sm:inline text-[0.6875rem] font-bold text-sand">
            進入賽前減量期（控制總量、維持速度銳利度）
          </span>
        )}
      </div>
    </div>
  );
}

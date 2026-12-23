import { useMemo } from 'react';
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
      const endMs = Date.parse(`${String(c.endDate || '').slice(0, 10)}T00:00:00Z`);
      // 多日賽比到一半還是這一場，不要跳到下一場
      const during = todayMs > targetMs && Number.isFinite(endMs) && todayMs <= endMs;
      const daysLeft = during ? 0 : Math.round((targetMs - todayMs) / 86400000);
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
          {nextMeet.name}<span className="ml-2 font-normal text-muted">{`${Number(nextMeet.date.slice(5, 7))}/${Number(nextMeet.date.slice(8, 10))}`}{nextMeet.location ? `　${nextMeet.location}` : ''}</span>
        </span>
      </div>
      <div className="flex items-center gap-2">
        <span
          className={`rounded-xs px-2 py-0.5 font-bold tabular-nums ${
            isRaceDay
              ? 'bg-track text-white'
              : isTaper
                ? 'bg-sand text-white'
                : 'text-ink'
          }`}
        >
          {isRaceDay ? '今天比賽' : `還有 ${nextMeet.daysLeft} 天`}
        </span>
        {isTaper && !isRaceDay && (
          <span className="hidden sm:inline text-[0.6875rem] font-bold text-sand">
            量減少，速度保留
          </span>
        )}
      </div>
    </div>
  );
}

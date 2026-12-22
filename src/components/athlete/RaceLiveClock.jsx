import { useEffect, useMemo, useState } from 'react';
import { Radio } from 'lucide-react';
import { computeLiveRaceTicker } from '../../features/race-day/personalRaceTimeline';

function getTaipeiSecOfDay() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Taipei',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(new Date());
  const get = (t) => Number(parts.find((p) => p.type === t)?.value || 0);
  return get('hour') * 3600 + get('minute') * 60 + get('second');
}

function useTaipeiSecondClock(active = true) {
  const [secOfDay, setSecOfDay] = useState(() => getTaipeiSecOfDay());
  useEffect(() => {
    if (!active) return undefined;
    const id = window.setInterval(() => setSecOfDay(getTaipeiSecOfDay()), 1000);
    return () => window.clearInterval(id);
  }, [active]);
  return secOfDay;
}

/** 賽前剩餘時:分:秒（獨立元件：每秒只重繪自己，不再拖累整支 AthleteRacePage） */
export function PreMeetHmsTicker({ daysLeft }) {
  const active = Number(daysLeft) > 0;
  const secOfDay = useTaipeiSecondClock(active);
  if (!active) return null;
  const remSecInDay = Math.max(0, 86400 - secOfDay);
  const hh = String(Math.floor(remSecInDay / 3600)).padStart(2, '0');
  const mm = String(Math.floor((remSecInDay % 3600) / 60)).padStart(2, '0');
  const ss = String(remSecInDay % 60).padStart(2, '0');
  return (
    <div className="font-scoreboard text-sm font-bold tracking-wider text-white/75 tabular-nums">
      {hh}:{mm}:{ss}
    </div>
  );
}

/** 比賽日 LIVE 下一場檢錄／起賽即時倒數橫條（獨立元件，每秒只重繪自身） */
export function RaceLiveTickerBanner({ timelineNodes = [], active = false }) {
  const secOfDay = useTaipeiSecondClock(active);
  const liveTicker = useMemo(
    () => (active ? computeLiveRaceTicker(timelineNodes, secOfDay) : null),
    [active, timelineNodes, secOfDay]
  );

  if (!active || !liveTicker) return null;

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 rounded-xs border px-3.5 py-2.5 ${
        liveTicker.imminent
          ? 'border-track bg-track text-white'
          : 'border-split/50 bg-black/50 text-white'
      }`}
    >
      <div className="flex items-center gap-2 text-xs font-bold">
        <Radio className="h-4 w-4 shrink-0 animate-pulse text-split" />
        <span>
          下一節點：{liveTicker.node.time} {liveTicker.node.title}
        </span>
      </div>
      <span className="font-scoreboard text-2xl font-extrabold tracking-wider text-split tabular-nums">
        -{liveTicker.clockText}
      </span>
    </div>
  );
}

import { useMemo } from 'react';
import HomeCard, { linkCls } from './HomeCard';
import { upcomingRaces } from './upcomingRaces';

const FIT = 3; // 和旁邊的區塊一樣高時放得下幾場，再多就在卡片裡捲（起始值）

/** 所有還沒比完的比賽，由近到遠 */
export default function UpcomingRaces({ competitions, today, groups, onOpenAll, onAdd }) {
  const list = useMemo(() => upcomingRaces(competitions, today, groups), [competitions, today, groups]);
  return (
    <HomeCard block="races" guide="races" title="接下來的比賽" count={list.length || ''} action={<button type="button" onClick={onOpenAll} className={linkCls}>出賽名單</button>}>
      {list.length === 0 ? (
        <div className="border-t border-line px-4 py-3 text-base text-ink">
          <p>還沒有加比賽。</p>
          <button type="button" onClick={onAdd} className={`${linkCls} -ml-2`}>加一場比賽</button>
        </div>
      ) : (
        <ul tabIndex={list.length > FIT ? 0 : undefined} aria-label="比賽倒數" className={`race-list divide-y divide-line border-t border-line ${list.length > FIT ? 'home-fill' : ''}`}>
          {list.map((r) => (
            <li key={r.id} className="flex min-h-[3.9375rem] items-center justify-between gap-3 px-4 py-2">
              <div className="min-w-0">
                <p className="line-clamp-2 break-words text-base font-bold leading-snug text-ink" title={r.name}>{r.name}</p>
                <p className="text-sm text-muted tabular-nums">{[r.date, r.place, r.scope].filter(Boolean).join('　')}</p>
              </div>
              <p className="shrink-0 whitespace-nowrap text-sm text-muted">{r.daysLeft ? <><strong className="mr-1 font-scoreboard text-[1.75rem] font-bold leading-none text-ink">{r.daysLeft}</strong>天</> : <strong className="text-base text-track">{r.during ? '比賽中' : '今天'}</strong>}</p>
            </li>
          ))}
        </ul>
      )}
    </HomeCard>
  );
}

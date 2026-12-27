import { useState } from 'react';
import HomeCard from '../coach-home/HomeCard';

const FIT = 4; // 和旁邊的區塊一樣高時放得下幾人，再多就在卡片裡捲；手機先列這麼多（起始值）

/** 還沒達標、差最少的先列 */
export default function NearStandard({ list, roomy }) {
  const [all, setAll] = useState(false);
  if (!list.length) return null;
  const shown = roomy || all ? list : list.slice(0, FIT);
  return (
    <HomeCard block="near" guide="near" title="離標準最近的" count={`${list.length} 人次`}>
      <ul tabIndex={roomy && list.length > FIT ? 0 : undefined} aria-label="離參賽標準最近的人" className={`divide-y divide-line border-t border-line ${roomy && list.length > FIT ? 'home-fill' : ''}`}>
        {shown.map((e, i) => (
          <li key={`${e.event}-${e.athleteId}-${i}`} className="px-4 py-2.5">
            <div className="flex items-baseline justify-between gap-3">
              <p className="min-w-0 text-base font-bold text-ink">{e.athleteName}<span className="ml-2 font-normal">{e.event}</span></p>
              <strong className="shrink-0 text-base tabular-nums text-ink">{e.qualifying.shortBadge}</strong>
            </div>
            <p className="text-sm text-muted tabular-nums">最好 {e.record.formattedMark}{e.standard && `，標準 ${e.standard}`}</p>
          </li>
        ))}
      </ul>
      {shown.length < list.length && <button type="button" onClick={() => setAll(true)} className="min-h-11 border-t border-line text-sm font-bold text-ink underline underline-offset-4">再看 {list.length - shown.length} 人</button>}
    </HomeCard>
  );
}

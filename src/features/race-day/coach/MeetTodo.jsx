import { useState } from 'react';
import HomeCard, { smallBtn } from '../../coach-home/HomeCard';

const FIRST = 3; // 手機先列幾項，其他按了再打開（起始值）

/** 這場比賽還要處理的事。沒有就不佔位置 */
export default function MeetTodo({ list, roomy, onGo }) {
  const [all, setAll] = useState(false);
  if (!list.length) return null;
  const shown = roomy || all ? list : list.slice(0, FIRST);
  return (
    <HomeCard block="attention" guide="clash" title="要處理" count={`${list.length} 件`}>
      <ul tabIndex={roomy && list.length > FIRST ? 0 : undefined} aria-label="這場比賽要處理的事" className={`divide-y divide-line border-t border-line ${roomy && list.length > FIRST ? 'home-fill' : ''}`}>
        {shown.map((x) => (
          <li key={x.id} className="flex items-start gap-3 py-2.5 pl-4 pr-3">
            <div className="min-w-0 flex-1">
              <p className="text-base font-bold text-ink">{x.title}</p>
              {x.lines.map((line) => <p key={line} className="text-sm leading-relaxed text-muted">{line}</p>)}
            </div>
            <button type="button" onClick={() => onGo(x)} className={smallBtn}>{x.act}</button>
          </li>
        ))}
      </ul>
      {shown.length < list.length && <button type="button" onClick={() => setAll(true)} className="min-h-11 border-t border-line text-sm font-bold text-ink underline underline-offset-4">再看 {list.length - shown.length} 件</button>}
    </HomeCard>
  );
}

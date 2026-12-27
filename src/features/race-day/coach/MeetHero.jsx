import { ChevronDown } from 'lucide-react';
import MeetSaveStatus from './MeetSaveStatus';

const act = 'h-12 flex-1 whitespace-nowrap rounded-xs px-2 text-base font-bold';

/** 左邊的大數字 */
function Countdown({ daysLeft, during }) {
  const accent = 'text-[rgb(var(--hero-accent))]';
  return (
    <p className="flex min-w-[4.5rem] shrink-0 flex-col items-center text-center text-sm text-muted">
      {daysLeft === null ? <strong className="text-lg text-ink">日期未定</strong>
        : daysLeft < 0 ? <strong className="text-2xl font-black text-ink">比完了</strong>
          : daysLeft === 0 ? <strong className={`text-2xl font-black ${accent}`}>{during ? '比賽中' : '今天'}</strong>
            : <>還有<strong className={`font-scoreboard text-[3.25rem] font-extrabold leading-none tabular-nums ${accent}`}>{daysLeft}</strong>天</>}
    </p>
  );
}

/** 一場都還沒排的時候：先寫行事曆上最近的一場 */
export function NoMeetHero({ next, canEdit, onBuild }) {
  return (
    <section data-block="meet" data-guide="meets info" className="hero-block flex flex-col justify-between gap-4 p-4 sm:p-5">
      {next ? (
        <div className="flex items-center gap-4 sm:gap-5">
          <Countdown daysLeft={next.daysLeft} during={next.during} />
          <div className="min-w-0 flex-1">
            <p className="text-sm text-muted tabular-nums">{[next.date, next.place].filter(Boolean).join('　')}</p>
            <h2 className="mt-1 text-[1.375rem] font-black leading-tight text-ink">{next.name}</h2>
            <p className="mt-1 text-base text-ink">還沒排名單</p>
          </div>
        </div>
      ) : <h2 className="text-[1.375rem] font-black text-ink">還沒有比賽</h2>}
      <p className="text-base leading-relaxed text-muted">{next ? '排好之後，每天誰去、幾點集合、公假名單都在這裡。大會有給 Excel 賽程的話，可以按「Excel 匯入」。' : '按「新增比賽」自己建，或按「Excel 匯入」把大會賽程帶進來。'}</p>
      {next?.draft && canEdit && <div className="flex"><button type="button" onClick={() => onBuild(next.draft)} className={`${act} bg-track text-white`}>排這一場的名單</button></div>}
    </section>
  );
}

/** 這一場比賽：還有幾天、幾個人去、每天多少人。比賽頁唯一的深色大塊 */
export default function MeetHero({ meet, meets, info, status, canEdit, clear, onPick, onInfo, onNotice, onRetry, onResolve }) {
  const { days, next } = info;
  const most = Math.max(1, ...days.map((d) => d.away));
  const quietly = !['error', 'conflict'].includes(status?.state) && !meet.dayPlanLocalOnly; // 正常時只在日期旁邊寫小字
  return (
    <section data-block="meet" data-guide="meets" className="hero-block flex flex-col justify-between gap-4 p-4 sm:p-5">
      <div className="flex items-center gap-4 sm:gap-5">
        <Countdown daysLeft={info.daysLeft} during={info.during} />
        <div className="min-w-0 flex-1">
          <p className="flex items-baseline justify-between gap-2 text-sm text-muted tabular-nums">{info.when}{quietly && <span role="status" className="shrink-0">{status?.state === 'saving' ? '儲存中…' : status?.state === 'saved' ? '已儲存' : ''}</span>}</p>
          <div className="meet-pick">
            <h2 aria-hidden="true" className="text-[1.375rem] font-black leading-tight text-ink">{meet.name || '還沒取名'}{meet.status === 'draft' && <span className="ml-2 text-base font-normal text-muted">草稿</span>}</h2>
            {meets.length > 1 && <ChevronDown aria-hidden="true" className="h-5 w-5 shrink-0" />}
            {/* 真正的選單疊在名稱上面，名稱太長時才能換行 */}
            <select aria-label="選比賽" value={meet.id} onChange={(e) => onPick(e.target.value)}>
              {meets.map((m) => <option key={m.id} value={m.id}>{m.name || '還沒取名'}{m.start_date ? `（${Number(m.start_date.slice(5, 7))}/${Number(m.start_date.slice(8, 10))}）` : ''}{m.status === 'draft' ? '　草稿' : ''}</option>)}
            </select>
          </div>
          <p className="mt-1 flex flex-wrap gap-x-3 text-base text-ink tabular-nums"><span>{info.people} 人出賽</span><span>{info.events} 項</span><span>{info.races} 場</span></p>
        </div>
      </div>
      {days.some((d) => d.away) && (
        <ul aria-label="每天幾個人去" className="grid gap-1.5 text-sm">
          {days.map((d) => (
            <li key={d.date} className="grid grid-cols-[4.25rem_minmax(0,1fr)_3rem] items-center gap-2 text-ink">
              <span className="tabular-nums">{d.label}</span>
              <span aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-[rgb(var(--hero-off))]"><span className="block h-full rounded-full bg-[rgb(var(--hero-accent))]" style={{ width: `${(d.away / most) * 100}%` }} /></span>
              <span className="text-right text-muted tabular-nums">{d.away} 人</span>
            </li>
          ))}
        </ul>
      )}
      {(next || clear) && <p className="text-base leading-relaxed text-ink">{[next && `${next.label}第一車 ${next.gather} 集合。`, clear].filter(Boolean).join('')}</p>}
      <div className="flex gap-2">
        <button type="button" data-guide="notice" onClick={onNotice} disabled={!days.length} className={`${act} bg-track text-white disabled:opacity-40`}>通知和公假</button>
        {canEdit && <button type="button" data-guide="info" onClick={onInfo} className={`${act} tint-strong`}>比賽資料</button>}
      </div>
      {!quietly && <MeetSaveStatus meet={meet} status={status} onRetry={onRetry} onResolve={onResolve} />}
    </section>
  );
}

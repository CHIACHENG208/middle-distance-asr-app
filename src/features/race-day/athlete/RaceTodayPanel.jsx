import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { needsResult, nextStep, untilText } from './raceTodayModel';

const clock = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Taipei', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export const taipeiMinutes = (now = new Date()) => {
  const [h, m] = clock.format(now).split(':').map(Number);
  return h * 60 + m;
};

function readDone(key) {
  try {
    return JSON.parse(localStorage.getItem(key)) || {};
  } catch {
    return {};
  }
}

/** 比賽當天：最大的字是下一件事和還有多久，下面是今天的順序 */
export default function RaceTodayPanel({ title, steps, cue, storageKey, onRecord }) {
  const [now, setNow] = useState(taipeiMinutes);
  const [done, setDone] = useState(() => readDone(storageKey));
  useEffect(() => setDone(readDone(storageKey)), [storageKey]);
  useEffect(() => {
    const tick = () => setNow(taipeiMinutes());
    const id = setInterval(tick, 15000);
    document.addEventListener('visibilitychange', tick); // 手機鎖屏再打開要馬上對時
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  const toggle = (id) => setDone((prev) => {
    const next = { ...prev, [id]: !prev[id] };
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      /* 存不進去就只在這次有效 */
    }
    return next;
  });
  const next = nextStep(steps, now, done);
  const waiting = steps.find((s) => needsResult(s, now));

  return (
    <section className="space-y-3">
      <div className="rounded-md bg-ink p-5 text-white" aria-live="polite">
        <div className="text-sm opacity-75">{next ? '下一件事' : title}</div>
        {next ? (
          <>
            <div className="mt-1 font-scoreboard text-5xl font-extrabold tabular-nums leading-none">{next.time}</div>
            <div className="mt-2 text-xl font-bold leading-snug">{next.label}</div>
            <div className="mt-1 text-lg font-bold tabular-nums">{untilText(next.minutes, now)}</div>
            {next.detail && <p className="mt-2 text-sm leading-relaxed opacity-85">{next.detail}</p>}
          </>
        ) : <div className="mt-1 text-2xl font-bold">今天的比賽都結束了</div>}
      </div>

      {waiting ? (
        <button type="button" onClick={() => onRecord(waiting.entry)} className="h-14 w-full rounded-md bg-track text-base font-bold text-white">填 {waiting.entry.eventName} 成績</button>
      ) : next && next.kind !== 'race' && (
        <button type="button" onClick={() => toggle(next.id)} className="flex h-14 w-full items-center justify-center gap-2 rounded-md bg-track text-base font-bold text-white"><Check className="h-5 w-5" />做完了</button>
      )}

      {cue && <p className="rounded-md border border-line bg-surface px-4 py-3 text-base font-bold text-ink">{cue}</p>}

      <ol className="field-sheet divide-y divide-line" aria-label="今天的順序">
        {steps.map((s) => {
          const past = Boolean(done[s.id]) || (s.kind === 'race' ? Boolean(s.entry?.resultMark) : s.minutes < now - 5);
          const current = next?.id === s.id;
          return (
            <li key={s.id} aria-current={current ? 'step' : undefined} className={`flex min-h-12 items-center gap-4 px-4 py-2.5 ${past && !current ? 'text-muted' : 'text-ink'}`}>
              <span className={`w-14 shrink-0 tabular-nums ${current ? 'text-lg font-extrabold' : 'text-base font-medium'}`}>{s.time}</span>
              <span className={`min-w-0 flex-1 text-base ${current ? 'font-bold' : ''}`}>{s.label}</span>
              {s.kind === 'race' ? (
                (s.entry?.resultMark || needsResult(s, now)) && <button type="button" onClick={() => onRecord(s.entry)} className="h-11 shrink-0 rounded-xs px-2 text-base font-bold tabular-nums text-ink underline underline-offset-4">{s.entry.resultMark || '填成績'}</button>
              ) : done[s.id] && <button type="button" onClick={() => toggle(s.id)} aria-label={`${s.label}改回還沒做`} className="flex h-11 w-11 shrink-0 items-center justify-center"><Check className="h-5 w-5" /></button>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

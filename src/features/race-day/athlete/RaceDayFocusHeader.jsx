import { useEffect, useState } from 'react';
import { Check, MapPin } from 'lucide-react';
import { weekdayOf } from '../raceCountdown';

const KIND_LABEL = {
  school_train: '今天在學校練習',
  class: '今天在學校上課',
  rest: '今天安排休息',
  travel: '今天移動日',
};

/** 選手比賽頁頂部：賽前顯示乾淨倒數與項目；比賽當天只聚焦「下一件事」與今日清單 */
export default function RaceDayFocusHeader({
  meet,
  officialMeet,
  todayIso,
  isRaceDay,
  mergedEntries,
  timelineNodes,
  focusCue,
  onChangeFocusCue,
  dayPlanHalf,
  onMarkStepDone,
}) {
  const [doneSteps, setDoneSteps] = useState({});
  const [nowMin, setNowMin] = useState(() => {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Taipei',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(new Date());
    const h = Number(parts.find((p) => p.type === 'hour')?.value || 0);
    const m = Number(parts.find((p) => p.type === 'minute')?.value || 0);
    return h * 60 + m;
  });

  useEffect(() => {
    if (!isRaceDay) return undefined;
    const id = setInterval(() => {
      const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Taipei',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).formatToParts(new Date());
      const h = Number(parts.find((p) => p.type === 'hour')?.value || 0);
      const m = Number(parts.find((p) => p.type === 'minute')?.value || 0);
      setNowMin(h * 60 + m);
    }, 30000);
    return () => clearInterval(id);
  }, [isRaceDay]);

  const title = officialMeet?.name || meet?.name || '比賽日';
  const dateText = meet?.dateIso || officialMeet?.start_date || todayIso;
  const venue = meet?.location || officialMeet?.venue || '';

  // 非比賽日但在多日賽期間留校（例如 4 天賽會中第 2 天沒賽程）
  const stayAtSchool =
    isRaceDay &&
    mergedEntries.filter((e) => e.date === todayIso).length === 0 &&
    dayPlanHalf &&
    dayPlanHalf.kind !== 'race';

  if (stayAtSchool) {
    return (
      <section className="field-sheet space-y-3 p-5">
        <div className="text-xs font-bold text-muted">{title} · {todayIso}</div>
        <h1 className="font-editorial-title text-2xl font-black text-ink">
          {KIND_LABEL[dayPlanHalf.kind] || '今天沒有比賽'}
        </h1>
        {dayPlanHalf.note && <p className="text-sm text-ink">{dayPlanHalf.note}</p>}
        {dayPlanHalf.chaperone && (
          <p className="text-xs text-muted">帶隊／在校負責老師：{dayPlanHalf.chaperone}</p>
        )}
      </section>
    );
  }

  // 比賽當天：只放大「下一件事」＋ 1 顆紅色大按鈕 ＋ 今日清單
  if (isRaceDay && timelineNodes.length > 0) {
    const nextNode =
      timelineNodes.find((n) => !doneSteps[n.id] && (n.mins ?? 9999) >= nowMin - 5) ||
      timelineNodes.find((n) => !doneSteps[n.id]) ||
      timelineNodes[timelineNodes.length - 1];
    const diffMin = nextNode?.mins != null ? nextNode.mins - nowMin : null;

    const handleCompleteNext = () => {
      if (!nextNode) return;
      setDoneSteps((prev) => ({ ...prev, [nextNode.id]: true }));
      onMarkStepDone?.(nextNode);
    };

    return (
      <section className="space-y-3">
        <div className="rounded-xs bg-ink p-5 text-white space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs text-white/75">
            <span>下一件事</span>
            <span className="font-mono">{title}</span>
          </div>
          <div className="font-scoreboard text-3xl font-black leading-tight sm:text-4xl">
            {nextNode?.time || '--:--'} {nextNode?.label || '準備上場'}
          </div>
          {nextNode?.detail && (
            <div className="text-sm font-semibold text-white/90">{nextNode.detail}</div>
          )}
          {diffMin !== null && (
            <div className="font-scoreboard text-xl font-extrabold text-split">
              {diffMin > 0 ? `還有 ${diffMin} 分` : diffMin === 0 ? '就是現在' : `已過 ${Math.abs(diffMin)} 分`}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={handleCompleteNext}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xs bg-track text-sm font-black text-white hover:bg-track-dark"
        >
          <Check className="h-4 w-4" />
          完成「{nextNode?.label || '這一步'}」
        </button>

        <div className="field-sheet p-4 space-y-2">
          <div className="text-xs font-bold text-muted">今天</div>
          <ul className="divide-y divide-line text-sm">
            {timelineNodes.map((node) => {
              const isDone = Boolean(doneSteps[node.id]);
              const isCurrent = nextNode?.id === node.id && !isDone;
              return (
                <li key={node.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono text-xs font-bold text-muted tabular-nums">
                      {node.time}
                    </span>
                    <span className={`truncate ${isCurrent ? 'font-black text-ink' : isDone ? 'text-muted line-through' : 'text-ink'}`}>
                      {node.label}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDoneSteps((prev) => ({ ...prev, [node.id]: !prev[node.id] }))}
                    className={`shrink-0 rounded-xs px-2.5 py-1 text-xs font-bold ${
                      isDone
                        ? 'text-turf'
                        : isCurrent
                          ? 'bg-track-tint text-track'
                          : 'text-muted hover:text-ink'
                    }`}
                  >
                    {isDone ? '完成' : isCurrent ? '下一件' : '標記'}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="rounded-xs border-l-4 border-l-track bg-track-tint/60 p-3.5 text-sm font-bold text-ink">
          <input
            type="text"
            value={focusCue}
            onChange={(e) => onChangeFocusCue(e.target.value)}
            placeholder="寫一句今天上場要記住的重點（例：前 30m 壓低，不抬頭）"
            className="w-full bg-transparent text-sm font-bold text-ink outline-none placeholder:font-normal placeholder:text-muted"
          />
        </div>
      </section>
    );
  }

  // 賽前狀態：清爽淺色卡片（不放跑道線與暗黑背景）
  return (
    <section className="field-sheet space-y-4 p-5">
      <div className="space-y-1">
        <div className="text-xs font-bold text-muted">下一場比賽</div>
        <h1 className="font-editorial-title text-2xl font-black text-ink">{title}</h1>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
          <span className="font-mono">
            {dateText}（{weekdayOf(dateText)}）
          </span>
          {venue && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 text-track" />
              {venue}
            </span>
          )}
        </div>
      </div>

      {meet && (
        <div className="rounded-xs bg-paper px-4 py-4">
          <div className="flex items-baseline gap-1.5">
            <span className="font-scoreboard text-5xl font-black tabular-nums text-ink">
              {meet.daysLeft}
            </span>
            <span className="text-sm font-bold text-muted">天</span>
          </div>
        </div>
      )}

      {mergedEntries.length > 0 && (
        <div className="space-y-2">
          <div className="text-xs font-bold text-ink">我的項目</div>
          <ul className="divide-y divide-line border-t border-line text-sm">
            {mergedEntries.map((entry) => (
              <li key={entry.id} className="flex items-center justify-between gap-2 py-2">
                <span className="font-bold text-ink">
                  {entry.eventName} {entry.round}
                </span>
                <span className="font-mono text-xs text-muted">
                  {entry.date?.slice(5).replace('-', '/')} {entry.raceTime}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="space-y-1.5">
        <div className="text-xs font-bold text-ink">我要做到的</div>
        <div className="rounded-xs border-l-4 border-l-track bg-track-tint/60 px-3 py-2.5">
          <input
            type="text"
            value={focusCue}
            onChange={(e) => onChangeFocusCue(e.target.value)}
            placeholder="和教練一起訂一句提醒（例：前 30m 壓低，不抬頭）"
            className="w-full bg-transparent text-sm font-bold text-ink outline-none placeholder:font-normal placeholder:text-muted"
          />
        </div>
        <p className="text-[0.6875rem] text-muted">比賽當天會顯示在最下面。</p>
      </div>

      <div className="border-t border-line pt-3 text-xs text-muted">
        <strong className="text-ink">這週：</strong>照課表練。比賽前 3 天會換成賽前內容。
      </div>
    </section>
  );
}

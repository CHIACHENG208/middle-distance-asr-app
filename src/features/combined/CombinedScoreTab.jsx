import { Fragment, useState } from 'react';
import { Check, Copy, RotateCcw, TrendingUp, UserCheck } from 'lucide-react';
import { formatCombinedForLine } from '../../engine/combinedEvents';

// 模式一：輸入成績 → 單項分數、兩日小計、總分、與目標差距、最值得加強的項目
export default function CombinedScoreTab({
  evaluation,
  handTiming,
  target,
  onMarkChange,
  onClear,
  onPrefill,
  prefillLabel,
  athleteName,
}) {
  const [copied, setCopied] = useState(false);
  const { division, items, total, day1, day2, completed, totalEvents, strongest, weakest, bestGain } = evaluation;
  const diff = total - target;
  const pct = target > 0 ? Math.min(100, Math.round((total / target) * 100)) : 0;
  const maxPts = Math.max(1000, ...items.map((i) => i.points || 0));

  const copyLine = async () => {
    try {
      await navigator.clipboard.writeText(formatCombinedForLine(evaluation, athleteName, handTiming));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false); // 瀏覽器不允許剪貼簿時不中斷操作
    }
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <section className="field-sheet overflow-hidden lg:col-span-8">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-paper px-4 py-2.5">
          <span className="text-xs font-bold text-ink">
            {division.name}｜比賽順序（已填 {completed}/{totalEvents} 項）
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {onPrefill && (
              <button type="button" onClick={onPrefill} className="inline-flex h-8 items-center gap-1 rounded-xs border border-track/50 bg-track-tint px-2.5 text-xs font-bold text-track hover:bg-track hover:text-white">
                <UserCheck className="h-3.5 w-3.5" />
                {prefillLabel}
              </button>
            )}
            <button type="button" onClick={onClear} className="inline-flex h-8 items-center gap-1 rounded-xs border border-line bg-surface px-2.5 text-xs text-muted hover:text-ink">
              <RotateCcw className="h-3.5 w-3.5" />
              清空
            </button>
            <button type="button" onClick={copyLine} className="inline-flex h-8 items-center gap-1 rounded-xs bg-ink px-2.5 text-xs font-bold text-white hover:bg-track">
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? '已複製' : '複製 LINE 戰報'}
            </button>
          </div>
        </div>

        <div className="divide-y divide-line">
          {items.map((it, idx) => {
            const { event, raw, points, marginal } = it;
            const dayHeader = idx === 0 || items[idx - 1].event.day !== event.day;
            const handNote = handTiming && event.type === 'track' && event.hand > 0 ? `手計 +${event.hand} 秒` : '';
            return (
              <Fragment key={event.id}>
                {dayHeader && (
                  <div className="flex justify-between bg-ink px-4 py-1.5 font-mono text-[0.6875rem] tracking-wider text-white">
                    <span>第 {event.day} 天</span>
                    <span>小計 {event.day === 1 ? day1 : day2} 分</span>
                  </div>
                )}
                <div className="grid grid-cols-12 items-center gap-2 px-4 py-2.5">
                  <div className="col-span-12 sm:col-span-4">
                    <div className="text-sm font-bold text-ink">
                      {idx + 1}. {event.name}
                    </div>
                    <div className="text-[0.6875rem] text-muted">
                      {event.spec}
                      {handNote && <span className="ml-1 font-mono text-track">{handNote}</span>}
                    </div>
                  </div>
                  <input
                    aria-label={`${event.name} 成績`}
                    type="text"
                    inputMode="decimal"
                    value={raw}
                    onChange={(e) => onMarkChange(event.id, e.target.value)}
                    placeholder={event.placeholder}
                    className="col-span-6 h-10 rounded-xs border border-line bg-paper px-2.5 font-mono text-base text-ink focus:border-ink focus:outline-none sm:col-span-3"
                  />
                  <div className="col-span-6 text-right sm:col-span-2">
                    <span className={`font-scoreboard text-2xl font-extrabold ${points !== null ? 'text-ink' : 'text-line'}`}>
                      {points ?? '—'}
                    </span>
                    <span className="ml-0.5 font-mono text-[0.625rem] text-muted">分</span>
                  </div>
                  <div className="col-span-12 text-right sm:col-span-3">
                    {marginal ? (
                      <span className="inline-flex items-center gap-1 rounded-xs border border-line bg-paper px-2 py-0.5 font-mono text-[0.6875rem] text-muted">
                        <TrendingUp className="h-3 w-3 text-turf" />
                        {marginal.label} ≈ <strong className="text-ink">+{marginal.gain} 分</strong>
                      </span>
                    ) : raw && points === null ? (
                      <span className="text-[0.6875rem] font-bold text-track">格式看不懂</span>
                    ) : null}
                  </div>
                </div>
              </Fragment>
            );
          })}
        </div>
      </section>

      <aside className="space-y-4 lg:col-span-4">
        <section className="space-y-3 rounded-xs bg-ink p-4 text-white">
          <div className="flex justify-between font-mono text-[0.6875rem] text-white/65">
            <span>總分{handTiming ? '（手計）' : ''}</span>
            <span>{division.name}</span>
          </div>
          <div className="flex items-baseline justify-between">
            <div className="font-scoreboard text-5xl font-extrabold">{total}</div>
            <div className="text-right font-mono text-xs text-white/75">
              <div>第一天 {day1}</div>
              <div>第二天 {day2}</div>
            </div>
          </div>
          <div className="space-y-1 border-t border-white/15 pt-2">
            <div className="flex justify-between font-mono text-xs">
              <span>目標 {target} 分</span>
              <span className={diff >= 0 ? 'font-bold text-turf-tint' : 'text-sand-tint'}>
                {diff >= 0 ? `已達標 +${diff}` : `尚差 ${-diff} 分`}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-xs bg-white/15">
              <div className={`h-full ${diff >= 0 ? 'bg-turf' : 'bg-track'}`} style={{ width: `${pct}%` }} />
            </div>
          </div>
        </section>

        <section className="field-sheet space-y-2.5 p-4">
          <h3 className="text-xs font-bold text-ink">各項得分結構</h3>
          {items.map(({ event, points }) => {
            const isTop = strongest?.event.id === event.id;
            const isLow = weakest?.event.id === event.id;
            return (
              <div key={event.id} className="space-y-0.5">
                <div className="flex justify-between font-mono text-[0.6875rem]">
                  <span className="font-medium text-ink">{event.short}</span>
                  <span className={isTop ? 'font-bold text-turf' : isLow ? 'font-bold text-track' : 'text-muted'}>
                    {points ?? '—'}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-xs bg-paper">
                  <div
                    className={`h-full ${isTop ? 'bg-turf' : isLow ? 'bg-track' : 'bg-ink/70'}`}
                    style={{ width: `${points ? Math.round((points / maxPts) * 100) : 0}%` }}
                  />
                </div>
              </div>
            );
          })}
          {bestGain && (
            <p className="border-t border-line pt-2 text-[0.75rem] text-ink">
              最划算的進步：<strong>{bestGain.event.short}</strong> {bestGain.marginal.label} 約 +{bestGain.marginal.gain} 分
            </p>
          )}
        </section>
      </aside>
    </div>
  );
}

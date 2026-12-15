import React, { useMemo, useState } from 'react';
import { CalendarRange, ChevronDown, ChevronUp, Flag, Flame } from 'lucide-react';
import { buildSeasonMacrocycle } from '../../engine/seasonEngine';

const TONE_PILL = {
  turf: 'bg-turf-tint text-turf border-turf/40',
  sand: 'bg-sand-tint text-sand border-sand/45',
  track: 'bg-track-tint text-track border-track/45',
};

const TONE_GANTT_CELL = {
  turf: 'bg-turf-tint/80 text-turf border-turf/30 hover:bg-turf-tint',
  sand: 'bg-sand-tint text-sand border-sand/35 hover:bg-sand-tint/80',
  track: 'bg-track text-white border-track hover:bg-track-dark',
};

export default function SeasonMacrocycleBanner({
  weekStart,
  competitions = [],
  onSelectWeekStart,
  onGoSettings,
}) {
  const [ganttOpen, setGanttOpen] = useState(false);

  const macro = useMemo(
    () => buildSeasonMacrocycle(weekStart, competitions, 16),
    [weekStart, competitions]
  );

  const { activePhase, weeks } = macro;
  const pillCls = TONE_PILL[activePhase.tone] || TONE_PILL.sand;

  return (
    <section className="field-sheet overflow-hidden text-xs num-precision">
      {/* 賽前 4 週自動浮現之高顯眼「量與強度減量導引條」 */}
      {activePhase.isTaperWindow && activePhase.taperDirective && (
        <div className="bg-ink text-white px-4 py-2.5 border-b-2 border-track flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-xs bg-track text-white font-mono text-[0.625rem] font-bold uppercase tracking-wider">
              <Flame className="w-3 h-3 text-split" />
              TAPER PROTOCOL // 賽前減量導引
            </span>
            <span className="font-bold text-white leading-snug">{activePhase.taperDirective}</span>
          </div>
          <div className="flex items-center gap-3 font-mono text-[0.6875rem] shrink-0">
            <span>
              建議總量 <strong className="text-split">{activePhase.volumePct}</strong>
            </span>
            <span>
              專項強度 <strong className="text-white">{activePhase.intensityPct}</strong>
            </span>
          </div>
        </div>
      )}

      {/* 當週週期定位與建議訓練佔比列 */}
      <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 bg-surface">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="font-mono text-[0.625rem] font-bold uppercase tracking-widest text-muted">
            MACROCYCLE
          </span>
          <span className={`px-2 py-0.5 rounded-xs border font-bold ${pillCls}`}>
            {activePhase.name}
          </span>

          {activePhase.targetCompetition ? (
            <span className="inline-flex items-center gap-1.5 font-mono text-[0.6875rem] text-ink">
              <Flag className="w-3.5 h-3.5 text-track shrink-0" />
              <strong>{activePhase.targetCompetition.name}</strong>
              <span className="text-muted">({activePhase.targetCompetition.date})</span>
              {activePhase.daysToMeet !== null && (
                <span className="px-1.5 py-0.5 rounded-xs bg-ink text-split font-bold">
                  {activePhase.daysToMeet >= 0
                    ? `D-${activePhase.daysToMeet}`
                    : `賽後 +${Math.abs(activePhase.daysToMeet)}d`}
                </span>
              )}
            </span>
          ) : (
            <span className="text-muted">
              尚未設定目標賽事日期
              {onGoSettings && (
                <button
                  type="button"
                  onClick={onGoSettings}
                  className="ml-1.5 text-track font-bold underline underline-offset-2"
                >
                  前往行事曆新增
                </button>
              )}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* 建議訓練比例微標籤 */}
          <div className="hidden xl:flex items-center gap-1.5">
            {(activePhase.mix || []).map((m) => (
              <span
                key={m.label}
                className="px-2 py-0.5 rounded-xs bg-paper border border-line font-mono text-[0.625rem] text-ink"
              >
                {m.label} <strong>{m.pct}%</strong>
              </span>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setGanttOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-2.5 h-7 rounded-xs border border-ink bg-paper hover:bg-subtle text-ink font-bold transition"
          >
            <CalendarRange className="w-3.5 h-3.5 text-track" />
            <span>{ganttOpen ? '收合大週期甘特圖' : '16 週大週期甘特圖'}</span>
            {ganttOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* 展開式 16 週年度／學期大週期甘特圖（點擊任意週次直接跳轉排課） */}
      {ganttOpen && (
        <div className="border-t border-line bg-paper p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-[0.6875rem] text-muted">
              <strong className="text-ink">本期訓練重點：</strong>
              {activePhase.summary}（點擊下方任一週次方格可直接切換至該週排課）
            </div>
            <div className="flex flex-wrap items-center gap-1.5 xl:hidden">
              {(activePhase.mix || []).map((m) => (
                <span
                  key={m.label}
                  className="px-2 py-0.5 rounded-xs bg-surface border border-line font-mono text-[0.625rem] text-ink"
                >
                  {m.label} <strong>{m.pct}%</strong>
                </span>
              ))}
            </div>
          </div>

          {/* 甘特圖橫向 16 週矩陣 */}
          <div className="overflow-x-auto pb-1">
            <div className="grid grid-cols-8 sm:grid-cols-[repeat(16,minmax(0,1fr))] gap-1 min-w-[740px]">
              {weeks.map((wk) => {
                const cellTone = TONE_GANTT_CELL[wk.tone] || TONE_GANTT_CELL.sand;
                const hasMeet = wk.meets.length > 0;
                return (
                  <button
                    key={wk.weekStart}
                    type="button"
                    onClick={() => onSelectWeekStart?.(wk.weekStart)}
                    title={`${wk.weekStart}｜${wk.shortLabel}${
                      hasMeet ? `｜賽事：${wk.meets.map((m) => m.name).join('、')}` : ''
                    }`}
                    className={`p-1.5 rounded-xs border text-left transition flex flex-col justify-between min-h-[66px] ${cellTone} ${
                      wk.isCurrentActive ? 'ring-2 ring-ink ring-offset-1 ring-offset-paper' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-0.5 font-mono text-[0.625rem]">
                      <span className="font-bold">{wk.shortDate}</span>
                      {hasMeet && <Flag className="w-2.5 h-2.5 shrink-0" />}
                    </div>
                    <div className="mt-1">
                      <div className="text-[0.625rem] font-extrabold leading-tight truncate">
                        {hasMeet ? wk.meets[0].name : wk.shortLabel}
                      </div>
                      {wk.weeksToMeet !== null && wk.weeksToMeet >= 0 && !hasMeet && (
                        <div className="font-mono text-[0.5625rem] opacity-80">W-{wk.weeksToMeet}</div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

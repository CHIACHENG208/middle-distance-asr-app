import { ArrowRight } from 'lucide-react';
import { phasePattern } from '../../theme/patterns';
import { PHASE_BADGE_TONE } from './phaseTone';

/** 整個賽季：一週一格，點了去排那一週 */
export default function SeasonGantt({ weeks, custom, sheetsByWeek, onOpenWeek }) {
  return (
    <section data-guide="gantt" className="field-sheet space-y-4 p-4 text-xs">
      <p className="text-sm text-muted">32 週，{custom ? '照你設定的週期' : '照比賽日期往回推'}。點一週去排課。</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
        {weeks.map((wk) => {
          const sheetCount = sheetsByWeek.get(wk.weekStart) || 0;
          const toneCls =
            wk.meets.length > 0
              ? 'border-track bg-track text-white'
              : PHASE_BADGE_TONE[wk.tone] || PHASE_BADGE_TONE.sand;
          return (
            <button
              key={wk.weekStart}
              type="button"
              onClick={() => onOpenWeek(wk.weekStart)}
              className={`flex min-h-[92px] flex-col justify-between rounded-xs border p-2.5 text-left transition hover:opacity-95 ${phasePattern(wk.phaseCode, wk.meets.length > 0)} ${toneCls} ${
                wk.isCurrentActive ? 'ring-2 ring-ink ring-offset-2 ring-offset-paper' : ''
              }`}
            >
              <div className="flex items-center justify-between font-mono text-[0.6875rem] font-bold">
                <span>{wk.shortDate} 週</span>
                {wk.isCurrentActive && (
                  <span className="rounded-xs bg-ink px-1 py-0.5 text-[0.625rem] text-white">
                    本週
                  </span>
                )}
              </div>

              <div className="my-1">
                <div className="truncate text-xs font-extrabold">
                  {wk.meets.length > 0 ? wk.meets[0].name : wk.shortLabel}
                </div>
                {wk.customBlock?.block?.athleteIds?.length > 0 && (
                  <div className="text-[0.625rem] font-bold opacity-90">個人週期</div>
                )}
                {wk.isLightWeek && wk.meets.length === 0 && (
                  <div className="text-[0.625rem] font-bold opacity-85">減量週</div>
                )}
              </div>

              <div className="flex items-center justify-between border-t border-current/20 pt-1 font-mono text-[0.625rem]">
                <span>{sheetCount > 0 ? `${sheetCount} 份課表` : '還沒排'}</span>
                <ArrowRight className="h-3 w-3" />
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

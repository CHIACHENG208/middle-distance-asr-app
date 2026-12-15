import React from 'react';
import { Activity, AlertTriangle, CheckCircle2, Info } from 'lucide-react';

export default function NextWeekGuidanceCard({
  currentAthlete,
  effectiveLabel,
  guidanceList = [],
  onGoToWeeklyEditor,
}) {
  return (
    <section className="field-sheet overflow-hidden">
      <div className="px-5 py-3.5 bg-ink text-white flex flex-wrap items-center justify-between gap-2 border-b-2 border-track">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-split" />
          <div>
            <h3 className="font-editorial-title text-sm sm:text-base font-bold">下次開立課表之量化調整依據</h3>
            <p className="text-[0.6875rem] text-white/75">
              依據 {currentAthlete.name} 之能力輪廓（{effectiveLabel}，主項 {currentAthlete.mainEvent}
              ）與本週訓練比重自動檢核
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onGoToWeeklyEditor}
          className="px-3.5 h-9 rounded-xs bg-track hover:bg-track-dark text-white text-xs font-bold"
        >
          依分析結果調整週課表
        </button>
      </div>

      <div className="p-4 sm:p-5 space-y-3">
        {guidanceList.map((item, idx) => {
          const style =
            item.level === 'warn'
              ? 'bg-sand-tint border-sand/40 text-ink'
              : item.level === 'good'
                ? 'bg-turf-tint border-turf/35 text-ink'
                : 'bg-paper border-line text-ink';

          const Icon =
            item.level === 'warn' ? AlertTriangle : item.level === 'good' ? CheckCircle2 : Info;
          const iconCls =
            item.level === 'warn'
              ? 'text-sand'
              : item.level === 'good'
                ? 'text-turf'
                : 'text-track';

          return (
            <div key={idx} className={`p-3.5 rounded-xs border ${style} space-y-1`}>
              <div className="flex flex-wrap items-center gap-2">
                <Icon className={`w-4 h-4 shrink-0 ${iconCls}`} />
                <span className="font-mono text-[0.6875rem] font-extrabold px-2 py-0.5 rounded-xs bg-surface border border-line">
                  {item.category}
                </span>
                <span className="text-xs sm:text-sm font-extrabold">{item.title}</span>
              </div>
              <p className="text-xs text-muted leading-relaxed pl-6">{item.detail}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
